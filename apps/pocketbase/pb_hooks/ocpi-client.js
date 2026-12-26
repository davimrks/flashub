/** Talks to a charging network in OCPI 2.2.1, or 2.1.1 when that is all it has. Never inside a database transaction. */
const VERSIONS = ['2.2.1', '2.1.1'];
const PAGES = 60;
const text = (v) => (v === null || v === undefined ? '' : String(v));
const origin = (url) => (/^https?:\/\/[^/?#]+/i.exec(url) || [''])[0].toLowerCase();

/** Why an address cannot be used, or nothing. The simulated network of the demonstration runs on this computer. */
function refuse(url) {
	const parts = /^(https?):\/\/([^/?#:@]+)(:\d+)?([/?#]|$)/i.exec(url);
	if (!parts) return 'Informe o endereço completo, começando com https://';
	const host = parts[2].toLowerCase();
	if (host === '127.0.0.1' && $os.getenv('FLASHUB_OCPI_LOCAL') === '1') return '';
	if (parts[1].toLowerCase() !== 'https') return 'Use um endereço que comece com https://';
	if (!host.includes('.') || /^[\d.]+$/.test(host) || /(^|\.)(localhost|local|internal|localdomain)$/.test(host)) return 'Este endereço não é público. Use o endereço que a rede publicou.';
	return '';
}
const newId = () => $security.randomString(32);
/** 2.2.1 sends the key in Base64. The older version sends it as it is. */
const header = (key, version) => 'Token ' + (version === '2.1.1' ? key : Buffer.from(key, 'utf8').toString('base64'));

/** One request. Errors come out in words, and never carry the key. */
function call(url, key, { version = '2.2.1', method = 'GET', body } = {}) {
	const problem = refuse(url);
	if (problem) throw new Error(problem);
	let res;
	try {
		res = $http.send({
			url, method, timeout: 20, ...(body && { body: JSON.stringify(body) }),
			headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), Authorization: header(key, version), 'X-Request-ID': newId(), 'X-Correlation-ID': newId() },
		});
	} catch {
		throw new Error('A rede não respondeu.');
	}
	if (res.statusCode === 401 || res.statusCode === 403) throw new Error('A rede não aceitou a chave.');
	if (res.statusCode < 200 || res.statusCode > 299) throw new Error('A rede respondeu com erro ' + res.statusCode + '.');
	let answer;
	try { answer = res.json; } catch { answer = null; }
	const status = Number(answer && answer.status_code);
	if (!(status >= 1000 && status < 2000)) throw new Error('A rede respondeu fora do padrão' + (status ? ' (código ' + status + ').' : '.'));
	const next = /<([^>]+)>;\s*rel="?next"?/i.exec(text(res.headers.Link || res.headers.link));
	return { data: answer.data, at: Date.parse(text(answer.timestamp)), next: next ? next[1] : '' };
}

const patchRow = (app, id, fields) => app.runInTransaction((tx) => {
	const row = tx.findRecordById('network_links', id);
	Object.keys(fields).forEach((k) => row.set(k, fields[k]));
	tx.save(row);
});
const endpoint = (link, name) => {
	const all = JSON.parse(link.getString('endpoints') || '[]') || [];
	return (all.find((e) => e.name === name) || { url: '' }).url;
};
/** Where the networks find Flashub. */
const address = (app) => ($os.getenv('FLASHUB_OCPI_URL') || app.settings().meta.appURL + '/hcgi/platform').replace(/\/+$/, '') + '/api/ocpi';
const credentials = (app, token, version) => {
	const who = { party_id: 'FLH', country_code: 'BR', business_details: { name: 'Flashub' } };
	return { token, url: address(app) + '/versions', ...(version === '2.1.1' ? who : { roles: [{ role: 'EMSP', ...who }] }) };
};

/** Finds the version, exchanges the temporary key for the final ones and confirms who the network is. */
function handshake(app, id) {
	const { seal, unseal, mark } = require(__hooks + '/network.js');
	const link = app.findRecordById('network_links', id);
	if (link.getString('stage') !== 'keys') return { ok: true };
	const first = unseal(link.getString('key_out'));
	const steps = [];
	try {
		// Before the version is known there is no way to tell how the key is written, so both ways are tried.
		let list;
		let style = '2.2.1';
		try { list = call(link.getString('url'), first).data; } catch (error) {
			if (!/chave/.test(error.message)) throw error;
			style = '2.1.1';
			list = call(link.getString('url'), first, { version: style }).data;
		}
		const pick = VERSIONS.map((v) => (Array.isArray(list) ? list : []).find((x) => x && x.version === v)).find(Boolean);
		if (!pick) throw new Error('A rede não oferece a versão 2.2.1 nem a 2.1.1.');
		const version = pick.version;
		steps.push('Versão ' + version);
		const detail = call(text(pick.url), first, { version: style }).data || {};
		const endpoints = (detail.endpoints || []).filter((e) => version === '2.1.1' || e.identifier === 'credentials' || e.role === 'SENDER').map((e) => ({ name: text(e.identifier), url: text(e.url) }));
		const find = (name) => (endpoints.find((e) => e.name === name) || { url: '' }).url;
		if (!find('cdrs')) throw new Error('A rede não oferece o registro final das recargas.');
		if (!find('credentials')) throw new Error('A rede não oferece a troca de chaves.');
		const strange = endpoints.map((e) => refuse(e.url)).find(Boolean);
		if (strange) throw new Error('A rede informou um endereço que não pode ser usado.');
		steps.push('Partes: ' + endpoints.map((e) => e.name).filter((n) => ['cdrs', 'sessions'].includes(n)).join(', '));
		const own = $security.randomString(48);
		// The network calls back while it answers, so the new key has to work already.
		patchRow(app, id, { key_in: mark(own), version });
		const answer = call(find('credentials'), first, { version: style, method: 'POST', body: credentials(app, own, version) }).data || {};
		const role = version === '2.1.1' ? answer : (answer.roles || []).find((r) => r.role === 'CPO') || {};
		const country = text(role.country_code).toUpperCase(), party = text(role.party_id).toUpperCase();
		if (!text(answer.token) || !/^[A-Z]{2}$/.test(country) || !/^[A-Z0-9]{3}$/.test(party)) throw new Error('A rede não disse quem ela é.');
		if (app.findRecordsByFilter('network_links', 'id != {:i} && country = {:c} && party = {:p}', '', 1, 0, { i: id, c: country, p: party }).length) throw new Error('A rede ' + country + '-' + party + ' já está ligada a outra empresa.');
		patchRow(app, id, { key_out: seal(text(answer.token)), stage: 'test', country, party, endpoints, problem: '', cursor: link.getString('cursor') || new Date().toISOString(), signal: new Date().toISOString() });
		steps.push('Chaves trocadas com ' + country + '-' + party);
		return { ok: true, steps };
	} catch (error) {
		const problem = text(error.message || error).slice(0, 300);
		patchRow(app, id, { problem });
		return { ok: false, steps, message: problem };
	}
}

/** Hands one record to the same rules, each in its own transaction, so a bad one never stops the others. */
function take(app, link, kind, raw) {
	let result;
	app.runInTransaction((tx) => {
		const machine = { id: '', getString: (k) => (k === 'role' ? 'admin' : ''), getBool: () => true };
		result = require(__hooks + '/ev-lib.js').execute(tx, machine, 'network_take', { company: link.getString('company') }, { link: tx.findRecordById('network_links', link.id), kind, raw });
	});
	return result;
}

/** Walks every page of a module since a moment. */
function walk(link, name, since, each) {
	const { unseal } = require(__hooks + '/network.js');
	const start = endpoint(link, name);
	const key = unseal(link.getString('key_out'));
	const version = link.getString('version');
	let url = start + (start.includes('?') ? '&' : '?') + 'date_from=' + encodeURIComponent(since) + '&limit=100';
	let at = 0;
	for (let page = 0; url; page++) {
		if (page >= PAGES) throw new Error('A rede enviou páginas demais.');
		const answer = call(url, key, { version });
		if (!Array.isArray(answer.data)) throw new Error('A rede respondeu fora do padrão.');
		if (!page) at = answer.at;
		answer.data.forEach(each);
		if (answer.next && origin(answer.next) !== origin(start)) throw new Error('A rede apontou para outro endereço.');
		url = answer.next;
	}
	return at;
}

/** Looks for what is new. A network that sends by itself is only asked once an hour, for what may have been lost. */
function pull(app, id) {
	const now = Date.now();
	let link = app.findRecordById('network_links', id);
	if (!['live', 'test'].includes(link.getString('stage'))) return { ok: false, message: 'A ligação está parada.' };
	const testing = link.getString('stage') === 'test';
	// The next turn is booked first, so two searches never overlap.
	patchRow(app, id, { next: new Date(now + (link.getBool('pushes') ? 60 : 5) * 60000).toISOString() });
	const found = { total: 0, fresh: 0 };
	try {
		const since = testing ? new Date(now - 30 * 86400000).toISOString() : new Date(Math.max(0, Date.parse(link.getString('cursor')) - 600000)).toISOString();
		if (!testing && endpoint(link, 'sessions')) walk(link, 'sessions', since, (raw) => { try { take(app, link, 'session', raw); } catch (e) { app.logger().warn('network session', 'link', id, 'error', text(e)); } });
		const at = walk(link, 'cdrs', since, (raw) => {
			// One is enough to test, and the others may belong to real people.
			if (testing && found.total) return;
			found.total++;
			const result = take(app, link, 'cdr', raw);
			if (result.ok && !result.repeated) found.fresh++;
		});
		const heard = new Date().toISOString();
		patchRow(app, id, { signal: heard, failing: '', failures: 0, problem: '', ...(!testing && { cursor: new Date(Math.min(at || now, now)).toISOString() }) });
		return { ok: true, ...found };
	} catch (error) {
		const message = text(error.message || error).slice(0, 300);
		link = app.findRecordById('network_links', id);
		const failures = link.getInt('failures') + 1;
		patchRow(app, id, { problem: message, failures, failing: link.getString('failing') || new Date().toISOString(), next: new Date(Date.now() + Math.min(60, Math.pow(2, failures - 1)) * 60000).toISOString() });
		return { ok: false, message };
	}
}

function due(app) {
	if (!require(__hooks + '/network.js').installed(app)) return;
	app.findRecordsByFilter('network_links', 'stage = "live" && next <= {:n} && company.status = "active"', 'next', 50, 0, { n: new Date().toISOString() }).forEach((link) => {
		try { pull(app, link.id); } catch (error) { app.logger().error('network pull', 'link', link.id, 'error', text(error)); }
	});
}

module.exports = { VERSIONS, refuse, handshake, pull, due, take, credentials, address };
