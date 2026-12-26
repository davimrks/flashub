/** The server of Flashub: receives the calls, finds out who is asking and hands them to the rules. */
import { randomInt } from 'node:crypto';
import { Readable } from 'node:stream';
import express from 'express';
import pg from 'pg';
import { createEngine } from './engine/engine.mjs';
import { createAccounts, createFiles, createMail, SHELVES } from './outside.mjs';

const NEEDED = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_DB_URL'];
const newId = () => Array.from({ length: 15 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(36)]).join('');
const failure = (status, message) => Object.assign(new Error(message), { status });
const isLocal = (url) => ['127.0.0.1', 'localhost', '[::1]', '::1'].includes(new URL(url).hostname);
/** The proxy says who is calling. `X-Forwarded-For` is written by the visitor, so it is never used. */
const addressOf = (request) => String(request.headers['x-real-ip'] || request.socket.remoteAddress).trim();
const escape = (v) => String(v).replace(/[&<>"]/g, '');

function print(level, message, details = []) {
	console[level === 'info' ? 'log' : level]('[flashub] ' + message, ...details);
}

export function createPool(connectionString, { size = 8, ca, log = print } = {}) {
	const pool = new pg.Pool({
		connectionString, max: size, idleTimeoutMillis: 60000, connectionTimeoutMillis: 15000, statement_timeout: 60000, idle_in_transaction_session_timeout: 120000, application_name: 'flashub',
		...(!isLocal(connectionString) && { ssl: ca ? { ca } : { rejectUnauthorized: false } }),
	});
	pool.on('error', (error) => log('error', 'idle connection lost', [error.message]));
	return pool;
}

/** Few tries for each address in a while, on what anybody can call. */
function createGate({ limit, time }) {
	const visits = new Map();
	return (key) => {
		const now = Date.now();
		if (visits.size > 5000) for (const [k, v] of visits) if (v.until < now) visits.delete(k);
		const visit = visits.get(key);
		if (!visit || visit.until < now) { visits.set(key, { count: 1, until: now + time }); return; }
		if (++visit.count > limit) throw failure(429, 'Muitas solicitações. Aguarde um pouco e tente novamente.');
	};
}

export async function createApi({ env = process.env, jobs = env.FLASHUB_JOBS !== 'off', log = print, doors } = {}) {
	const missing = NEEDED.filter((name) => !env[name]);
	if (missing.length) throw new Error('Faltam no .env: ' + missing.join(', ') + '. Veja docs/supabase.md.');
	const config = { url: env.SUPABASE_URL, secret: env.SUPABASE_SECRET_KEY, log };
	const pool = createPool(env.SUPABASE_DB_URL, { size: Number(env.SUPABASE_DB_CONNECTIONS) || 8, ca: env.SUPABASE_DB_CA, log });
	const accounts = createAccounts(config);
	const files = createFiles(config);
	const mail = createMail({ env });
	const threads = Math.min(Number(env.FLASHUB_RULES_THREADS) || 4, pool.options.max);
	const engine = await createEngine({ database: pool, accounts, threads, env: { ...env }, log, ...(doors && { doors }) }).catch(async (error) => { await pool.end(); throw error; });

	const free = isLocal(env.SUPABASE_URL);
	const byAddress = createGate({ limit: free ? 10000 : 20, time: 600000 });
	const byEmail = createGate({ limit: free ? 10000 : 4, time: 600000 });

	const run = async (door, input) => {
		const answer = await engine.run(door, input);
		if (answer.error) throw Object.assign(failure(answer.error.status, answer.error.message), { data: answer.error.data });
		return answer.value;
	};
	const tokenOf = (request) => /^(?:Bearer\s+)?(\S+)$/i.exec(request.headers.authorization || '')?.[1];
	const signedIn = async (request) => {
		const who = await accounts.read(tokenOf(request));
		if (!who) throw failure(401, 'Sua sessão expirou. Entre na sua conta novamente.');
		return who;
	};
	/** Fields and files, from a form or from plain JSON. A field sent many times becomes a list. */
	const readForm = async (request, limit) => {
		if (!/^multipart\/form-data/i.test(request.headers['content-type'] || '')) return { fields: request.body || {}, files: [] };
		if (!(Number(request.headers['content-length']) <= limit)) throw failure(413, 'O envio é grande demais.');
		const form = await new Response(Readable.toWeb(request), { headers: { 'content-type': request.headers['content-type'] } }).formData();
		const fields = {}, sent = [];
		for (const [key, value] of form) {
			if (typeof value !== 'string') { if (value.size) sent.push(value); } else fields[key] = key in fields ? [].concat(fields[key], value) : value;
		}
		return { fields, files: sent };
	};
	/** The files go first, and leave again when the rules say no. */
	const withFiles = async (table, id, list, work) => {
		const names = list.length ? await files.keep(table, id, list) : [];
		let result;
		try { result = await work(names); } catch (error) { await files.drop(table, id, names); throw error; }
		await files.drop(table, id, result?.gone);
		return result;
	};
	const pageOf = (request) => {
		if (env.FLASHUB_APP_URL) return env.FLASHUB_APP_URL.replace(/\/+$/, '');
		if (free) return 'http://' + request.headers.host;
		throw failure(500, 'Falta FLASHUB_APP_URL no .env.');
	};
	const LETTERS = {
		magiclink: { subject: 'Confirme seu e-mail · Flashub', title: 'Bem-vindo ao Flashub', text: 'Confirme seu e-mail para associar recargas e usar benefícios com segurança.', button: 'Confirmar meu e-mail' },
		recovery: { subject: 'Defina sua senha · Flashub', title: 'Acesse o Flashub', text: 'Use o link abaixo para definir uma nova senha.', button: 'Definir minha senha' },
	};
	const sendLink = async (request, email, type) => {
		const { subject, title, text, button } = LETTERS[type];
		const page = pageOf(request);
		const token = await accounts.link(email, type);
		if (!token) return;
		await mail.send({ to: email, subject, html: '<h2>' + title + '</h2><p>' + text + '</p><p><a href="' + page + '/confirmar?tipo=' + type + '&codigo=' + encodeURIComponent(token) + '">' + button + '</a></p><p>O link vale por uma hora e abre uma vez só. Se não foi você quem pediu, ignore esta mensagem.</p>' });
	};

	/** Whoever just signed up receives the confirmation. A failure of the e-mail never undoes the account. */
	const greet = (request, email) => { sendLink(request, String(email).trim().toLowerCase(), 'magiclink').catch((error) => log('error', 'confirmation e-mail', [error.message])); };

	const router = express.Router();
	const json = express.json({ limit: '20mb' });
	const route = (method, path, ...steps) => {
		const work = steps.pop();
		router[method](path, ...steps, (request, response, next) => { response.set('Cache-Control', 'no-store'); Promise.resolve(work(request, response)).then((value) => { if (!response.headersSent) response.json(value ?? { ok: true }); }).catch(next); });
	};

	route('get', '/api/health', async () => { await pool.query('select 1'); return { ok: true }; });
	route('post', '/api/ev/action', json, async (request) => run('action', { uid: (await signedIn(request)).uid, body: request.body || {} }));
	route('get', '/api/ev/invite/:code', (request) => run('invite', { code: request.params.code }));
	route('post', '/api/ev/company-request', json, async (request) => {
		byAddress('company ' + addressOf(request));
		const result = await run('company_request', request.body || {});
		greet(request, request.body.email);
		return result;
	});
	route('post', '/api/ev/ocpi-sync', json, async (request) => run('ocpi_sync', { uid: (await signedIn(request)).uid, id: request.body?.id }));
	route('post', '/api/ev/network', json, async (request) => {
		const { result, mail: letter } = await run('network', { uid: (await signedIn(request)).uid, body: request.body || {} });
		if (letter) {
			await mail.send({
				to: letter.to, subject: letter.code + ' é o seu código do Flashub',
				html: '<p>Alguém pediu para conectar a sua conta da ' + escape(letter.network) + ' ao Flashub.</p><p>Se foi você, digite este código no aplicativo:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">' + letter.code + '</p><p>Ele vale por 10 minutos. Se não foi você, ignore este e-mail: nada muda na sua conta.</p>',
				// The answer cannot tell whether the CPF is a client, so the failure stays in the log.
			}).catch((error) => log('error', 'network code e-mail', [error.message]));
		}
		return result;
	});

	// ---------- The person
	route('post', '/api/ev/session', async (request) => {
		const who = await signedIn(request);
		const { user, fresh, forgetPassword } = await run('session', who);
		if (forgetPassword) await accounts.takeOver(who.uid, tokenOf(request));
		return { user, fresh };
	});
	route('post', '/api/ev/signup', json, async (request) => {
		byAddress('signup ' + addressOf(request));
		const { fields, files: list } = await readForm(request, 10_000_000);
		const id = newId();
		const result = await withFiles('users', id, list.slice(0, 1), ([avatar]) => run('signup', { id, fields, avatar }));
		greet(request, fields.email);
		return result;
	});
	route('post', '/api/ev/profile', json, async (request) => {
		const who = await signedIn(request);
		const { fields, files: list } = await readForm(request, 10_000_000);
		const { user } = await run('session', { ...who, proof: '' });
		return (await withFiles('users', user.id, list.slice(0, 1), ([avatar]) => run('profile', { uid: who.uid, fields, avatar }))).user;
	});
	route('post', '/api/ev/verify', async (request) => {
		const who = await signedIn(request);
		byEmail('verify ' + who.email);
		await sendLink(request, who.email, 'magiclink');
	});
	route('post', '/api/ev/recover', json, async (request) => {
		const email = String(request.body?.email || '').trim().toLowerCase();
		byAddress('recover ' + addressOf(request));
		if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw failure(400, 'Informe um e-mail válido.');
		byEmail('recover ' + email);
		// Whether the e-mail exists is not said to anybody, not even by the time it takes.
		sendLink(request, email, 'recovery').catch((error) => log('error', 'recovery e-mail', [error.message]));
	});

	route('delete', '/api/ev/copilot', async (request) => { await run('copilot_clear', { uid: (await signedIn(request)).uid }); });

	// ---------- The administration
	route('get', '/api/ev/connections', async (request) => run('connections', { uid: (await signedIn(request)).uid }));
	for (const [verb, method] of [['post', 'create'], ['patch', 'update'], ['delete', 'delete']]) {
		route(verb, '/api/ev/records/:table' + (method === 'create' ? '' : '/:id'), json, async (request) => {
			const { uid } = await signedIn(request);
			const { table } = request.params;
			const id = method === 'create' ? newId() : request.params.id;
			const { fields, files: list } = await readForm(request, 45_000_000);
			// Only the administration may leave a file here, so this is asked before any file is kept.
			if (list.length) { await run('connections', { uid }); if (!SHELVES[table] || table === 'users') throw failure(400, 'Este cadastro não recebe arquivos.'); }
			return (await withFiles(table, id, list, (names) => run('record', { uid, table, id, method, fields, files: names }))).record;
		});
	}

	/** Operators of the map and whether each one is connected. The keys never leave the server. */
	const STATE = { connected: 'connected', error: 'error', disabled: 'disconnected', not_configured: 'pending' };
	route('get', '/api/connections', async () => {
		const { rows: operators } = await pool.query("select id, name, slug, logo, color, website, phone, description, status from public.station_operators order by name collate \"C\", seq");
		const connections = await run('connection_list');
		const word = (value) => String(value || '').trim().toLowerCase();
		return operators.map(({ logo, ...operator }) => {
			const c = connections.find((x) => word(x.name) && word(x.name) === word(operator.name)) || connections.find((x) => word(x.provider) && [word(operator.slug), word(operator.name)].includes(word(x.provider)));
			return {
				operator: { ...operator, ...(logo && { logo: env.SUPABASE_URL + '/storage/v1/object/public/fotos/station_operators/' + operator.id + '/' + encodeURIComponent(logo) }) },
				connection: c ? {
					...Object.fromEntries(['id', 'version', 'base_url', 'last_sync', 'last_error', 'last_sync_summary', 'auth_method', 'party_id', 'country_code'].map((key) => [key, c[key] || undefined])),
					integration_type: c.integration_type === 'api' ? 'api' : 'ocpi', status: STATE[c.status] || 'disconnected', auto_sync: !!c.auto_sync, modules: Array.isArray(c.modules) ? c.modules.map(String) : [],
				} : null,
			};
		});
	});
	/** Asks the operator from here, so that the key never reaches the browser. */
	const probe = async (address, key) => {
		if (!address) return { ok: false, detail: 'Endpoint não configurado.' };
		try {
			const answer = await fetch(new URL(address), { headers: key ? { Authorization: 'Token ' + key } : {}, signal: AbortSignal.timeout(8000) });
			return { ok: answer.ok, detail: ('HTTP ' + answer.status + ' ' + answer.statusText).trim() };
		} catch (error) { return { ok: false, detail: error.message || 'Falha ao contactar o endpoint.' }; }
	};
	const TEXTS = ['name', 'provider', 'base_url', 'token', 'auth_method', 'api_key', 'client_id', 'client_secret', 'access_token', 'refresh_token', 'party_id', 'country_code'];
	route('post', '/api/connections', json, async (request) => {
		const { uid } = await signedIn(request);
		const { action, payload = {} } = request.body || {};
		const id = String(request.body?.id || payload.id || '');
		const connection = (fields) => run('connection', { uid, id, fields });
		if (action === 'configure') {
			const status = String(payload.status || 'not_configured');
			await connection({
				...Object.fromEntries(TEXTS.map((key) => [key, String(payload[key] || '')])), version: String(payload.version || '2.2.1'), integration_type: String(payload.integration_type || 'ocpi'),
				// A new connection only counts as connected after it was tested.
				status: status === 'connected' && !id ? 'not_configured' : status, auto_sync: !!payload.auto_sync, modules: Array.isArray(payload.modules) ? payload.modules : [],
			});
			return { ok: true };
		}
		if (action === 'test') {
			if (!id) { await run('connections', { uid }); return probe(payload.base_url, payload.token); }
			const saved = await connection();
			const result = await probe(saved.base_url || payload.base_url, saved.token);
			await connection({ status: result.ok ? 'connected' : 'error', last_error: result.ok ? '' : result.detail });
			return result;
		}
		if (!['disconnect', 'sync'].includes(action)) throw failure(422, 'Ação de conexão desconhecida.');
		if (!id) throw failure(422, 'Informe a conexão.');
		if (action === 'sync') return run('ocpi_sync', { uid, id });
		await connection({ status: 'disabled' });
		return { ok: true };
	});

	// ---------- What a charging network calls
	const network = express.json({ limit: '500kb', type: () => true, strict: false });
	const ocpi = (method, path, part) => route(method, '/api/ocpi' + path, network, async (request, response) => {
		const answer = await run('ocpi', { part, method: request.method, params: { ...request.params }, headers: request.headers, body: request.body });
		response.status(answer.status).set(answer.headers).json(answer.body);
	});
	ocpi('get', '/versions', 'versions');
	ocpi('get', '/:version', 'detail');
	for (const method of ['get', 'post', 'put', 'delete']) ocpi(method, '/:version/credentials', 'credentials');
	ocpi('post', '/:version/cdrs', 'cdrs');
	ocpi('get', '/:version/cdrs/:id', 'cdr');
	for (const method of ['get', 'put', 'patch']) ocpi(method, '/:version/sessions/:country/:party/:id', 'session');

	router.use('/api/ev', (request, response) => { response.status(404).json({ status: 404, message: "The requested resource wasn't found." }); });
	router.use((error, request, response, next) => {
		if (response.headersSent) return next(error);
		const status = error.status || error.statusCode || 500;
		if (status >= 500) log('error', request.method + ' ' + request.path, [error.message, error.cause?.message || '']);
		response.status(status).json({ status, message: status >= 500 && !error.status ? 'Something went wrong while processing your request.' : error.message, data: error.data || {} });
	});

	// Networks that connected before the change of address still arrive by the old one.
	const app = express.Router();
	app.use('/hcgi/platform', router);
	app.use(router);

	const clocks = [];
	/** What happens by the clock: looking for recharges in the networks. */
	const start = (minute = 60_000) => {
		const every = (door, time) => {
			let busy = false;
			clocks.push(setInterval(async () => { if (busy) return; busy = true; try { await engine.run(door); } finally { busy = false; } }, time).unref());
		};
		every('every_minute', minute);
		every('every_six_hours', 360 * minute);
	};
	if (jobs) start();
	return { router: app, run, start, accounts, files, pool, async close() { clocks.forEach(clearInterval); await engine.close(); await pool.end(); } };
}
