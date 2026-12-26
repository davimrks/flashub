/**
 * Runs the rules of Flashub over Postgres. The rules wait for each answer, so they live in threads of their own;
 * this side owns the connections, the accounts and the calls to the outside.
 */
import { MessageChannel, Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const file = (path) => fileURLToPath(new URL(path, import.meta.url));

/** Names and kinds of every column, read from the database itself. */
export async function readCatalogue(query) {
	const columns = await query(`
		select c.relname as table, a.attname as name, format_type(a.atttypid, null) as type,
			(select f.confrelid::regclass::text from pg_constraint f where f.contype = 'f' and f.conrelid = c.oid and f.conkey = array[a.attnum]) as target,
			not (has_column_privilege('authenticated', c.oid, a.attnum, 'select')) as hidden
		from pg_class c join pg_attribute a on a.attrelid = c.oid
		where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped
		order by c.relname, a.attnum`);
	const kinds = { 'double precision': 'number', boolean: 'bool', 'timestamp with time zone': 'date', jsonb: 'json', 'text[]': 'list', text: 'text' };
	const catalogue = {};
	for (const { table, name, type, target, hidden } of columns) {
		if (!kinds[type]) continue; // auth_id and seq belong to the engine, not to the rules.
		(catalogue[table] ??= { columns: {} }).columns[name] = { type: target ? 'relation' : kinds[type], ...(target && { target: target.replace(/^public\./, '').replaceAll('"', '') }), ...(hidden && { hidden }) };
	}
	return catalogue;
}

/**
 * `database.connect()` gives a connection with `query(sql, values)` and `release()`.
 * `accounts` creates and changes the sign-in of a person; `mail` sends one message.
 */
export async function createEngine({ database, accounts, threads = 4, doors = file('../doors.js'), log = defaultLog, env = process.env }) {
	const first = await database.connect();
	let catalogue;
	try { catalogue = await readCatalogue((sql) => first.query(sql, []).then((r) => r.rows)); } finally { first.release(); }

	const waiting = [];
	const idle = [];
	const hands = new Set();
	let closed = false;

	function hire() {
		const { port1, port2 } = new MessageChannel();
		const signal = new SharedArrayBuffer(4);
		const flag = new Int32Array(signal);
		const worker = new Worker(file('./worker.js'), { workerData: { port: port2, signal, catalogue, doors }, transferList: [port2], env });
		const hand = { worker, job: null, open: new Map(), serial: 0 };
		const reply = (message) => { port1.postMessage(message); Atomics.store(flag, 0, 1); Atomics.notify(flag, 0); };
		hand.give = (job) => { hand.job = job; reply({ value: { door: job.door, input: job.input } }); };

		const finish = async (id, sql) => {
			const own = hand.open.get(id);
			if (!own) return;
			hand.open.delete(id);
			try {
				const result = await own.connection.query(sql, []);
				own.connection.release();
				// Sign-ins live outside of the transaction: what was not saved is taken back.
				if (sql === 'rollback') for (const undo of own.undo.reverse()) await undo().catch((error) => log('error', 'account not undone', [String(error)]));
				return result;
			} catch (error) {
				own.connection.release(error);
				throw error;
			}
		};
		const handle = {
			async begin() {
				const connection = await database.connect();
				try { await connection.query('begin isolation level serializable', []); } catch (error) { connection.release(error); throw error; }
				hand.open.set(++hand.serial, { connection, undo: [] });
				return hand.serial;
			},
			commit: async ({ tx }) => { await finish(tx, 'commit'); },
			rollback: async ({ tx }) => { await finish(tx, 'rollback').catch(() => {}); },
			async query({ tx, sql, values }) {
				if (tx) return (await hand.open.get(tx).connection.query(sql, values)).rows;
				const connection = await database.connect();
				try { return (await connection.query(sql, values)).rows; } finally { connection.release(); }
			},
			async account({ tx, id, fresh, email, password }) {
				if (fresh) {
					const { uid, undo } = await accounts.create({ email, password });
					if (tx) hand.open.get(tx).undo.push(undo);
					return uid;
				}
				const { rows } = await hand.open.get(tx).connection.query('select auth_id from public.users where id = $1', [id]);
				await accounts.change(rows[0].auth_id, { email, password });
			},
			async http({ request: { url, method = 'GET', headers, body, timeout = 30 } }) {
				const response = await fetch(url, { method, headers, body, signal: AbortSignal.timeout(timeout * 1000) });
				return { statusCode: response.status, headers: Object.fromEntries(response.headers), body: await response.text() };
			},
			wait: ({ time }) => new Promise((resolve) => setTimeout(resolve, time)),
			log({ level, message, details }) { log(level, message, details); },
		};
		port1.on('message', (request) => {
			if (request.op === 'next') { idle.push(hand); return serve(); }
			if (request.op === 'done') {
				const { job } = hand;
				hand.job = null;
				if (request.answer.error?.detail) log('error', job.door, [request.answer.error.detail]);
				job.resolve(request.answer);
				return reply({ value: null });
			}
			void Promise.resolve().then(() => handle[request.op](request)).then((value) => reply({ value }), ({ message, code, constraint, status }) => reply({ error: { message, code, constraint, status } }));
		});
		// Anything unexpected in a thread ends that thread only: its transaction goes back and another one takes the place.
		const gone = (error) => {
			if (!hands.delete(hand)) return;
			const at = idle.indexOf(hand);
			if (at >= 0) idle.splice(at, 1);
			for (const id of [...hand.open.keys()]) void finish(id, 'rollback').catch(() => {});
			hand.job?.resolve({ error: { status: 500, message: 'Something went wrong while processing your request.' } });
			port1.close();
			if (closed) return;
			log('error', 'thread of the rules ended', [String(error)]);
			hire();
		};
		worker.once('error', gone);
		worker.once('exit', gone);
		hands.add(hand);
	}
	function serve() { while (idle.length && waiting.length) idle.shift().give(waiting.shift()); }
	for (let i = 0; i < threads; i++) hire();

	return {
		catalogue,
		/** Always resolves, with `value` or with `error: { status, message }`. */
		run: (door, input) => new Promise((resolve) => {
			if (closed) return resolve({ error: { status: 503, message: 'O servidor está sendo encerrado.' } });
			waiting.push({ door, input, resolve });
			serve();
		}),
		async close() { closed = true; await Promise.all([...hands].map(({ worker }) => worker.terminate())); },
	};
}

function defaultLog(level, message, details) { console[level === 'info' ? 'log' : level]('[regras] ' + message, ...details); }
