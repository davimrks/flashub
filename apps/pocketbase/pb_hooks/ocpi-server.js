/** Answers the calls of a charging network in the format of the standard. */
function answer(e, part) {
	const network = require(__hooks + '/network.js');
	const client = require(__hooks + '/ocpi-client.js');
	const request = e.request;
	const get = (name) => String(request.header.get(name) || '').slice(0, 100);
	const reply = (data, { http = 200, code = 1000, message = 'OK' } = {}) => {
		const headers = e.response.header();
		if (get('X-Request-ID')) headers.set('X-Request-ID', get('X-Request-ID'));
		if (get('X-Correlation-ID')) headers.set('X-Correlation-ID', get('X-Correlation-ID'));
		return e.json(http, { ...(data !== undefined && { data }), status_code: code, status_message: message, timestamp: new Date().toISOString() });
	};
	const refuse = (http, code, message) => reply(undefined, { http, code, message });

	if (!network.installed($app)) return refuse(404, 3000, 'Not available');
	const written = String(request.header.get('Authorization') || '').replace(/^Token\s+/i, '').trim();
	if (!written || written.length > 1000) return refuse(401, 2000, 'Missing token');
	// Many networks still send the key as it is, so both forms are accepted.
	const forms = [written];
	try { forms.push(Buffer.from(written, 'base64').toString('utf8')); } catch { /* Not Base64. */ }
	const link = forms.map((key) => $app.findRecordsByFilter('network_links', 'key_in != "" && key_in = {:k}', '', 1, 0, { k: network.mark(key) })[0]).find(Boolean);
	if (!link) return refuse(401, 2000, 'Unknown token');
	if (link.getString('stage') === 'off' || $app.findRecordById('companies', link.getString('company')).getString('status') !== 'active') return refuse(403, 2000, 'Connection stopped');

	const base = client.address($app);
	if (part === 'versions') return reply(client.VERSIONS.map((version) => ({ version, url: base + '/' + version })));
	const version = request.pathValue('version');
	if (!client.VERSIONS.includes(version)) return refuse(404, 3002, 'Unsupported version');
	if (part === 'detail') {
		return reply({ version, endpoints: ['credentials', 'sessions', 'cdrs'].map((identifier) => ({ identifier, ...(version === '2.2.1' && { role: 'RECEIVER' }), url: base + '/' + version + '/' + identifier })) });
	}
	const save = (fields) => $app.runInTransaction((tx) => {
		const row = tx.findRecordById('network_links', link.id);
		Object.keys(fields).forEach((k) => row.set(k, fields[k]));
		tx.save(row);
	});
	const now = () => new Date().toISOString();
	const body = () => {
		const read = e.requestInfo().body;
		return read && typeof read === 'object' ? JSON.parse(JSON.stringify(read)) : {};
	};

	if (part === 'credentials') {
		if (request.method === 'GET') return reply(client.credentials($app, written === forms[1] ? written : forms.find((k) => network.mark(k) === link.getString('key_in')), version));
		if (request.method === 'DELETE') {
			save({ stage: 'off', key_in: '', problem: 'A rede encerrou a ligação.' });
			return reply(undefined);
		}
		if (request.method === 'POST') return refuse(405, 2000, 'Already registered');
		const sent = body();
		if (!sent.token || String(sent.token).length > 500) return refuse(400, 2001, 'Missing token');
		const role = version === '2.1.1' ? sent : (Array.isArray(sent.roles) ? sent.roles : []).find((r) => r.role === 'CPO') || {};
		if (String(role.country_code).toUpperCase() !== link.getString('country') || String(role.party_id).toUpperCase() !== link.getString('party')) return refuse(400, 2001, 'Different party');
		const key = $security.randomString(48);
		save({ key_out: network.seal(String(sent.token)), key_in: network.mark(key), signal: now() });
		return reply(client.credentials($app, key, version));
	}
	if (part === 'cdr') {
		const row = $app.findRecordsByFilter('network_cdrs', 'id = {:i} && company = {:c}', '', 1, 0, { i: request.pathValue('id'), c: link.getString('company') })[0];
		return row ? reply(JSON.parse(row.getString('original'))) : refuse(404, 2003, 'Unknown CDR');
	}

	let raw;
	if (part === 'session') {
		const [country, party, id] = ['country', 'party', 'id'].map((k) => request.pathValue(k));
		if (country.toUpperCase() !== link.getString('country') || party.toUpperCase() !== link.getString('party')) return refuse(403, 2001, 'Different party');
		const known = $app.findRecordsByFilter('network_live', 'company = {:c} && ident = {:i}', '', 1, 0, { c: link.getString('company'), i: id })[0];
		if (request.method === 'GET') return known ? reply({ id, country_code: country, party_id: party, start_date_time: known.getString('started'), kwh: known.getFloat('kwh'), last_updated: known.getString('seen') }) : refuse(404, 2003, 'Unknown session');
		if (request.method === 'PATCH' && !known) return refuse(404, 2003, 'Unknown session');
		raw = { ...(known && { kwh: known.getFloat('kwh'), status: known.getString('state') === 'charging' ? 'ACTIVE' : 'COMPLETED' }), ...body(), id, country_code: country, party_id: party };
	} else raw = body();
	let result;
	try {
		result = client.take($app, link, part === 'session' ? 'session' : 'cdr', raw);
	} catch (error) {
		// Not saved: the network is told to send it again.
		$app.logger().error('network receive', 'link', link.id, 'part', part, 'error', String(error));
		return refuse(500, 3000, 'Try again');
	}
	if (result.refused) return refuse(400, 2001, 'Invalid or missing parameters');
	// It sends by itself, so the search becomes a safety net of once an hour.
	const last = Date.parse(link.getString('signal')) || 0;
	if (!link.getBool('pushes') || link.getString('failing') || Date.now() - last > 60000) save({ pushes: true, signal: now(), failing: '', failures: 0, problem: '' });
	if (part === 'cdrs') e.response.header().set('Location', base + '/' + version + '/cdrs/' + result.id);
	return reply(undefined, { http: part === 'cdrs' && !result.repeated ? 201 : 200 });
}

module.exports = { answer };
