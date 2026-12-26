/**
 * A pretend charging network that speaks OCPI 2.2.1 (or 2.1.1), for tests and for the demonstration only.
 * It sends by itself or waits to be asked, and it can fail on purpose. It also catches the e-mails of the demonstration.
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const key = () => randomBytes(20).toString('hex');
const now = () => new Date().toISOString();

export function createNetwork({ port, host = '127.0.0.1', country = 'BR', party = 'VIO', name = 'Rede simulada', places = ['Posto 1'], version = '2.2.1', file, page }) {
	const base = 'http://' + host + ':' + port;
	const state = { invite: key(), token: '', hub: null, sessions: {}, cdrs: [], mails: [], ...(file && existsSync(file) && JSON.parse(readFileSync(file, 'utf8'))) };
	/** Switches of the tests: `down` stops answering, `silent` finishes without sending, `pageSize` cuts the lists. */
	const control = { down: false, silent: false, pageSize: 100, lose: 0, party, calls: [] };
	const keep = () => { if (file) writeFileSync(file, JSON.stringify(state)); };
	const older = version === '2.1.1';
	const encode = (token) => 'Token ' + (older ? token : Buffer.from(token).toString('base64'));
	const who = () => ({ party_id: control.party, country_code: country, business_details: { name } });

	/** Calls Flashub the way a network would. */
	async function send(method, path, body, extra = {}) {
		const response = await fetch((state.hub?.url || '') + path, { method, headers: { authorization: extra.authorization || encode(state.hub.token), 'content-type': 'application/json', 'x-request-id': randomUUID(), 'x-correlation-id': randomUUID() }, ...(body && { body: JSON.stringify(body) }) });
		return { http: response.status, headers: response.headers, body: await response.json().catch(() => ({})) };
	}
	const token = (client) => (older ? { auth_id: client.uid } : { cdr_token: { country_code: country, party_id: control.party, uid: client.uid, type: 'APP_USER', contract_id: client.contract || client.uid } });
	const location = (i) => ({ id: 'LOC' + (i + 1), name: places[i], address: 'Endereço fictício, ' + (i + 1), city: 'São Paulo', country: 'BRA', coordinates: { latitude: '-23.561', longitude: '-46.656' }, evse_uid: 'E' + (i + 1), evse_id: 'BR*' + party + '*E' + (i + 1), connector_id: '1', connector_standard: 'IEC_62196_T2_COMBO', connector_format: 'CABLE', connector_power_type: 'DC' });
	const own = () => (older ? {} : { country_code: country, party_id: control.party });

	function sessionOf(s) {
		return { ...own(), id: s.id, ...(older ? { start_datetime: s.start, location: location(s.place) } : { start_date_time: s.start, location_id: 'LOC' + (s.place + 1), evse_uid: 'E' + (s.place + 1), connector_id: '1' }), kwh: s.kwh, ...token(s.client), auth_method: 'AUTH_REQUEST', currency: 'BRL', status: s.status, last_updated: s.updated };
	}
	/** A final record. Anything in `change` replaces what would be right, to test what is wrong. */
	function record({ client, place = 0, kwh = 20, minutes = 40, end = Date.now(), session = '', id = randomUUID(), change = {} }) {
		return {
			...own(), id, start_date_time: new Date(end - minutes * 60000).toISOString(), [older ? 'stop_date_time' : 'end_date_time']: new Date(end).toISOString(), ...(session && { session_id: session }),
			...token(client), auth_method: 'AUTH_REQUEST', [older ? 'location' : 'cdr_location']: location(place), currency: 'BRL',
			charging_periods: [{ start_date_time: new Date(end - minutes * 60000).toISOString(), dimensions: [{ type: 'ENERGY', volume: kwh }] }],
			total_cost: older ? Math.round(kwh * 190) / 100 : { excl_vat: Math.round(kwh * 190) / 100, incl_vat: Math.round(kwh * 210) / 100 }, total_energy: kwh, total_time: minutes / 60, last_updated: now(), ...change,
		};
	}
	async function publish(cdr, { push = !control.silent } = {}) {
		state.cdrs.push(cdr);
		keep();
		return push ? send('POST', '/cdrs', cdr) : null;
	}
	const pushSession = (s, method = 'PUT') => (control.silent ? null : send(method, '/sessions/' + country + '/' + control.party + '/' + s.id, method === 'PUT' ? sessionOf(s) : { kwh: s.kwh, status: s.status, last_updated: s.updated }));

	const charge = {
		async start({ client, place = 0 }) {
			const s = { id: randomUUID(), client, place, start: now(), updated: now(), kwh: 0, status: 'ACTIVE' };
			state.sessions[s.id] = s;
			keep();
			return { id: s.id, sent: await pushSession(s) };
		},
		async grow(id, kwh) {
			const s = state.sessions[id];
			Object.assign(s, { kwh: Math.round((s.kwh + kwh) * 100) / 100, updated: now() });
			return pushSession(s, 'PATCH');
		},
		/** `speed` pretends the recharge took longer than the few seconds of a demonstration. */
		async finish(id, { minutes = 40, ...more } = {}) {
			const s = state.sessions[id];
			Object.assign(s, { status: 'COMPLETED', updated: now() });
			await pushSession(s, 'PATCH');
			const cdr = record({ client: s.client, place: s.place, kwh: s.kwh, session: s.id, minutes, ...more });
			delete state.sessions[id];
			return { cdr, sent: await publish(cdr) };
		},
	};
	/** Takes a recharge back, with the credit record of the standard. */
	const credit = (cdr, options) => publish({ ...cdr, id: randomUUID(), credit: true, credit_reference_id: cdr.id, total_cost: { excl_vat: -cdr.total_cost.excl_vat }, last_updated: now() }, options);

	const server = createServer(async (req, res) => {
		const url = new URL(req.url, base);
		const chunks = [];
		for await (const chunk of req) chunks.push(chunk);
		let body = {};
		try { body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); } catch { /* Answered below as empty. */ }
		const reply = (data, { status = 200, code = 1000, headers = {} } = {}) => {
			res.writeHead(status, { 'content-type': 'application/json', 'x-request-id': req.headers['x-request-id'] || '', ...headers });
			res.end(JSON.stringify({ data, status_code: code, timestamp: now() }));
		};
		try {
			if (url.pathname === '/api/v2/email') {
				state.mails.unshift({ to: body.to, subject: body.subject, html: body.content?.html || '', at: now() });
				state.mails.length = Math.min(state.mails.length, 30);
				keep();
				return reply({});
			}
			if (!url.pathname.startsWith('/ocpi')) return page ? await page({ req, res, url, body, api }) : reply(null, { status: 404, code: 2003 });
			control.calls.push({ method: req.method, path: url.pathname + url.search, headers: req.headers });
			if (control.down) return res.writeHead(503).end();
			const sent = String(req.headers.authorization || '');
			const first = sent === encode(state.invite), final = state.token && sent === encode(state.token);
			if (!first && !final) return reply(null, { status: 401, code: 2000 });
			if (url.pathname === '/ocpi/versions') return reply([{ version: '2.0', url: base + '/ocpi/2.0' }, { version, url: base + '/ocpi/' + version }]);
			if (url.pathname === '/ocpi/' + version) return reply({ version, endpoints: ['credentials', 'sessions', 'cdrs'].map((identifier) => ({ identifier, ...(!older && { role: 'SENDER' }), url: base + '/ocpi/' + version + '/' + identifier })) });
			if (url.pathname.endsWith('/credentials') && req.method === 'POST') {
				// It calls back while Flashub still waits for the answer, as the standard says.
				const read = async (at) => (await (await fetch(at, { headers: { authorization: encode(body.token) } })).json()).data;
				const pick = (await read(body.url)).find((v) => v.version === version);
				const { endpoints } = await read(pick.url);
				state.hub = { token: body.token, url: pick.url, endpoints };
				state.token = key();
				state.invite = key();
				keep();
				return reply({ token: state.token, url: base + '/ocpi/versions', ...(older ? who() : { roles: [{ role: 'CPO', ...who() }] }) });
			}
			const list = url.pathname.endsWith('/sessions') ? Object.values(state.sessions).map(sessionOf) : url.pathname.endsWith('/cdrs') ? state.cdrs : null;
			if (!list) return reply(null, { status: 404, code: 2003 });
			const from = Date.parse(url.searchParams.get('date_from') || 0), offset = Number(url.searchParams.get('offset') || 0);
			const size = Math.min(control.pageSize, Number(url.searchParams.get('limit') || 100));
			const rows = list.filter((r) => Date.parse(r.last_updated) >= from);
			if (offset && control.lose-- > 0) return res.writeHead(500).end();
			const next = new URL(url);
			next.searchParams.set('offset', offset + size);
			return reply(rows.slice(offset, offset + size), { headers: { 'x-total-count': rows.length, 'x-limit': size, ...(offset + size < rows.length && { link: '<' + next + '>; rel="next"' }) } });
		} catch (error) {
			console.error('REDE SIMULADA · ' + error.message);
			if (!res.headersSent) reply(null, { status: 500, code: 3000 });
		}
	});
	const api = {
		base, versions: base + '/ocpi/versions', state, control, places, charge, credit, record, publish, send, sessionOf, keep,
		listen: () => new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, host, resolve); }),
		close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
	};
	return api;
}
