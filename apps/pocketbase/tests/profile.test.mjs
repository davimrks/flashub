/** Notices with a destination, one invitation per person and unlocks shown once: a real server and a disposable database. */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'fm-profile-test-'));
for (const source of ['pb_migrations', 'pb_migrations_pending']) cpSync(join(root, source), join(dir, 'pb_migrations'), { recursive: true });
const port = await new Promise((resolve) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
const api = 'http://127.0.0.1:' + port;
const password = randomBytes(12).toString('hex');
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(k))), PB_SUPERUSER_EMAIL: 'root@example.invalid', PB_SUPERUSER_PASSWORD: password, FLASHUB_LOG_TARGET: 'database' };
const server = spawn(process.env.POCKETBASE_BIN || join(root, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'), ['serve', '--http=127.0.0.1:' + port, '--dir=' + join(dir, 'data'), '--migrationsDir=' + join(dir, 'pb_migrations'), '--hooksDir=' + join(root, 'pb_hooks'), '--hooksWatch=false', '--automigrate=false'], { cwd: dir, env, windowsHide: true });
let output = '';
for (const stream of [server.stdout, server.stderr]) stream.on('data', (c) => { output += c; });
let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const equal = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const request = async (path, { token, body, method = body ? 'POST' : 'GET' } = {}) => {
	const form = body instanceof FormData;
	const r = await fetch(api + path, { method, headers: { ...(!form && { 'content-type': 'application/json' }), ...(token && { authorization: token }) }, ...(body && { body: form ? body : JSON.stringify(body) }) });
	const data = await r.json().catch(() => ({}));
	if (!r.ok) throw Error(path + ' ' + (body?.action || '') + ' ' + r.status + ' ' + JSON.stringify(data));
	return data;
};
const act = (token, action, body = {}) => request('/api/ev/action', { token, body: { action, ...body } });
const refused = async (promise, words, message) => {
	const error = await promise.then(() => null, (e) => e);
	ok(error, 'should be refused: ' + message);
	assert.match(error.message, words, message);
	assert.doesNotMatch(error.message, /TypeError|ReferenceError| 500 /, message);
};

try {
	for (let i = 0; i < 150 && !(await fetch(api + '/api/health').then((r) => r.ok, () => false)); i++) await delay(100);
	const signIn = async (identity, collection = 'users') => (await request('/api/collections/' + collection + '/auth-with-password', { body: { identity, password } })).token;
	const top = await signIn('root@example.invalid', '_superusers');
	const save = (c, body) => request('/api/collections/' + c + '/records', { token: top, body });
	const patch = (c, id, body) => request('/api/collections/' + c + '/records/' + id, { token: top, body, method: 'PATCH' });
	const list = async (c, filter = 'id != ""') => (await request('/api/collections/' + c + '/records?perPage=500&filter=' + encodeURIComponent(filter), { token: top })).items;
	const picture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
	const person = async (key, role = 'driver', extra = {}) => {
		const form = new FormData();
		if (role === 'driver') form.append('avatar', new Blob([picture], { type: 'image/png' }), 'a.png');
		for (const [k, v] of Object.entries({ name: key + ' Teste', email: key + '@example.test', role, verified: true, password, passwordConfirm: password, ...extra })) form.append(k, String(v));
		const user = await save('users', form);
		return { ...user, key, token: await signIn(key + '@example.test') };
	};
	const network = async (name, points) => {
		const company = await save('companies', { name, status: 'active' });
		await save('programs', { company: company.id, scope: 'operator', name: name + ' Pontos', status: 'active', points_per_kwh: 2, referral_points: points });
		return { ...company, operator: await person(name.toLowerCase() + 'op', 'operator', { company: company.id }) };
	};
	let n = 0;
	const charge = async (net, guest, days = 0, kwh = 10) => {
		const external_id = 'c' + ++n;
		await act(net.operator.token, 'import_sessions', { rows: [{ external_id, driver_id: guest.email || guest.key + '@example.test', occurred: new Date(Date.now() - days * 864e5).toISOString(), status: 'confirmed', kwh, amount: 20 }] });
		return external_id;
	};
	const link = async (net, guest) => {
		await act(guest.token, 'vehicle_save', { brand: 'BYD', model: 'Dolphin', body: 'hatch', color: '#3f6b1f' });
		return act(guest.token, 'program_join', { program: (await list('programs', 'company = "' + net.id + '"'))[0].id });
	};
	const notices = (who, filter = '') => list('notifications', 'user = "' + who.id + '"' + (filter && ' && ' + filter));
	const balance = async (who, net) => (await list('wallets', 'user = "' + who.id + '" && company = "' + net.id + '"')).map((w) => w.balance)[0] ?? 0;

	const [alfa, beta, free] = [await network('Alfa', 50), await network('Beta', 30), await network('Livre', 0)];
	const ana = await person('ana');

	// ---- Invitations
	const mine = await act(ana.token, 'invite_status');
	ok(/^ANA[2-9A-Z]{4}$/.test(mine.code), 'readable code');
	equal((await act(ana.token, 'invite_status')).code, mine.code, 'the code never changes');
	equal(mine.networks.map((x) => [x.name, x.points]), [['Alfa', 50], ['Beta', 30]], 'only the networks that pay');
	const page = await request('/api/ev/invite/' + mine.code.toLowerCase());
	equal([page.name, page.days, page.networks.length], ['ana', 30, 2], 'the public page');
	ok(!JSON.stringify(page).includes('@') && !JSON.stringify(page).includes(ana.id), 'the public page tells nothing else');
	await refused(request('/api/ev/invite/NAOEXISTE'), /404/, 'unknown code');

	const bia = await person('bia');
	await refused(act(ana.token, 'invite_join', { code: mine.code }), /é seu/, 'own invitation');
	await refused(act(bia.token, 'invite_join', { code: 'NADA' }), /não encontrado/, 'code of nobody');
	equal((await act(bia.token, 'invite_join', { code: mine.code })).joined, true, 'joined');
	equal((await act(bia.token, 'invite_join', { code: mine.code })).joined, false, 'joins only once');
	let seen = await act(ana.token, 'invite_status');
	equal([seen.guests.length, seen.guests[0].name, seen.guests[0].stage], [1, 'bia', 'waiting'], 'the guest shows by the first name');
	ok(!JSON.stringify(seen).includes('bia@') && !JSON.stringify(seen).includes('Teste'), 'no surname or e-mail');
	equal((await act(bia.token, 'invite_status')).mine.name, 'ana', 'the guest knows who invited');
	const arrival = (await notices(ana, 'kind = "referral"'))[0];
	equal([arrival.title, arrival.target], ['bia entrou pelo seu convite', seen.guests[0].id], 'notice of arrival');

	// A network that does not pay does not use the invitation.
	await link(free, bia);
	await charge(free, bia);
	equal((await act(ana.token, 'invite_status')).guests[0].stage, 'waiting', 'still waiting after a network that does not pay');
	await link(beta, bia);
	equal((await list('drivers', 'user = "' + ana.id + '"')).length, 0, 'ana is in no network');
	const paid = await charge(beta, bia);
	seen = await act(ana.token, 'invite_status');
	equal([seen.guests[0].stage, seen.guests[0].network, seen.guests[0].points], ['done', 'Beta', 30], 'done in the network of the recharge');
	equal([await balance(ana, beta), await balance(bia, beta)], [30, 50], 'both got the points, with a new wallet for who invited');
	const told = (await notices(bia, 'kind = "recharge"')).find((x) => x.body.includes('Beta'));
	ok(told && told.body.includes('+50 pontos na Beta') && told.target, 'the recharge tells its points in one notice: ' + told?.body);
	equal((await notices(ana, 'title = "bia fez a primeira recarga"')).length, 1, 'notice of the points');
	equal((await list('referrals', 'company = "' + beta.id + '" && status = "approved"')).length, 1, 'the network sees it in its list');
	await charge(beta, bia);
	equal(await balance(ana, beta), 30, 'the second recharge pays nothing');

	// The network cancels the recharge: the points go back and the invitation waits again.
	const session = (await list('sessions', 'external_id = "' + paid + '"'))[0];
	await act(beta.operator.token, 'cancel_session', { id: session.id });
	seen = await act(ana.token, 'invite_status');
	equal([seen.guests[0].stage, await balance(ana, beta)], ['waiting', 0], 'cancelled');
	equal((await list('referrals', 'company = "' + beta.id + '"')).length, 0, 'the list of the network follows');
	await charge(beta, bia);
	equal([(await act(ana.token, 'invite_status')).guests[0].stage, await balance(ana, beta)], ['done', 30], 'the next one counts, once');

	// Deadline, old account and who had already recharged.
	const caio = await person('caio');
	await act(caio.token, 'invite_join', { code: mine.code });
	const row = (await list('invites', 'guest = "' + caio.id + '"'))[0];
	await patch('invites', row.id, { until: new Date(Date.now() - 1000).toISOString() });
	await link(alfa, caio);
	await charge(alfa, caio);
	equal([(await act(ana.token, 'invite_status')).guests.find((g) => g.name === 'caio').stage, await balance(ana, alfa)], ['late', 0], 'late recharges pay nothing');
	const dora = await person('dora');
	await link(alfa, dora);
	await charge(alfa, dora, 2);
	await refused(act(dora.token, 'invite_join', { code: mine.code }), /primeira recarga/, 'who had already recharged');
	const eva = await person('eva');
	await act(eva.token, 'invite_join', { code: mine.code });
	await link(alfa, eva);
	await charge(alfa, eva, 3);
	equal((await act(ana.token, 'invite_status')).guests.find((g) => g.name === 'eva').stage, 'waiting', 'a recharge from before does not count');
	await charge(alfa, eva);
	equal([(await act(ana.token, 'invite_status')).guests.find((g) => g.name === 'eva').stage, await balance(ana, alfa)], ['void', 0], 'and proves that the first one was before');
	await refused(act(alfa.operator.token, 'invite_join', { code: mine.code }), /motorista/, 'operators do not join');

	// The code of one network still opens the invitation of its owner.
	const old = (await list('drivers', 'user = "' + dora.id + '"'))[0].referral_code;
	const fabio = await person('fabio');
	equal((await act(fabio.token, 'invite_join', { code: old })).name, 'dora', 'old code');

	// ---- Notices
	const all = await notices(bia);
	ok(all.length > 3 && all.every((x) => !x.read), 'everything new');
	await act(bia.token, 'notices_mark', { ids: [all[0].id], read: true });
	let now = await notices(bia, 'read = true');
	equal([now.length, now[0].id, !!now[0].seen], [1, all[0].id, true], 'only one, with the time');
	await act(ana.token, 'notices_mark', { ids: all.map((x) => x.id), read: true });
	equal((await notices(bia, 'read = true')).length, 1, 'nobody marks the notices of somebody else');
	await act(bia.token, 'notices_mark', { ids: all.map((x) => x.id), read: true });
	equal((await notices(bia, 'read = false')).length, 0, 'all');
	await act(bia.token, 'notices_mark', { ids: all.slice(1).map((x) => x.id), read: false });
	now = await notices(bia, 'read = true');
	equal([now.length, (await notices(bia, 'read = false && seen = ""')).length], [1, all.length - 1], 'undone');
	const gil = await person('gil', 'driver', { verified: false });
	await patch('users', gil.id, { verified: true });
	equal((await notices(gil, 'kind = "account"')).map((x) => x.target), ['email'], 'confirmed e-mail');
	for (let i = 0; i < 120; i++) await save('notifications', { user: gil.id, title: 'Aviso ' + i, body: 'x', read: false });
	await act(gil.token, 'notices_mark', { ids: (await notices(gil)).map((x) => x.id), read: true });
	equal((await notices(gil, 'read = false')).length, 0, 'more than a hundred at once');

	// ---- Unlocks
	let medals = await act(bia.token, 'achievements_status');
	ok(medals.fresh.length >= 1, 'not seen yet, even though the server unlocked it before the screen opened');
	equal((await act(bia.token, 'achievements_status')).fresh.length, medals.fresh.length, 'stays until it is seen');
	const medal = (await notices(bia, 'kind = "medal"'))[0];
	ok(medals.fresh.includes(medal.target), 'the notice points at the badge');
	await act(ana.token, 'achievement_seen', { ids: medals.fresh });
	equal((await act(bia.token, 'achievements_status')).fresh.length, medals.fresh.length, 'nobody marks the badge of somebody else');
	await act(bia.token, 'achievement_seen', { ids: medals.fresh });
	equal((await act(bia.token, 'achievements_status')).fresh.length, 0, 'shown once');
	console.log('PERFIL OK · ' + checks + ' conferências');
} catch (error) {
	console.error(error);
	console.error(output.slice(-3000));
	process.exitCode = 1;
} finally {
	server.kill();
	await new Promise((r) => (server.exitCode === null ? server.once('exit', r) : r()));
	rmSync(dir, { recursive: true, force: true });
}
