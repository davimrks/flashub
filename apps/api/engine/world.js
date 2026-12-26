/**
 * What the rules find around them: `$app`, `Record`, `$security` and `$http`.
 * The rules were written for a database that answers at once, so every call here waits for its answer.
 * `ask` hands the request to the main thread, which owns the connections, and returns when it is done.
 */
const crypto = require('node:crypto');
const { join } = require('node:path');
const { createMemory } = require('./memory.js');
const { compileFilter, compileSort, quote } = require('./filter.js');

class RequestError extends Error {
	constructor(status, message, data) { super(message); this.status = status; this.data = data; }
	toString() { return this.message; }
}
class BadRequestError extends RequestError { constructor(message = 'Something went wrong while processing your request.', data) { super(400, message, data); } }
class UnauthorizedError extends RequestError { constructor(message = 'The request requires valid record authorization token.', data) { super(401, message, data); } }
class ForbiddenError extends RequestError { constructor(message = 'You are not allowed to perform this request.', data) { super(403, message, data); } }
class NotFoundError extends RequestError { constructor(message = "The requested resource wasn't found.", data) { super(404, message, data); } }

const pad = (date) => (Number.isNaN(date.getTime()) ? '' : date.toISOString().replace('T', ' '));
const toDate = (value) => (!value ? '' : pad(value instanceof Date ? value : new Date(typeof value === 'number' ? value : String(value).replace(' ', 'T'))));

/** Each kind of field keeps a single shape: never undefined, never null. */
const shape = {
	text: (v) => (v === null || v === undefined ? '' : String(v)),
	relation: (v) => (v === null || v === undefined ? '' : String(v)),
	number: (v) => Number(v) || 0,
	bool: (v) => v === true || v === 1 || v === 'true' || v === '1',
	date: toDate,
	json: (v) => (v === undefined || v === null || v === '' ? 'null' : typeof v === 'string' && isJson(v) ? v : JSON.stringify(v)),
	list: (v) => (Array.isArray(v) ? v.map(String) : v ? [String(v)] : []),
};
function isJson(text) { try { JSON.parse(text); return true; } catch { return false; } }

class Collection {
	constructor(name, columns) { this.name = name; this.id = name; this.columns = columns; }
	get fields() { return { getByName: (name) => (this.columns[name] ? { name } : null) }; }
}

class Record {
	#collection; #data = {}; #saved = null; #password = ''; #account = '';
	constructor(collection, data) {
		this.#collection = collection;
		for (const [name, { type }] of Object.entries(collection.columns)) this.#data[name] = shape[type]('');
		if (data) for (const key of Object.keys(data)) this.set(key, data[key]);
	}
	static read(collection, row) {
		const record = new Record(collection);
		for (const [name, { type }] of Object.entries(collection.columns)) if (name in row) record.#data[name] = shape[type](row[name]);
		record.#saved = { ...record.#data };
		return record;
	}
	get id() { return this.#data.id; }
	set id(value) { this.#data.id = String(value); }
	collection() { return this.#collection; }
	isNew() { return !this.#saved; }
	original() { return Record.read(this.#collection, this.#saved || {}); }
	/** A name without a column is ignored, as it always was. */
	set(name, value) {
		if (name === 'password' && this.#collection.name === 'users') return this.setPassword(value);
		// A person who already has a sign-in, as somebody who came from Google.
		if (name === 'account' && this.#collection.name === 'users') { this.#account = String(value); return; }
		const column = this.#collection.columns[name];
		if (column) this.#data[name] = shape[column.type](value);
	}
	get(name) { const type = this.#collection.columns[name]?.type; return type === 'json' ? JSON.parse(this.#data[name]) : this.#data[name]; }
	getString(name) { const v = this.#data[name]; return v === undefined ? '' : Array.isArray(v) ? JSON.stringify(v) : String(v); }
	getFloat(name) { return Number(this.#data[name]) || 0; }
	getInt(name) { return Math.trunc(Number(this.#data[name]) || 0); }
	getBool(name) { return shape.bool(this.#data[name]); }
	getStringSlice(name) { const v = this.get(name); return Array.isArray(v) ? v.map(String) : v ? [String(v)] : []; }
	setPassword(value) { this.#password = String(value); }
	takePassword() { const p = this.#password; this.#password = ''; return p; }
	get account() { return this.#account; }
	changes() { return Object.keys(this.#data).filter((k) => !this.#saved || this.#saved[k] !== this.#data[k] && JSON.stringify(this.#saved[k]) !== JSON.stringify(this.#data[k])); }
	settle() { this.#saved = { ...this.#data }; }
	publicExport() { return Object.fromEntries(Object.entries(this.#collection.columns).filter(([, c]) => !c.hidden).map(([k]) => [k, this.get(k)])); }
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const randomStringWithAlphabet = (length, alphabet) => Array.from({ length }, () => alphabet[crypto.randomInt(alphabet.length)]).join('');
const newId = () => randomStringWithAlphabet(15, 'abcdefghijklmnopqrstuvwxyz0123456789');

const $security = {
	randomStringWithAlphabet,
	randomString: (length) => randomStringWithAlphabet(length, ALPHABET),
	sha256: (text) => crypto.createHash('sha256').update(String(text)).digest('hex'),
	hs256: (text, secret) => crypto.createHmac('sha256', secret).update(String(text)).digest('hex'),
	equal: (a, b) => { const [x, y] = [a, b].map((v) => crypto.createHash('sha256').update(String(v)).digest()); return crypto.timingSafeEqual(x, y); },
	/** AES-256-GCM with the nonce in front, the same envelope as before, so that keys already stored still open. */
	encrypt: (text, key) => {
		const nonce = crypto.randomBytes(12);
		const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(key), nonce);
		return Buffer.concat([nonce, cipher.update(String(text), 'utf8'), cipher.final(), cipher.getAuthTag()]).toString('base64');
	},
	decrypt: (sealed, key) => {
		const raw = Buffer.from(String(sealed), 'base64');
		const open = crypto.createDecipheriv('aes-256-gcm', Buffer.from(key), raw.subarray(0, 12));
		open.setAuthTag(raw.subarray(-16));
		return Buffer.concat([open.update(raw.subarray(12, -16)), open.final()]).toString('utf8');
	},
};

const RETRY = new Set(['40001', '40P01']);
const FAILED = { create: 'Failed to create record.', update: 'Failed to update record.', delete: 'Failed to delete record. Make sure that the record is not part of a required relation reference.' };

function createWorld({ ask, catalogue, env = process.env, rules = join(__dirname, '../rules') }) {
	const collections = Object.fromEntries(Object.entries(catalogue).map(([name, { columns }]) => [name, new Collection(name, columns)]));
	const collectionOf = (name) => { if (!Object.hasOwn(collections, name)) throw new NotFoundError(); return collections[name]; };
	const columnsSql = Object.fromEntries(Object.entries(catalogue).map(([name, { columns }]) => [name, Object.entries(columns).map(([c, { type }]) => {
		const field = 't.' + quote(c);
		if (type === 'date') return 'to_char(' + field + " at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS\"Z\"') as " + quote(c);
		return type === 'json' ? field + '::text as ' + quote(c) : field;
	}).join(', ')]));
	const logger = Object.fromEntries(['info', 'warn', 'error'].map((level) => [level, (message, ...details) => ask({ op: 'log', level, message: String(message), details: details.map(String) })]));

	/** Failure of the database, in words that never carry its contents. */
	const explain = (error, kind) => {
		if (error instanceof RequestError || !error.code) return error;
		if (/^(23|22)/.test(error.code)) return Object.assign(new BadRequestError(FAILED[kind] || undefined), { code: error.code, constraint: error.constraint });
		return error;
	};

	function open(tx) {
		const run = (sql, values = [], kind) => {
			if (tx?.broken) throw tx.broken;
			try {
				return ask({ op: 'query', tx: tx?.id, sql, values });
			} catch (error) {
				// After an error Postgres refuses the whole transaction, even when the rule goes on.
				if (tx && !tx.attempt) tx.broken = error;
				throw explain(error, kind);
			}
		};
		const memory = tx && env.FLASHUB_RULES_MEMORY !== 'off' ? createMemory(run) : null;
		const select = (name, { filter, params, sort, limit = 0, offset = 0, what }) => {
			const collection = collectionOf(name);
			const { where, joins, values, tables, terms } = compileFilter(catalogue, name, filter, params || {});
			const from = 'select ' + (what || columnsSql[name]) + ' from public.' + quote(name) + ' t' + joins;
			if (what) return run(from + (where ? ' where ' + where : ''), values);
			const tail = ' order by ' + compileSort(catalogue, name, sort) + (limit > 0 ? ' limit ' + Math.trunc(limit) : '') + (offset > 0 ? ' offset ' + Math.trunc(offset) : '');
			const rows = memory ? memory.read({ columns: collection.columns, tables: [name, ...tables], select: from, terms, where, values, tail, limited: limit > 0 || offset > 0 })
				: run(from + (where ? ' where ' + where : '') + tail, values);
			return rows.map((row) => Record.read(collection, row));
		};
		const write = (record) => {
			const { name, columns } = record.collection();
			const fresh = record.isNew();
			const now = pad(new Date());
			if (fresh) {
				if (!record.id) record.id = newId();
				if (columns.created) record.set('created', now);
			}
			const password = name === 'users' ? record.takePassword() : '';
			const changed = record.changes();
			if (!fresh && !changed.length && !password) return;
			if (columns.updated) { record.set('updated', now); if (!changed.includes('updated')) changed.push('updated'); }
			const values = changed.map((c) => { const v = record.getString(c); const { type } = columns[c]; return type === 'json' ? (v === 'null' ? null : v) : ['relation', 'date'].includes(type) ? v || null : type === 'list' ? record.get(c) : record.get(c); });
			const place = (c, i) => '$' + (i + 1) + ({ json: '::jsonb', date: '::timestamptz', list: '::text[]' }[columns[c].type] || '');
			const names = changed.map(quote), places = changed.map(place);
			if (name === 'users' && (fresh || password || changed.includes('email'))) {
				const account = record.account || ask({ op: 'account', tx: tx?.id, id: record.id, fresh, email: record.getString('email'), password });
				if (fresh) { names.push('"auth_id"'); values.push(account); places.push('$' + values.length + '::uuid'); }
			}
			if (fresh) run('insert into public.' + quote(name) + ' (' + names.join(', ') + ') values (' + places.join(', ') + ')', values, 'create');
			else {
				values.push(record.id);
				run('update public.' + quote(name) + ' set ' + names.map((n, i) => n + ' = ' + places[i]).join(', ') + ' where id = $' + values.length, values, 'update');
			}
			record.settle();
			memory?.forget(name);
		};
		const app = {
			findCollectionByNameOrId: collectionOf,
			findRecordById(name, id) {
				const [found] = select(name.name || name, { filter: 'id = {:id}', params: { id: String(id || '') } });
				if (!found) throw new NotFoundError();
				return found;
			},
			/** `uid` is the account in Supabase Auth. */
			findPersonByAccount(uid) {
				const [row] = run('select id from public.users where auth_id = $1::uuid', [uid]);
				return row ? app.findRecordById('users', row.id) : null;
			},
			findRecordsByFilter: (name, filter, sort, limit, offset, params) => select(name.name || name, { filter, sort, limit, offset, params }),
			findFirstRecordByFilter(name, filter, params) {
				const [found] = select(name, { filter, params, limit: 1 });
				if (!found) throw new NotFoundError();
				return found;
			},
			findAllRecords: (name) => select(name, {}),
			countRecords: (name, condition) => Number(select(name, { ...condition, what: 'count(*)::int as total' })[0].total),
			save: write,
			delete: (record) => { run('delete from public.' + quote(record.collection().name) + ' where id = $1', [record.id], 'delete'); memory?.clear(); },
			/** Tries something that may be refused by the database without losing the rest of the transaction. */
			attempt(work) {
				if (!tx) return work();
				const outer = tx.attempt;
				const point = 'p' + (tx.points = (tx.points || 0) + 1);
				run('savepoint ' + point);
				tx.attempt = true;
				try {
					const result = work();
					ask({ op: 'query', tx: tx.id, sql: 'release savepoint ' + point, values: [] });
					return result;
				} catch (error) {
					if (RETRY.has(error.code)) { tx.broken = error; throw error; }
					ask({ op: 'query', tx: tx.id, sql: 'rollback to savepoint ' + point, values: [] });
					memory?.clear();
					throw error;
				} finally { tx.attempt = outer; }
			},
			/** All or nothing, as if nobody else were using the database. When two people collide, one of them starts again. */
			runInTransaction(work) {
				if (tx) return work(app);
				for (let turn = 1; ; turn++) {
					const own = { id: ask({ op: 'begin' }) };
					try {
						const result = work(open(own));
						if (own.broken) throw own.broken;
						ask({ op: 'commit', tx: own.id });
						return result;
					} catch (error) {
						ask({ op: 'rollback', tx: own.id });
						const cause = own.broken || error;
						if (!RETRY.has(cause.code)) throw error;
						if (turn >= 8) throw Object.assign(new RequestError(503, 'Muita gente usando agora. Tente de novo em instantes.'), { cause });
						ask({ op: 'wait', time: Math.random() * 25 * 2 ** turn });
					}
				}
			},
			settings: () => ({ meta: { appURL: env.FLASHUB_APP_URL || '', senderName: 'Flashub' } }),
			logger: () => logger,
		};
		return app;
	}

	const $app = open(null);
	const globals = {
		$app, $security, Record, BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError,
		$dbx: { exp: (filter, params) => ({ filter, params }) },
		$os: { getenv: (name) => env[name] || '' },
		$http: { send: (request) => { const answer = ask({ op: 'http', request }); return { ...answer, get json() { return JSON.parse(answer.body); } }; } },
		__hooks: rules,
	};
	Object.assign(globalThis, globals);
	return { $app, rules, RequestError };
}

module.exports = { createWorld, Record, RequestError, toDate };
