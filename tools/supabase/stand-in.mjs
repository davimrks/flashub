/**
 * Stands in for Supabase on this computer, for the tests and the demonstration: the real Postgres of the migrations, in memory
 * or in a folder, with the parts of Auth, Data, Storage and Realtime that Flashub uses. Never for real people.
 *
 *   const supabase = await startSupabase({ port, folder });   // supabase.env has what the server needs
 */
import { createHash, createSign, generateKeyPairSync, randomBytes, randomUUID, scryptSync, createPrivateKey, createPublicKey, createVerify } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import { dirname, join, resolve, sep } from 'node:path';
import pg from 'pg';
import { WebSocketServer } from 'ws';
import { openPostgres } from './local.mjs';
import { openWire } from './wire.mjs';

const host = '127.0.0.1';
const freePort = () => new Promise((done) => { const s = createNetServer(); s.listen(0, host, () => { const { port } = s.address(); s.close(() => done(port)); }); });
const base64 = (value) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)).toString('base64url');
const HOUR = 3600;

export async function startSupabase({ port = 0, folder, empty = false } = {}) {
	port ||= await freePort();
	const url = 'http://' + host + ':' + port;
	const place = folder && resolve(folder);
	if (place) mkdirSync(place, { recursive: true });
	const keep = (name, make) => {
		if (!place) return make();
		const file = join(place, name);
		if (!existsSync(file)) writeFileSync(file, make());
		return readFileSync(file, 'utf8');
	};
	const data = place && join(place, 'postgres');
	const db = await (data && existsSync(data) ? (await import('@electric-sql/pglite')).PGlite.create(data) : openPostgres({ dir: data, empty }));
	await db.exec(`
		create schema if not exists stand_in;
		create table if not exists stand_in.changes (n bigint generated always as identity, "table" text, type text, id text);
		truncate stand_in.changes;
		create or replace function public.stand_in_changed() returns trigger language plpgsql security definer as $$ begin
			insert into stand_in.changes ("table", type, id) values (tg_table_name, tg_op, coalesce(new.id, old.id)); return null; end $$;
		do $$ declare t record; begin for t in select tablename from pg_publication_tables where pubname = 'supabase_realtime' loop
			execute format('create or replace trigger stand_in_changed after insert or update or delete on public.%I for each row execute function public.stand_in_changed()', t.tablename); end loop; end $$;`);
	const wire = await openWire({ db, host });
	const dbUrl = 'postgres://postgres:postgres@' + host + ':' + wire.port + '/postgres';
	// One visitor at a time inside the database; the others wait in line here.
	const pool = new pg.Pool({ connectionString: dbUrl, max: 2 });
	pool.on('error', () => {});
	const query = async (sql, values) => (await pool.query(sql, values)).rows;

	const secretKey = keep('chave-secreta', () => 'sb_secret_' + randomBytes(18).toString('hex'));
	const publicKey = 'sb_publishable_demonstracao';
	const privateKey = createPrivateKey(keep('assinatura.pem', () => generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ type: 'pkcs8', format: 'pem' })));
	const verifyKey = createPublicKey(privateKey);
	const jwk = { ...verifyKey.export({ format: 'jwk' }), kid: 'local', alg: 'ES256', use: 'sig', key_ops: ['verify'] };
	const sign = (claims) => {
		const body = base64({ alg: 'ES256', typ: 'JWT', kid: 'local' }) + '.' + base64(claims);
		return body + '.' + createSign('SHA256').update(body).sign({ key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
	};
	const read = (token) => {
		const [head, body, signature] = String(token || '').split('.');
		if (!signature || !createVerify('SHA256').update(head + '.' + body).verify({ key: verifyKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))) return null;
		const claims = JSON.parse(Buffer.from(body, 'base64url'));
		return claims.exp > Date.now() / 1000 ? claims : null;
	};
	const lock = (password, salt = randomBytes(12).toString('hex')) => salt + ':' + scryptSync(password, salt, 32, { N: 1024 }).toString('hex');
	const opens = (password, locked) => !!locked && lock(password, locked.split(':')[0]) === locked;

	// ---------- Accounts
	const refreshes = new Map(), links = new Map(), ended = new Set(), codes = new Map();
	const state = { google: null };
	const fail = (status, code, message) => Object.assign(new Error(message), { status, code });
	const userOf = (row) => ({ id: row.id, aud: 'authenticated', role: 'authenticated', email: row.email, email_confirmed_at: row.created_at, app_metadata: { provider: row.provider, providers: [row.provider] }, user_metadata: row.raw_user_meta_data, identities: [], created_at: row.created_at });
	const session = (row, method, id = randomUUID()) => {
		const refresh = randomBytes(16).toString('hex');
		refreshes.set(refresh, { id: row.id, method, session: id });
		const now = Math.floor(Date.now() / 1000);
		const access = sign({ iss: url + '/auth/v1', sub: row.id, aud: 'authenticated', exp: now + HOUR, iat: now, email: row.email, role: 'authenticated', aal: 'aal1', session_id: id, is_anonymous: false, amr: [{ method, timestamp: now }], app_metadata: { provider: row.provider }, user_metadata: row.raw_user_meta_data });
		return { access_token: access, token_type: 'bearer', expires_in: HOUR, expires_at: now + HOUR, refresh_token: refresh, user: userOf(row) };
	};
	// As in the real one, the accounts live apart from the tables: a transaction of the server never sees them.
	const book = place && join(place, 'contas.json');
	const accounts = new Map(book && existsSync(book) ? JSON.parse(readFileSync(book, 'utf8')).map((row) => [row.id, row]) : []);
	const saveBook = () => { if (!book) return; writeFileSync(book + '.novo', JSON.stringify([...accounts.values()])); renameSync(book + '.novo', book); };
	const account = (field, value) => [...accounts.values()].find((row) => row[field] === value);
	const change = (id, data) => { const row = accounts.get(id); if (!row) throw fail(404, 'user_not_found', 'User not found'); Object.assign(row, data); saveBook(); return row; };
	const add = (data) => { const row = { id: randomUUID(), provider: 'email', raw_user_meta_data: {}, created_at: new Date().toISOString(), ...data }; accounts.set(row.id, row); saveBook(); return row; };
	const auth = {
		'GET /.well-known/jwks.json': () => ({ keys: [jwk] }),
		'GET /settings': () => ({ external: { email: true, google: !!state.google }, disable_signup: true }),
		'POST /token': async ({ params, body }) => {
			if (params.get('grant_type') === 'password') {
				const row = account('email', String(body.email).toLowerCase());
				if (!row || !opens(String(body.password), row.encrypted_password)) throw fail(400, 'invalid_credentials', 'Invalid login credentials');
				return session(row, 'password');
			}
			if (params.get('grant_type') === 'pkce') {
				const kept = codes.get(body.auth_code);
				codes.delete(body.auth_code);
				if (!kept || createHash('sha256').update(String(body.code_verifier)).digest('base64url') !== kept.challenge) throw fail(400, 'bad_code_verifier', 'code challenge does not match');
				return session(account('id', kept.id), 'oauth');
			}
			const kept = refreshes.get(body.refresh_token);
			const row = kept && !ended.has(kept.session) && account('id', kept.id);
			if (!row) throw fail(400, 'refresh_token_not_found', 'Invalid Refresh Token');
			return session(row, kept.method, kept.session);
		},
		'GET /user': async ({ claims }) => { const row = claims && !ended.has(claims.session_id) && account('id', claims.sub); if (!row) throw fail(403, 'session_not_found', 'Session not found'); return userOf(row); },
		'PUT /user': async ({ claims, body }) => {
			if (!claims) throw fail(401, 'no_authorization', 'Missing authorization');
			if (body.password) { if (body.password.length < 8) throw fail(422, 'weak_password', 'Password should be at least 8 characters.'); change(claims.sub, { encrypted_password: lock(body.password) }); }
			return userOf(account('id', claims.sub));
		},
		'POST /logout': async ({ claims, params }) => {
			if (!claims) return null;
			const scope = params.get('scope') || 'global';
			for (const { id, session: s } of refreshes.values()) if (id === claims.sub && (scope === 'global' || (scope === 'others') === (s !== claims.session_id))) ended.add(s);
			return null;
		},
		'POST /verify': async ({ body }) => {
			const kept = links.get(body.token_hash);
			links.delete(body.token_hash);
			if (!kept || kept.type !== body.type || kept.until < Date.now()) throw fail(403, 'otp_expired', 'Email link is invalid or has expired');
			return session(account('id', kept.id), kept.type === 'recovery' ? 'recovery' : 'otp');
		},
		/** The visit to Google ends at once, with the person chosen by the test. */
		'GET /authorize': async ({ params, response }) => {
			const back = new URL(params.get('redirect_to'));
			if (!state.google) { back.searchParams.set('error', 'access_denied'); return void response.writeHead(302, { location: back.href }).end(); }
			const { email, name } = state.google;
			let row = account('email', email);
			row ||= add({ email, raw_user_meta_data: { full_name: name, email_verified: true }, provider: 'google' });
			const code = randomUUID();
			codes.set(code, { id: row.id, challenge: params.get('code_challenge') });
			back.searchParams.set('code', code);
			response.writeHead(302, { location: back.href }).end();
		},
	};
	const admin = {
		'POST /admin/users': async ({ body }) => {
			if (account('email', body.email.toLowerCase())) throw fail(422, 'email_exists', 'A user with this email address has already been registered');
			const row = add({ ...(body.id && { id: body.id }), email: body.email.toLowerCase(), encrypted_password: body.password_hash || lock(body.password || randomBytes(12).toString('hex')), raw_user_meta_data: body.user_metadata || {} });
			return userOf(row);
		},
		'PUT /admin/users/:id': async ({ id, body }) => {
			if (body.password) change(id, { encrypted_password: lock(body.password) });
			if (body.email) change(id, { email: body.email.toLowerCase() });
			return userOf(account('id', id));
		},
		'DELETE /admin/users/:id': async ({ id }) => { accounts.delete(id); saveBook(); return {}; },
		'POST /admin/generate_link': async ({ body }) => {
			const row = account('email', body.email.toLowerCase());
			if (!row) throw fail(404, 'user_not_found', 'User with this email not found');
			const token = randomBytes(24).toString('hex');
			links.set(token, { id: row.id, type: body.type, until: Date.now() + HOUR * 1000 });
			return { ...userOf(row), action_link: '', email_otp: '', hashed_token: token, verification_type: body.type, redirect_to: '' };
		},
	};

	// ---------- Rows, with the permissions of who asks
	const as = async (who, work) => {
		const client = await pool.connect();
		try {
			await client.query('begin');
			await client.query("select set_config('request.jwt.claim.sub', $1, true)", [who.sub || '']);
			await client.query('set local role ' + who.role);
			const result = await work(client);
			await client.query('commit');
			return result;
		} catch (error) { await client.query('rollback').catch(() => {}); throw error; } finally { client.release(); }
	};
	const quote = (asked) => { const name = asked.replace(/^"(.*)"$/, '$1'); if (!/^\w+$/.test(name)) throw fail(400, 'PGRST100', 'Unexpected name ' + name); return '"' + name + '"'; };
	const filterOf = (params, values) => {
		const parts = [];
		for (const [key, text] of params) {
			if (['select', 'order', 'limit', 'offset', 'columns', 'on_conflict'].includes(key)) continue;
			const [, not, op, raw] = /^(not\.)?(eq|neq|gt|gte|lt|lte|is|in)\.(.*)$/s.exec(text) || [];
			if (!op) throw fail(400, 'PGRST100', 'Filter not known by the stand-in: ' + key + '=' + text);
			let sql;
			if (op === 'is') sql = quote(key) + ' is ' + { null: 'null', true: 'true', false: 'false' }[raw];
			else if (op === 'in') { values.push(raw.slice(1, -1).split(',').map((v) => v.replace(/^"|"$/g, ''))); sql = quote(key) + '::text = any($' + values.length + '::text[])'; }
			else { values.push(raw); sql = quote(key) + { eq: ' = ', neq: ' <> ', gt: ' > ', gte: ' >= ', lt: ' < ', lte: ' <= ' }[op] + '$' + values.length; }
			parts.push(not ? 'not (' + sql + ')' : sql);
		}
		return parts.length ? ' where ' + parts.join(' and ') : '';
	};
	async function rows({ method, table, params, headers, body, who, response }) {
		const name = 'public.' + quote(table), values = [];
		const columns = (params.get('select') || '*').split(',').map((c) => (c.trim() === '*' ? '*' : quote(c.trim()))).join(', ');
		let sql;
		if (method === 'GET' || method === 'HEAD') {
			const where = filterOf(params, values);
			const order = params.get('order')?.split(',').map((o) => { const [c, way] = o.split('.'); return quote(c) + (way === 'desc' ? ' desc' : ''); }).join(', ');
			// Supabase never sends more than a thousand rows at once.
			sql = 'select ' + columns + ' from ' + name + where + (order ? ' order by ' + order : '') + ' limit ' + Math.min(Number(params.get('limit') ?? 1000), 1000) + ' offset ' + Number(params.get('offset') || 0);
		} else if (method === 'POST') {
			const list = [].concat(body), keys = Object.keys(list[0]);
			sql = 'insert into ' + name + ' (' + keys.map(quote).join(', ') + ') values ' + list.map((row) => '(' + keys.map((k) => { values.push(row[k] !== null && typeof row[k] === 'object' ? JSON.stringify(row[k]) : row[k]); return '$' + values.length; }).join(', ') + ')').join(', ') + ' returning ' + columns;
		} else if (method === 'DELETE') sql = 'delete from ' + name + filterOf(params, values) + ' returning id';
		else throw fail(405, 'PGRST117', 'Unsupported method');
		// As text, so that dates and numbers leave as Postgres writes them.
		const text = sql.startsWith('select') ? 'select coalesce(json_agg(r), \'[]\')::text as out from (' + sql + ') r' : 'with r as (' + sql + ') select coalesce(json_agg(r), \'[]\')::text as out from r';
		const out = await as(who, async (client) => (await client.query(text, values)).rows[0].out).catch((error) => { throw error.status ? error : fail(error.code === '42501' ? (who.role === 'anon' ? 401 : 403) : 400, error.code || 'PGRST000', error.message); });
		if (method !== 'GET' && !/return=representation/.test(headers.prefer || '')) return void response.writeHead(method === 'POST' ? 201 : 204).end();
		if (/pgrst\.object/.test(headers.accept || '')) {
			const list = JSON.parse(out);
			if (list.length !== 1) throw fail(406, 'PGRST116', 'Cannot coerce the result to a single JSON object');
			return list[0];
		}
		response.writeHead(method === 'POST' ? 201 : 200, { 'content-type': 'application/json' }).end(out);
	}

	// ---------- Files
	const shelf = new Map();
	const fileOf = (path) => { const file = resolve(place || '/', 'arquivos', path); if (place && !file.startsWith(join(place, 'arquivos') + sep)) throw fail(400, 'InvalidKey', 'Invalid key'); return file; };
	const store = {
		put(path, type, bytes) { if (!place) return shelf.set(path, { type, bytes }); const file = fileOf(path); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, bytes); writeFileSync(file + '.tipo', type); },
		get(path) { if (!place) return shelf.get(path); const file = fileOf(path); return existsSync(file) ? { bytes: readFileSync(file), type: readFileSync(file + '.tipo', 'utf8') } : undefined; },
		drop(path) { if (!place) return shelf.delete(path); const file = fileOf(path); rmSync(file, { force: true }); rmSync(file + '.tipo', { force: true }); },
	};
	async function objects({ method, path, params, headers, bytes, body, who, response }) {
		const send = (file) => { if (!file) throw fail(400, 'NoSuchKey', 'Object not found'); response.writeHead(200, { 'content-type': file.type, 'cache-control': 'public, max-age=3600', 'access-control-allow-origin': '*' }).end(file.bytes); };
		const [first, ...rest] = path.split('/');
		if (first === 'public') { const [bucket] = await query('select public from storage.buckets where id = $1', [rest[0]]); return send(bucket?.public && store.get(rest.join('/'))); }
		if (first === 'sign' && method === 'GET') { const claims = read(params.get('token')); if (claims?.file !== rest.join('/')) throw fail(400, 'InvalidJWT', 'Invalid signature'); return send(store.get(claims.file)); }
		if (first === 'sign') {
			if (who.role !== 'service_role') await as(who, async (client) => { const [bucket, ...name] = rest; if (!(await client.query('select 1 from storage.objects where bucket_id = $1 and name = $2', [bucket, name.join('/')])).rows.length) throw fail(400, 'NoSuchKey', 'Object not found'); });
			return { signedURL: '/object/sign/' + rest.join('/') + '?token=' + sign({ file: rest.join('/'), exp: Date.now() / 1000 + body.expiresIn }) };
		}
		if (who.role !== 'service_role') throw fail(403, 'AccessDenied', 'new row violates row-level security policy');
		if (method === 'GET') return send(store.get(path));
		if (method === 'DELETE') { for (const name of body.prefixes) { store.drop(first + '/' + name); await query('delete from storage.objects where bucket_id = $1 and name = $2', [first, name]); } return body.prefixes.map((name) => ({ name })); }
		if (store.get(path) && headers['x-upsert'] !== 'true') throw fail(400, 'Duplicate', 'The resource already exists');
		// The library sends either the bytes or a form with one file.
		let type = headers['content-type'], content = bytes;
		if (/^multipart/.test(type || '')) { const form = await new Response(bytes, { headers: { 'content-type': type } }).formData(); const file = [...form.values()].find((v) => typeof v !== 'string'); type = file.type; content = Buffer.from(await file.arrayBuffer()); }
		store.put(path, type, content);
		await query('insert into storage.objects (bucket_id, name) values ($1, $2)', [first, rest.join('/')]);
		return { Id: randomUUID(), Key: path };
	}

	const server = createServer(async (request, response) => {
		const address = new URL(request.url, url);
		const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': request.headers['access-control-request-headers'] || '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' };
		for (const [name, value] of Object.entries(cors)) response.setHeader(name, value);
		if (request.method === 'OPTIONS') return response.writeHead(204).end();
		try {
			const chunks = [];
			for await (const chunk of request) chunks.push(chunk);
			const bytes = Buffer.concat(chunks);
			const body = /json/.test(request.headers['content-type'] || '') && bytes.length ? JSON.parse(bytes) : {};
			const bearer = (request.headers.authorization || '').replace(/^Bearer /i, '');
			const claims = read(bearer);
			const master = request.headers.apikey === secretKey;
			const who = claims ? { role: 'authenticated', sub: claims.sub } : { role: master ? 'service_role' : 'anon' };
			// `/stand-in` lets a test choose who Google says the person is.
			const [, service, , ...rest] = address.pathname.split('/');
			const path = rest.map(decodeURIComponent).join('/');
			const call = { method: request.method, params: address.searchParams, headers: request.headers, body, bytes, claims, who, response };
			let answer;
			if (service === 'stand-in') {
				if (!master) throw fail(403, 'not_admin', 'Not allowed');
				state.google = body.google || null;
				answer = {};
			} else if (service === 'auth') {
				const [, , id] = path.split('/');
				const door = request.method + ' /' + (path.startsWith('admin/users/') ? 'admin/users/:id' : path);
				if (admin[door] && !master) throw fail(403, 'not_admin', 'User not allowed');
				if (!admin[door] && !auth[door]) throw fail(404, 'not_found', 'Not in the stand-in: ' + door);
				answer = await (admin[door] || auth[door])({ ...call, id });
			} else if (service === 'rest') answer = await rows({ ...call, table: path });
			else if (service === 'storage') answer = await objects({ ...call, path: path.replace(/^object\//, '') });
			else throw fail(404, 'not_found', 'Not found');
			if (!response.headersSent) response.writeHead(answer === null ? 204 : 200, { 'content-type': 'application/json' }).end(answer === null ? undefined : JSON.stringify(answer));
		} catch (error) {
			if (!error.status) console.error('[supabase local]', request.method, request.url, error);
			if (!response.headersSent) response.writeHead(error.status || 500, { 'content-type': 'application/json' });
			response.end(JSON.stringify({ code: error.code, error_code: error.code, msg: error.message, message: error.message, error: error.code, statusCode: String(error.status || 500) }));
		}
	});

	// ---------- What changes while somebody watches
	const watchers = new Set();
	const sockets = new WebSocketServer({ server, path: '/realtime/v1/websocket' });
	sockets.on('connection', (socket) => {
		const topics = new Map();
		const send = (topic, event, payload, ref = null, join = null) => { if (socket.readyState === 1) socket.send(JSON.stringify([join, ref, topic, event, payload])); };
		const watcher = { topics, send };
		watchers.add(watcher);
		socket.on('close', () => watchers.delete(watcher));
		socket.on('message', (raw) => {
			const message = JSON.parse(raw);
			const [join, ref, topic, event, payload] = Array.isArray(message) ? message : [message.join_ref, message.ref, message.topic, message.event, message.payload];
			if (event === 'phx_join') {
				const claims = read(payload.access_token);
				const wanted = (payload.config?.postgres_changes || []).map((change, i) => ({ ...change, id: i + 1 }));
				topics.set(topic, { claims, wanted });
				send(topic, 'phx_reply', { status: 'ok', response: { postgres_changes: wanted } }, ref, join);
				send(topic, 'system', { status: 'ok', extension: 'postgres_changes', message: 'Subscribed to PostgreSQL', channel: topic.replace('realtime:', '') }, null, join);
			} else if (event === 'access_token') { const kept = topics.get(topic); if (kept) kept.claims = read(payload.access_token); }
			else if (event === 'phx_leave') { topics.delete(topic); send(topic, 'phx_reply', { status: 'ok', response: {} }, ref, join); }
			else if (event === 'heartbeat') send(topic, 'phx_reply', { status: 'ok', response: {} }, ref, join);
		});
	});
	const columnsOf = new Map();
	const announce = async ({ table, type, id }) => {
		if (![...watchers].some((w) => [...w.topics.values()].some((t) => t.wanted.some((c) => c.table === table)))) return;
		if (!columnsOf.has(table)) columnsOf.set(table, (await query("select a.attname as name, format_type(a.atttypid, null) as type from pg_attribute a where a.attrelid = ('public.' || quote_ident($1))::regclass and a.attnum > 0 and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')", [table])));
		const columns = columnsOf.get(table);
		for (const { topics, send } of [...watchers]) for (const [topic, { claims, wanted }] of topics) {
			const ids = wanted.filter((c) => c.table === table && ['*', type].includes(c.event)).map((c) => c.id);
			if (!ids.length || !claims) continue;
			let record = {};
			if (type !== 'DELETE') {
				[record] = await as({ role: 'authenticated', sub: claims.sub }, async (client) => (await client.query('select to_json(r) as row from (select ' + columns.map((c) => quote(c.name)).join(', ') + ' from public.' + quote(table) + ' where id = $1) r', [id])).rows.map((r) => r.row));
				if (!record) continue;
			}
			send(topic, 'postgres_changes', { ids, data: { schema: 'public', table, type, commit_timestamp: new Date().toISOString(), columns, record, old_record: type === 'INSERT' ? {} : { id }, errors: null } });
		}
	};
	let line = Promise.resolve(), looking = false;
	const look = async () => { for (const change of (await query('with gone as (delete from stand_in.changes returning *) select * from gone order by n'))) await announce(change); };
	const clock = setInterval(() => {
		if (looking || !watchers.size) return;
		looking = true;
		line = look().catch((error) => console.error('[supabase local] realtime', error)).finally(() => { looking = false; });
	}, 150);

	await new Promise((done, broken) => { server.once('error', broken); server.listen(port, host, done); });
	return {
		url, state, query, links,
		env: { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: publicKey, SUPABASE_SECRET_KEY: secretKey, SUPABASE_DB_URL: dbUrl, SUPABASE_DB_CONNECTIONS: '4' },
		async close() {
			clearInterval(clock);
			for (const socket of sockets.clients) socket.terminate();
			sockets.close();
			server.closeAllConnections();
			await new Promise((done) => server.close(done));
			await line;
			await pool.end();
			await wire.close();
			await db.close();
		},
	};
}
