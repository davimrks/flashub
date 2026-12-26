/**
 * Repeats in the real project what the local stand-in imitates: accounts, old passwords, files, live changes and many people at once.
 * Everything it creates is fictitious and leaves at the end. Refuses a project that already has people.
 *
 *   node --env-file=apps/web/.env tools/supabase/real.test.mjs     (with the site open)
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createApi, createPool } from '../../apps/api/index.mjs';

const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_SECRET_KEY: secret, SUPABASE_DB_URL: database, FLASHUB_APP_URL: web } = process.env;
const names = JSON.parse(readFileSync(new URL('../../apps/web/src/lib/tables.json', import.meta.url), 'utf8'));
const columns = (table) => Object.keys(names[table]).join(',');
const mark = 'teste-' + randomBytes(4).toString('hex'), password = randomBytes(12).toString('hex');
const mailOf = (who) => who + '.' + mark + '@example.com';
const quiet = { auth: { persistSession: false, autoRefreshToken: false } };
const browser = () => createClient(url, key, quiet);
const boss = createClient(url, secret, quiet);
const pool = createPool(database, { size: 2 });
const read = async (sql, values) => (await pool.query(sql, values)).rows;
const wait = (time) => new Promise((done) => setTimeout(done, time));

const tables = (await read("select tablename t from pg_tables where schemaname = 'public'")).map((r) => r.t);
const picture = (t) => read('select id, md5(x::text) h from public."' + t + '" x');
const people = async () => (await read('select (select count(*)::int from auth.users) a, (select count(*)::int from public.users) b, (select count(*)::int from storage.objects) n'))[0];
const found = await people();
if (found.a || found.b || found.n) { console.error('Este projeto já tem pessoas ou arquivos. O teste só roda em um projeto vazio.'); await pool.end(); process.exit(1); }
const before = new Map();
for (const t of tables) before.set(t, await picture(t));

const api = await createApi({ env: { ...process.env, FLASHUB_JOBS: 'off' }, doors: fileURLToPath(new URL('../../apps/api/tests/doors.js', import.meta.url)) });
const save = (table, data) => api.run('test_save', { table, data });
const results = [];
const step = async (name, work) => {
	const start = Date.now();
	try {
		const note = await work();
		results.push(true);
		console.log('OK    ' + name + ' (' + (Date.now() - start) + ' ms)' + (note ? ' ' + note : ''));
	} catch (error) { results.push(false); console.log('FALHA ' + name + ': ' + String(error.message).slice(0, 400)); }
};
const send = async (path, { token, body, method = 'POST' } = {}) => {
	const form = body instanceof FormData;
	const response = await fetch(web + path, { method, headers: { ...(token && { authorization: 'Bearer ' + token }), ...(body && !form && { 'content-type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) });
	return { status: response.status, ...(await response.json().catch(() => ({}))) };
};
const call = async (path, options) => {
	const answer = await send(path, options);
	assert.equal(answer.status, 200, path + ' ' + (options?.body?.action || '') + ' ' + (answer.message || ''));
	return answer;
};
const enter = async (who, pass = password) => {
	const visitor = browser();
	const { data, error } = await visitor.auth.signInWithPassword({ email: mailOf(who), password: pass });
	if (error) throw error;
	return { visitor, token: data.session.access_token };
};
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6kYAAAAASUVORK5CYII=', 'base64');
const folders = [];
let driver, me, wallet, reward;

try {
	await step('cadastro pelo site, com foto', async () => {
		const form = new FormData();
		for (const [k, v] of Object.entries({ name: 'Motorista Teste', email: mailOf('motorista'), password, signup_vehicle: 'BYD Dolphin', signup_color: '#ffffff' })) form.append(k, v);
		form.append('avatar', new File([PIXEL], 'foto.png', { type: 'image/png' }));
		await call('/api/ev/signup', { body: form });
		[me] = await read('select * from public.users where email = $1', [mailOf('motorista')]);
		folders.push(['fotos', 'users/' + me.id]);
		assert.equal((await fetch(url + '/storage/v1/object/public/fotos/users/' + me.id + '/' + me.avatar)).status, 200, 'a foto não abre');
	});
	await step('entrada com senha, e recusa da senha errada', async () => {
		driver = await enter('motorista');
		await assert.rejects(enter('motorista', 'errada-123'));
		assert.equal((await call('/api/ev/session', { token: driver.token })).user.id, me.id);
	});
	await step('link do e-mail confirma a conta e só abre uma vez', async () => {
		const token = await api.accounts.link(mailOf('motorista'), 'magiclink');
		const { data, error } = await browser().auth.verifyOtp({ token_hash: token, type: 'magiclink' });
		if (error) throw error;
		assert.equal((await call('/api/ev/session', { token: data.session.access_token })).user.verified, true, 'não confirmou');
		assert((await browser().auth.verifyOtp({ token_hash: token, type: 'magiclink' })).error, 'o link abriu duas vezes');
	});
	await step('link do e-mail troca a senha', async () => {
		const visitor = browser();
		const { error } = await visitor.auth.verifyOtp({ token_hash: await api.accounts.link(mailOf('motorista'), 'recovery'), type: 'recovery' });
		if (error) throw error;
		const changed = await visitor.auth.updateUser({ password: password + 'x' });
		if (changed.error) throw changed.error;
		await assert.rejects(enter('motorista'));
		driver = await enter('motorista', password + 'x');
	});
	await step('senha da instalação antiga continua valendo', async () => {
		// The same kind of hash the old installation keeps.
		const [{ h }] = await read("select extensions.crypt($1, extensions.gen_salt('bf', 10)) h", [password]);
		const { error } = await boss.auth.admin.createUser({ email: mailOf('antiga'), password_hash: h, email_confirm: true });
		if (error) throw error;
		await enter('antiga');
	});
	await step('rede, recarga e pontos', async () => {
		const company = await save('companies', { name: 'Rede ' + mark, status: 'active' });
		await save('users', { name: 'Operadora Teste', email: mailOf('rede'), role: 'operator', company: company.id, verified: true, password });
		const operator = await enter('rede');
		const program = await save('programs', { company: company.id, scope: 'operator', name: 'Pontos ' + mark, status: 'active', points_per_kwh: 1 });
		const card = await save('drivers', { user: me.id, name: 'Motorista Teste', company: company.id });
		await call('/api/ev/action', { token: operator.token, body: { action: 'import_sessions', rows: [{ external_id: mark, occurred: new Date().toISOString(), status: 'confirmed', driver_id: card.id, kwh: 20, amount: 40 }] } });
		[wallet] = await read('select * from public.wallets where program = $1', [program.id]);
		assert.equal(wallet?.balance, 20);
		reward = await save('rewards', { company: company.id, program: program.id, name: 'Café ' + mark, points_cost: 3, cost: 1, stock: 4, financier: 'operator', status: 'active' });
	});
	await step('cada pessoa lê só o que é dela', async () => {
		const mine = await driver.visitor.from('wallets').select(columns('wallets'));
		assert(mine.data?.some((w) => w.id === wallet.id), 'a dona não leu: ' + mine.error?.message);
		assert(!(await (await enter('antiga')).visitor.from('wallets').select(columns('wallets'))).data?.length, 'outra pessoa leu');
		assert(!(await browser().from('users').select(columns('users'))).data?.length, 'visitante lendo pessoas');
		assert((await driver.visitor.from('users').select('*')).error, 'colunas internas abertas');
		assert((await driver.visitor.from('wallets').update({ balance: 9999 }).eq('id', wallet.id)).error, 'gravou direto');
	});
	await step('10 resgates ao mesmo tempo para 4 unidades', async () => {
		const answers = await Promise.all(Array.from({ length: 10 }, (_, i) => send('/api/ev/action', { token: driver.token, body: { action: 'redeem', wallet: wallet.id, reward: reward.id, key: mark + i } })));
		const good = answers.filter((a) => a.code), bad = [...new Set(answers.filter((a) => !a.code).map((a) => a.message))].join(' | ');
		const [now] = await read('select (select balance from public.wallets where id = $1) balance, (select stock from public.rewards where id = $2) stock, (select count(*)::int from public.redemptions where reward = $2) n', [wallet.id, reward.id]);
		assert.deepEqual([good.length, now], [4, { balance: 8, stock: 0, n: 4 }], good.length + ' ' + JSON.stringify(now) + ' ' + bad);
		return bad;
	});
	await step('aviso ao vivo chega só para a dona', async () => {
		const heard = [], strange = [], other = await enter('antiga');
		const listen = (person, into) => new Promise((done, fail) => {
			person.visitor.channel(randomBytes(4).toString('hex')).on('postgres_changes', { event: '*', schema: 'public', table: 'notifications' }, (c) => into.push(c.new.id)).subscribe((state, error) => { if (state === 'SUBSCRIBED') done(); else if (state !== 'CLOSED') fail(error || new Error(state)); });
		});
		await Promise.all([listen(driver, heard), listen(other, strange)]);
		await wait(4000);
		const row = await save('notifications', { user: me.id, title: 'Aviso ' + mark, body: 'Teste', kind: 'benefit' });
		for (let i = 0; i < 60 && !heard.includes(row.id); i++) await wait(200);
		await Promise.all([driver.visitor.removeAllChannels(), other.visitor.removeAllChannels()]);
		assert(heard.includes(row.id), 'não chegou');
		assert.equal(strange.length, 0, 'chegou para outra pessoa');
	});
	await step('arquivo fechado abre só para a dona', async () => {
		folders.push(['copilot', 'copilot/' + me.id]);
		const [file] = await api.files.keep('copilot', me.id, [new File([PIXEL], 'a.png', { type: 'image/png' })]);
		const path = 'copilot/' + me.id + '/' + file;
		const { data, error } = await driver.visitor.storage.from('copilot').createSignedUrl(path, 60);
		if (error) throw error;
		assert.equal((await fetch(data.signedUrl)).status, 200);
		assert((await (await enter('antiga')).visitor.storage.from('copilot').createSignedUrl(path, 60)).error, 'outra pessoa abriu');
		assert((await driver.visitor.storage.from('fotos').upload('users/' + me.id + '/x.png', PIXEL, { contentType: 'image/png' })).error, 'gravou arquivo direto');
	});
	await step('tempo de resposta', async () => {
		const times = [];
		for (let i = 0; i < 8; i++) { const start = Date.now(); await call('/api/ev/action', { token: driver.token, body: { action: 'vehicle_get' } }); times.push(Date.now() - start); }
		return times.join(', ') + ' ms';
	});
} finally {
	// Only what was not there before the test leaves.
	for (const [bucket, path] of folders) {
		const { data } = await boss.storage.from(bucket).list(path);
		if (data?.length) await boss.storage.from(bucket).remove(data.map((f) => path + '/' + f.name));
	}
	await api.close();
	// Rows that others still point to leave in a later round.
	for (let again = true, round = 0; again && round < 10; round++) {
		again = false;
		for (const t of tables) await pool.query('delete from public."' + t + '" where not (id = any($1))', [before.get(t).map((r) => r.id)]).catch(() => { again = true; });
	}
	for (const { id } of await read("select id from auth.users where email like '%.' || $1 || '@example.com'", [mark])) await boss.auth.admin.deleteUser(id);
	const left = [];
	for (const t of tables) {
		const now = await picture(t), was = new Set(before.get(t).map((r) => r.id + r.h));
		if (now.length !== was.size || now.some((r) => !was.has(r.id + r.h))) left.push(t + ' (' + was.size + ' para ' + now.length + ')');
	}
	const { a, b, n } = await people();
	console.log(left.length || a || b || n ? 'SOBROU: ' + left.join(', ') + '; contas ' + a + '/' + b + '; arquivos ' + n : 'LIMPO: o projeto voltou ao que era');
	await pool.end();
	console.log(results.filter(Boolean).length + ' de ' + results.length);
	if (results.includes(false)) process.exitCode = 1;
}
