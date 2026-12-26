/** Recharges that arrive by themselves: a real server, a disposable database and a pretend network that speaks OCPI. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { createNetwork } from '../../../tools/qa/ocpi-network.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'fm-network-test-'));
for (const source of ['pb_migrations', 'pb_migrations_pending']) cpSync(join(root, source), join(dir, 'pb_migrations'), { recursive: true });
const freePort = () => new Promise((resolve) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
const [apiPort, netPort, oldPort, soloPort] = [await freePort(), await freePort(), await freePort(), await freePort()];
const api = 'http://127.0.0.1:' + apiPort;
const password = randomBytes(12).toString('hex');
const env = {
	...Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(k))),
	PB_SUPERUSER_EMAIL: 'root@example.invalid', PB_SUPERUSER_PASSWORD: password, FLASHUB_LOG_TARGET: 'database', FLASHUB_OCPI_LOCAL: '1', FLASHUB_OCPI_URL: api,
	FLASHUB_KEYS_SECRET: randomBytes(16).toString('hex'), BUILDER_MAILER_API_URL: 'http://127.0.0.1:' + netPort, BUILDER_MAILER_API_KEY: 'test', BUILDER_MAILER_SENDER_ADDRESS: 'test@example.invalid',
};
const binary = process.env.POCKETBASE_BIN || join(root, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
const server = spawn(binary, ['serve', '--http=127.0.0.1:' + apiPort, '--dir=' + join(dir, 'data'), '--migrationsDir=' + join(dir, 'pb_migrations'), '--hooksDir=' + join(root, 'pb_hooks'), '--hooksWatch=false', '--automigrate=false'], { cwd: dir, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
let output = '';
for (const stream of [server.stdout, server.stderr]) stream.on('data', (c) => { output += c; });

const net = createNetwork({ port: netPort, party: 'ALF', name: 'Alfa', places: ['Praça', 'Doca'] });
const old = createNetwork({ port: oldPort, party: 'OLD', name: 'Antiga', places: ['Velho'], version: '2.1.1' });
const solo = createNetwork({ port: soloPort, party: 'ZZZ', name: 'Sozinha', places: ['Longe'] });
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const equal = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

const raw = async (path, { token, body, method = body ? 'POST' : 'GET' } = {}) => {
	const form = body instanceof FormData;
	const r = await fetch(api + path, { method, headers: { ...(!form && { 'content-type': 'application/json' }), ...(token && { authorization: token }) }, ...(body && { body: form ? body : JSON.stringify(body) }) });
	return { status: r.status, body: await r.json().catch(() => ({})) };
};
const request = async (path, options) => {
	const r = await raw(path, options);
	if (r.status >= 400) throw new Error(path + ' ' + (options?.body?.action || '') + ' ' + r.status + ' ' + JSON.stringify(r.body));
	return r.body;
};
const act = (token, action, body = {}) => request('/api/ev/action', { token, body: { action, ...body } });
const net$ = (token, action, body = {}) => request('/api/ev/network', { token, body: { action, ...body } });
const refused = async (promise, words, message) => {
	const error = await promise.then(() => null, (e) => e);
	ok(error, 'should be refused: ' + message);
	assert.match(error.message, words, message);
	assert.doesNotMatch(error.message, /TypeError|ReferenceError| 500 /, message);
};

try {
	await Promise.all([net.listen(), old.listen(), solo.listen()]);
	for (let i = 0; i < 100 && !(await fetch(api + '/api/health').then((r) => r.ok, () => false)); i++) await delay(100);
	const signIn = async (identity, collection = 'users', pass = password) => (await request('/api/collections/' + collection + '/auth-with-password', { body: { identity, password: pass } })).token;
	const top = await signIn('root@example.invalid', '_superusers');
	const save = (c, body) => request('/api/collections/' + c + '/records', { token: top, body });
	const patch = (c, id, body) => request('/api/collections/' + c + '/records/' + id, { token: top, body, method: 'PATCH' });
	const list = async (c, filter = 'id != ""') => (await request('/api/collections/' + c + '/records?perPage=500&filter=' + encodeURIComponent(filter), { token: top })).items;
	const one = async (c, filter) => (await list(c, filter))[0];
	const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
	const person = async (key, role = 'driver', extra = {}) => {
		const form = new FormData();
		if (role === 'driver') form.append('avatar', new Blob([picture], { type: 'image/png' }), 'a.png');
		for (const [k, v] of Object.entries({ name: key + ' Teste', email: key + '@example.test', role, verified: true, password, passwordConfirm: password, ...extra })) form.append(k, String(v));
		const user = await save('users', form);
		return { ...user, token: await signIn(key + '@example.test') };
	};

	const network = async (name, color) => {
		const brand = await save('station_operators', { name, status: 'active', color });
		const company = await save('companies', { name, status: 'active', station_operator: brand.id });
		await save('programs', { company: company.id, scope: 'operator', name: name + ' Pontos', status: 'active', points_per_kwh: 2, referral_points: 50 });
		return { brand, company };
	};
	const alfa = await network('Alfa', '#123456');
	const beta = await network('Antiga', '#654321');
	const far = await network('Sozinha', '#445566');
	const admin = await person('gestao', 'admin');
	const operator = await person('alfa', 'operator', { company: alfa.company.id });
	const rival = await person('beta', 'operator', { company: beta.company.id });
	const [ana, bia, caio, dora, eva] = await Promise.all(['ana', 'bia', 'caio', 'dora', 'eva'].map((k) => person(k)));
	const drive = (who) => act(who.token, 'vehicle_save', { brand: 'BYD', model: 'Dolphin', body: 'hatch', color: '#123456' });
	await Promise.all([ana, bia, caio, dora, eva].map(drive));
	const at = alfa.company.id;
	const mine = async (who, brand = alfa.brand.id) => { const all = await act(who.token, 'network_mine'); return { ...all, card: all.networks.find((n) => n.id === brand) }; };
	const cdrOf = (id) => one('network_cdrs', 'ident ~ "*' + id + '"');
	const link = () => one('network_links', 'company = "' + at + '"');

	// ---------- Before anything is connected
	equal((await mine(ana)).card.state, 'waiting', 'a network without a tested connection is never shown as connected');
	await act(ana.token, 'network_wish', { operator: alfa.brand.id });
	await act(ana.token, 'network_wish', { operator: alfa.brand.id });
	await act(bia.token, 'network_wish', { operator: alfa.brand.id });
	equal((await act(admin.token, 'network_overview')).wishes[0].total, 2, 'each person counts once');
	ok((await mine(ana)).card.wished, 'remembers the wish');
	await refused(act(ana.token, 'network_connect', { company: at }), /ainda não está ligada/, 'connecting to a network that is not live');

	// ---------- Connecting the network
	await refused(act(ana.token, 'network_panel', { company: at }), /operador|autorizad/i, 'driver opening the panel');
	await refused(act(operator.token, 'network_save', { url: net.versions, key: 'x', agreement: false }), /acordo/, 'no agreement');
	for (const url of ['http://example.com/ocpi', 'https://localhost/ocpi', 'https://10.0.0.1/ocpi', 'https://servico.internal/x', 'https://a@example.com/x', 'ftp://example.com']) await refused(act(operator.token, 'network_save', { url, key: 'x', agreement: true }), /https:\/\/|não é público/, 'address ' + url);
	await act(operator.token, 'network_save', { url: net.versions, key: 'chave-errada', agreement: true });
	equal((await net$(operator.token, 'handshake')).ok, false, 'wrong key');
	ok(/chave/.test((await act(operator.token, 'network_panel')).link.problem), 'the panel says it was the key');
	const invite = net.state.invite;
	await act(operator.token, 'network_save', { url: net.versions, key: invite, agreement: true });
	await refused(net$(ana.token, 'handshake'), /operador|autorizad/i, 'driver starting the handshake');
	const shaken = await net$(operator.token, 'handshake');
	ok(shaken.ok && shaken.steps.length === 3, 'handshake ' + JSON.stringify(shaken));
	let panel = await act(operator.token, 'network_panel');
	equal([panel.link.stage, panel.link.code, panel.link.version], ['test', 'BR-ALF', '2.2.1'], 'who the network is comes from the network');
	const saved = await link();
	ok(saved.key_out && !saved.key_out.includes(net.state.token) && saved.key_in !== net.state.hub.token, 'keys are not stored as they are');
	equal((await net.send('GET', '/credentials', null, { authorization: 'Token ' + Buffer.from(invite).toString('base64') })).http, 401, 'the temporary key is gone');
	await refused(act(operator.token, 'network_start_live'), /teste/, 'going live without a test');

	// ---------- The test recharge
	const lia = { uid: 'ALF-LIA', contract: 'C-LIA' };
	const badTest = net.record({ client: lia, kwh: 20, change: { currency: 'EUR' } });
	await net.publish(badTest);
	panel = await act(operator.token, 'network_panel');
	equal(panel.test.checks.filter((c) => !c.ok).map((c) => c.label), ['Moeda'], 'the failing check is named');
	await refused(act(operator.token, 'network_start_live'), /teste/, 'the test did not pass');
	const testing = await net.publish(net.record({ client: lia, kwh: 12 }));
	equal([testing.http, testing.body.status_code], [201, 1000], 'answer in the format of the standard');
	ok(testing.headers.get('x-request-id') && testing.headers.get('x-correlation-id'), 'request identifiers come back');
	equal((await list('sessions')).length, 0, 'a test never becomes a recharge');
	await act(operator.token, 'network_start_live');
	await refused(act(operator.token, 'network_save', { url: net.versions, key: 'outra', agreement: true }), /Pare/, 'changing a live connection');

	// ---------- The network says who its clients are
	const clients = [
		{ name: 'Ana', email: 'ANA@example.test', doc: '529.982.247-25', code: 'C-ANA' },
		{ name: 'Bia', email: 'bia.antiga@example.test', doc: '111.444.777-35', phone: '11 90000-0000', code: 'C-BIA' },
		{ name: 'Sem código', email: 'x@example.test' },
		{ name: 'CPF ruim', email: 'y@example.test', doc: '123.456.789-00', code: 'C-Y' },
		{ name: 'Repetido', email: 'ana@example.test', code: 'C-Z' },
		{ name: 'Sem contato', code: 'C-W' },
	];
	await refused(act(ana.token, 'network_clients_save', { company: at, rows: clients }), /operador|autorizad/i, 'driver sending clients');
	const report = await act(operator.token, 'network_clients_save', { rows: clients });
	equal([report.created, report.updated, report.problems.map((p) => p.line)], [2, 0, [4, 5, 6, 7]], 'good lines enter and the others are explained');
	equal((await act(operator.token, 'network_clients_save', { rows: clients.slice(0, 2) })).updated, 2, 'sending the list again repeats nobody');
	ok((await list('network_clients')).every((c) => !/529|111/.test(c.doc.slice(0, 3)) && c.doc.length === 64), 'the CPF is never kept as typed');
	equal((await act(operator.token, 'network_panel')).clients, { total: 2, connected: 0, coded: 2, missing: [] }, 'counts of the panel');

	// ---------- One tap, with the confirmed e-mail
	equal((await mine(ana)).card.state, 'found', 'the account is found by itself');
	equal((await mine(bia)).card.state, 'ready', 'a different e-mail is not found');
	const early = net.record({ client: { uid: 'U-ANA', contract: 'C-ANA' }, kwh: 18, end: Date.now() - 60000 });
	await net.publish(early);
	equal([(await cdrOf(early.id)).status, (await cdrOf(early.id)).reason], ['unmatched', 'O cliente ainda não conectou a conta.'], 'no points without permission');
	const hidden = await person('semconfirmar', 'driver', { verified: false });
	await refused(act(hidden.token, 'network_connect', { company: at }), /Confirme seu e-mail/, 'unconfirmed e-mail');
	await act(ana.token, 'network_connect', { company: at });
	equal((await mine(ana)).card.state, 'on', 'connected');
	equal((await cdrOf(early.id)).status, 'unmatched', 'what happened before does not count');

	// ---------- A recharge from the start to the points
	const client = { uid: 'U-ANA', contract: 'C-ANA' };
	const { id: running, sent } = await net.charge.start({ client, place: 0 });
	equal(sent.http, 200, 'session accepted');
	await net.charge.grow(running, 6.5);
	let seen = await mine(ana);
	equal([seen.live[0].state, seen.live[0].kwh, seen.live[0].place], ['charging', 6.5, 'Praça'], 'energy going up, with the name of the place');
	equal((await list('points')).length, 0, 'a running recharge gives no points');
	equal((await act(bia.token, 'network_mine')).live, [], 'nobody sees the recharge of others');
	const others = await request('/api/collections/network_live/records', { token: bia.token });
	equal(others.totalItems, 0, 'not even straight from the table');
	const watched = await request('/api/collections/network_live/records', { token: ana.token });
	ok(watched.totalItems === 1 && !('code' in watched.items[0]), 'the owner sees it, without the code');
	equal((await raw('/api/collections/network_live/records')).body.totalItems ?? 0, 0, 'nothing without an account');
	await net.charge.grow(running, 14.3);
	const { cdr } = await net.charge.finish(running);
	seen = await mine(ana);
	equal([seen.live[0].state, seen.live[0].points], ['done', 41], 'twenty point eight kWh, two points each');
	equal([seen.recharges[0].kwh, seen.recharges[0].points, seen.recharges[0].automatic, seen.recharges[0].place], [20.8, 41, true, 'Praça'], 'list of what arrived');
	const wallet = await one('wallets', 'user = "' + ana.id + '" && scope = "operator"');
	equal(wallet.balance, 41, 'balance');

	// ---------- The same record again, also at the same time
	const again = await net.send('POST', '/cdrs', cdr);
	equal([again.http, again.body.status_code], [200, 1000], 'a repeated record is accepted and ignored');
	const twice = net.record({ client, kwh: 10, end: Date.now() });
	const answers = await Promise.all([1, 2, 3, 4, 5].map(() => net.send('POST', '/cdrs', twice)));
	ok(answers.every((a) => a.body.status_code === 1000), 'all accepted');
	equal((await list('sessions', 'external_id = "' + twice.id + '"')).length, 1, 'only one recharge');
	equal((await one('wallets', 'id = "' + wallet.id + '"')).balance, 61, 'only one credit');

	// ---------- Wrong and strange records
	const review = async (change, words, options = {}) => { const c = net.record({ client, kwh: 11, change, ...options }); await net.publish(c); const row = await cdrOf(c.id); equal(row.status, 'review', words); assert.match(row.reason, new RegExp(words)); return row; };
	await review({ start_date_time: new Date(Date.now() + 3600000).toISOString(), end_date_time: new Date(Date.now() + 7200000).toISOString() }, 'futuro');
	await review({ start_date_time: new Date().toISOString(), end_date_time: new Date(Date.now() - 1000).toISOString() }, 'não fazem sentido');
	const huge = await review({}, 'não é possível', { kwh: 200, minutes: 5 });
	const nothing = await review({ total_energy: 0 }, 'não é possível');
	const foreign = await review({ currency: 'USD' }, 'real');
	equal((await one('wallets', 'id = "' + wallet.id + '"')).balance, 61, 'none of them gave points');
	const strange = await net.publish(net.record({ client, change: { party_id: 'XYZ' } }));
	equal([strange.http, strange.body.status_code], [400, 2001], 'record of another network');
	equal((await net.send('POST', '/cdrs', net.record({ client }), { authorization: 'Token ' + Buffer.from('nada').toString('base64') })).http, 401, 'unknown key');
	equal((await net.send('POST', '/cdrs', net.record({ client }), { authorization: '' + net.state.hub.token })).http, 201, 'key without Base64, as many networks do');
	equal((await net.send('PATCH', '/sessions/BR/ALF/naoexiste', { kwh: 1 })).http, 404, 'unknown session asks for the whole one');
	equal((await net.send('PUT', '/sessions/BR/XYZ/1', { id: '1' })).http, 403, 'session in the address of another network');

	// ---------- Queue of the operator
	await refused(act(rival.token, 'network_review', { id: foreign.id, approve: true }), /outra empresa|autorizad/, 'another network deciding');
	equal((await act(rival.token, 'network_panel', { company: at })).company.id, beta.company.id, 'an operator only opens its own');
	const before = (await one('wallets', 'id = "' + wallet.id + '"')).balance;
	equal((await act(operator.token, 'network_review', { id: foreign.id, approve: true })).status, 'done', 'approved by a person');
	equal((await one('wallets', 'id = "' + wallet.id + '"')).balance, before + 22, 'and only then it gives points');
	await act(operator.token, 'network_review', { id: huge.id, approve: false });
	equal((await cdrOf(huge.ident.split('*')[2])).status, 'refused', 'refused by a person');
	await refused(act(operator.token, 'network_review', { id: nothing.id, approve: true }), /Sem energia/, 'nothing to approve');
	await refused(act(operator.token, 'network_review', { id: huge.id, approve: true }), /resolvido/, 'deciding twice');

	// ---------- Credits, also before the original
	const balance = async () => (await one('wallets', 'id = "' + wallet.id + '"')).balance;
	let was = await balance();
	const undone = net.record({ client, kwh: 15 });
	await net.publish(undone);
	equal(await balance(), was + 30, 'credited');
	await net.credit(undone);
	equal([await balance(), (await cdrOf(undone.id)).status], [was, 'credited'], 'taken back');
	await net.credit(undone);
	equal(await balance(), was, 'a second credit takes nothing');
	const later = net.record({ client, kwh: 16 });
	await net.credit(later);
	await net.publish(later);
	equal([await balance(), (await cdrOf(later.id)).status], [was, 'credited'], 'credit first, original later');

	// ---------- File and network give the same result, and never twice
	await act(operator.token, 'record_save', { collection: 'missions', name: 'Duas', status: 'active', target_sessions: 1, points: 7, program: (await one('programs', 'company = "' + at + '"')).id });
	const card = await act(operator.token, 'loyalty_save', { total: 10, kind: 'free', value: 30, days: 30, cost: 45 });
	await patch('loyalty_cards', card.id, { since: new Date(Date.now() - 864e5).toISOString() });
	await act(operator.token, 'network_clients_save', { rows: [{ name: 'Caio', email: 'caio@example.test', code: 'C-CAIO' }, { name: 'Dora', email: 'dora@example.test', code: 'C-DORA' }] });
	await act(caio.token, 'network_connect', { company: at });
	await act(dora.token, 'network_connect', { company: at });
	const praca = await one('units', 'company = "' + at + '" && name = "Praça"');
	const end = Date.now();
	const byNetwork = net.record({ client: { uid: 'x', contract: 'C-CAIO' }, kwh: 21.7, end });
	await net.publish(byNetwork);
	await act(operator.token, 'import_sessions', { rows: [{ external_id: 'arquivo-dora', driver_id: 'dora@example.test', unit: praca.id, occurred: new Date(end + 1000).toISOString(), kwh: 21.7, amount: byNetwork.total_cost.incl_vat, status: 'confirmed' }] });
	const outcome = async (who) => {
		const wallets = (await list('wallets', 'user = "' + who.id + '"')).map((w) => w.id);
		const points = (await list('points')).filter((p) => wallets.includes(p.wallet)).map((p) => [p.amount, p.reason]).sort();
		const { created: c1, updated, id, collectionId, collectionName, external_id, occurred, driver, ...session } = await one('sessions', 'driver.user = "' + who.id + '"');
		void [c1, updated, id, collectionId, collectionName, external_id, occurred, driver];
		return { points, session, stamps: (await list('loyalty_stamps', 'holder.user = "' + who.id + '"')).map((s) => s.place), medals: (await list('user_achievements', 'user = "' + who.id + '"')).length };
	};
	const [left, right] = [await outcome(caio), await outcome(dora)];
	ok(left.points.length === 3 && left.stamps.length === 1 && left.medals > 0, 'points, mission, stamp and medal ' + JSON.stringify(left));
	equal(left, right, 'the same recharge gives the same by file and by network');
	const repeated = await act(operator.token, 'import_sessions', { rows: [{ external_id: 'copia-caio', driver_id: 'caio@example.test', unit: praca.id, occurred: new Date(end - 60000).toISOString(), kwh: 21.7, amount: 1, status: 'confirmed' }] });
	equal([repeated.imported, repeated.duplicates], [0, 1], 'came from the network, then from a file');
	const mirror = net.record({ client: { uid: 'x', contract: 'C-DORA' }, kwh: 21.7, end });
	await net.publish(mirror);
	assert.match((await cdrOf(mirror.id)).reason, /arquivo/, 'came from a file, then from the network');

	// ---------- Different e-mail: CPF and a code sent to the address the network has
	const fake = await net$(caio.token, 'start', { company: at, doc: '390.533.447-05' });
	const real = await net$(bia.token, 'start', { company: at, doc: '111.444.777-35' });
	equal(fake, real, 'the answer does not tell who is a client');
	await refused(net$(bia.token, 'start', { company: at, doc: '111.111.111-11' }), /Confira o CPF/, 'invalid CPF');
	const codes = () => net.state.mails.filter((m) => /^\d{6} /.test(m.subject));
	equal([codes().length, codes()[0].to], [1, 'bia.antiga@example.test'], 'one e-mail, to the address of the network');
	const code = codes()[0].subject.slice(0, 6);
	ok(/^\d{6}$/.test(code), 'six digits');
	await refused(act(bia.token, 'network_start', { company: at, doc: '111.444.777-35' }), /não reconhecida/, 'the code never comes back in the answer');
	equal((await act(caio.token, 'network_confirm', { company: at, code })).ok, false, 'the code of another person');
	const miss = code === '000000' ? '111111' : '000000';
	equal((await act(bia.token, 'network_confirm', { company: at, code: miss })).ok, false, 'wrong code');
	// Bia already took part in the program, with another e-mail: the two records become one.
	await act(bia.token, 'program_join', { program: (await one('programs', 'company = "' + at + '"')).id });
	await act(operator.token, 'import_sessions', { rows: [{ external_id: 'antiga-bia', driver_id: 'C-BIA', occurred: new Date(Date.now() - 5 * 864e5).toISOString(), kwh: 10, amount: 20, status: 'confirmed' }] });
	equal((await act(bia.token, 'network_confirm', { company: at, code })).ok, true, 'right code');
	const records = await list('drivers', 'company = "' + at + '" && (user = "' + bia.id + '" || external_id = "C-BIA")');
	equal([records.length, records[0].external_id, records[0].user], [1, 'C-BIA', bia.id], 'one record only');
	equal((await list('wallets', 'user = "' + bia.id + '" && scope = "operator"')).map((w) => w.balance), [27], 'with what the network had already given');
	await refused(act(bia.token, 'network_confirm', { company: at, code }), /vencido/, 'the code works once');
	await net.publish(net.record({ client: { uid: 'q', contract: 'C-BIA' }, kwh: 9 }));
	equal((await mine(bia)).recharges[0].points, 18, 'and the next recharge arrives');

	// Five wrong codes, three requests a day
	const rows = [{ name: 'Eva', email: 'eva.rede@example.test', doc: '390.533.447-05', code: 'C-EVA' }];
	await act(operator.token, 'network_clients_save', { rows });
	await net$(eva.token, 'start', { company: at, doc: rows[0].doc });
	const evaCode = codes()[0].subject.slice(0, 6);
	for (let i = 0; i < 5; i++) await act(eva.token, 'network_confirm', { company: at, code: evaCode === '222222' ? '333333' : '222222' });
	await refused(act(eva.token, 'network_confirm', { company: at, code: evaCode }), /errado ou vencido/, 'right code after five wrong ones');
	await net$(eva.token, 'start', { company: at, doc: rows[0].doc });
	await patch('network_tries', (await list('network_tries', 'user = "' + eva.id + '"')).sort((a, b) => (a.created < b.created ? 1 : -1))[0].id, { until: new Date(Date.now() - 1000).toISOString() });
	await refused(act(eva.token, 'network_confirm', { company: at, code: codes()[0].subject.slice(0, 6) }), /vencido/, 'code past its time');
	await net$(eva.token, 'start', { company: at, doc: rows[0].doc });
	await refused(net$(eva.token, 'start', { company: at, doc: rows[0].doc }), /hoje/, 'fourth request');

	// ---------- The receipt, as the last way
	const time = Date.now() - 2 * 3600000;
	const receipt = net.record({ client: { uid: 'NOVO', contract: 'C-NOVO' }, place: 1, kwh: 17.35, end: time });
	await net.publish(receipt);
	await net.publish(net.record({ client: { uid: 'P1', contract: 'C-P1' }, place: 1, kwh: 30, end: time }));
	await net.publish(net.record({ client: { uid: 'P2', contract: 'C-P2' }, place: 1, kwh: 30, end: time }));
	const look = (who, data) => act(who.token, 'network_receipt', { company: at, place: 'Doca', at: new Date(time).toISOString(), kwh: '17,35', ...data });
	const fay = await person('fay');
	const wrong = await look(fay, { kwh: '17,3' });
	const twins = await look(fay, { kwh: 30 });
	equal([wrong.ok, twins.ok, wrong.message === twins.message], [false, false, true], 'the error does not tell what was wrong, nor chooses between two');
	const found = await look(fay, { at: new Date(time + 8 * 60000).toISOString() });
	equal([found.ok, found.charge.kwh], [true, 17.35], 'found');
	const fays = await mine(fay);
	equal([fays.card.state, fays.recharges.length, fays.recharges[0].points], ['on', 1, 34], 'this one gives points');
	await refused(look(fay, {}), /hoje/, 'fourth search');
	const gil = await person('gil');
	equal((await look(gil, {})).ok, false, 'a receipt already used');
	await act(gil.token, 'network_receipt', { company: at, place: 'Praça', at: new Date(early.end_date_time).toISOString(), kwh: 18 });
	equal((await mine(gil)).card.state, 'ready', 'a receipt of somebody already connected');
	ok(await one('audit_logs', 'action = "conexao.disputa"'), 'and the dispute is recorded');
	equal((await act(caio.token, 'network_receipt', { company: at, place: 'Praça', at: new Date(early.end_date_time).toISOString(), kwh: 18 })).ok, false, 'one identifier per account');

	// ---------- Turning off
	was = await balance();
	await act(ana.token, 'network_disconnect', { company: at });
	await net.publish(net.record({ client, kwh: 19 }));
	equal([(await mine(ana)).card.state, await balance()], ['found', was], 'what was earned stays and nothing new arrives');
	await act(ana.token, 'network_connect', { company: at });

	// ---------- Silence, lost page, return
	const pull = () => net$(operator.token, 'pull');
	was = await balance();
	net.control.silent = true;
	net.control.pageSize = 2;
	const lost = [8, 7, 6, 5, 4].map((kwh, i) => net.record({ client, kwh, minutes: 5, end: Date.now() + i }));
	for (const c of lost) await net.publish(c);
	net.control.down = true;
	equal((await pull()).ok, false, 'network down');
	let state = await link();
	ok(state.failing && state.failures === 1 && Date.parse(state.next) > Date.now() + 30000, 'tries again by itself');
	await pull();
	ok(Date.parse((await link()).next) - Date.now() > 60000, 'waiting longer each time');
	equal((await mine(ana)).card.trouble, false, 'a short failure alarms nobody');
	await patch('network_links', state.id, { failing: new Date(Date.now() - 16 * 60000).toISOString() });
	ok((await mine(ana)).card.trouble && (await act(operator.token, 'network_panel')).link.trouble, 'after fifteen minutes both know');
	net.control.down = false;
	net.control.lose = 1;
	const cursor = (await link()).cursor;
	equal((await pull()).ok, false, 'lost page');
	equal((await link()).cursor, cursor, 'the search does not move on past a lost page');
	const back = await pull();
	ok(back.ok, 'back');
	equal(await balance(), was + 60 + 7, 'every recharge of the outage, once, and the mission of seven points');
	equal((await mine(ana)).card.trouble, false, 'healthy again');
	equal((await pull()).fresh, 0, 'searching again brings nothing twice');
	await patch('network_links', state.id, { next: new Date(Date.now() - 1000).toISOString(), signal: '' });

	// ---------- Older version, only by search, and an operator that sends nothing
	const other = beta.company.id;
	await act(rival.token, 'network_save', { url: old.versions, key: old.state.invite, agreement: true });
	const older = await net$(rival.token, 'handshake');
	ok(older.ok, 'handshake of 2.1.1 ' + JSON.stringify(older));
	old.control.silent = true;
	await old.publish(old.record({ client: { uid: 'V-ANA' }, kwh: 10 }));
	await net$(rival.token, 'pull');
	await act(rival.token, 'network_start_live');
	await act(rival.token, 'network_clients_save', { rows: [{ name: 'Ana', email: 'ana@example.test', code: 'V-ANA' }] });
	await act(ana.token, 'network_connect', { company: other });
	await old.publish(old.record({ client: { uid: 'V-ANA' }, kwh: 13.5 }));
	await net$(rival.token, 'pull');
	equal((await mine(ana, beta.brand.id)).recharges.filter((r) => r.network === beta.brand.id).map((r) => [r.kwh, r.points]), [[13.5, 27]], 'the older version arrives too, without the test one');

	// ---------- Who the network says it is
	const lone = await person('longe', 'operator', { company: far.company.id });
	solo.control.party = 'ALF';
	await act(lone.token, 'network_save', { url: solo.versions, key: solo.state.invite, agreement: true });
	assert.match((await net$(lone.token, 'handshake')).message, /já está ligada a outra empresa/, 'two companies with the same network');
	equal((await mine(ana, far.brand.id)).card.state, 'waiting', 'and it is not shown as connected');

	// ---------- The clock does it alone
	for (let i = 0; i < 130 && !(await link()).signal; i++) await delay(500);
	ok((await link()).signal, 'the server searches without anybody asking');

	// ---------- No key and no CPF in any answer or record
	const keys = [net.state.token, net.state.hub.token, invite, old.state.token, '52998224725', '11144477735'];
	const answersToPeople = JSON.stringify([await act(admin.token, 'network_panel', { company: at }), await act(operator.token, 'network_panel'), await mine(ana), await list('audit_logs'), await list('network_links'), await list('network_clients')]);
	for (const secret of keys) ok(!answersToPeople.includes(secret), 'secret out');
	const logs = JSON.stringify((await request('/api/logs?perPage=500', { token: top })).items);
	for (const secret of keys) ok(!logs.includes(secret), 'secret in the log');
	for (const name of ['network_links', 'network_clients', 'network_cdrs', 'network_tries', 'network_wishes']) equal((await raw('/api/collections/' + name + '/records', { token: admin.token })).status, 403, name + ' is closed');

	// ---------- Stopping
	await act(operator.token, 'network_stop');
	equal((await net.send('POST', '/cdrs', net.record({ client }))).http, 403, 'a stopped connection refuses');
	equal((await mine(ana)).card.state, 'waiting', 'and is not shown as connected');
	await act(operator.token, 'network_start_live');
	equal((await mine(ana)).card.state, 'on', 'and comes back with who had connected');
	equal((await net.send('DELETE', '/credentials')).http, 200, 'the network can leave');
	equal((await act(operator.token, 'network_panel')).link.stage, 'off', 'and the panel shows it');
	console.log('Networks OK · ' + checks + ' checks');
} catch (error) {
	console.error(error, output.slice(-3000));
	process.exitCode = 1;
} finally {
	server.kill();
	await Promise.all([net.close(), old.close(), solo.close(), new Promise((r) => server.once('exit', r))]);
	rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}
