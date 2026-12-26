/** Signing up, who may change what, the records of the administration, the files and the assistant. */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { startServer } from './server.mjs';

const mails = [];
const post = createServer(async (request, response) => { let text = ''; for await (const part of request) text += part; mails.push(JSON.parse(text)); response.writeHead(200).end('{}'); });
await new Promise((done) => post.listen(0, '127.0.0.1', done));

const server = await startServer({ BUILDER_MAILER_API_URL: 'http://127.0.0.1:' + post.address().port, BUILDER_MAILER_API_KEY: 'x', BUILDER_MAILER_SENDER_ADDRESS: 'x@example.test' });
const { web, supabase, api, person, list, save, patch, signIn, password, rows, browser } = server;
let checks = 0;
const equal = (got, want, text) => { checks++; assert.deepEqual(got, want, text); };
const ok = (value, text) => { checks++; assert(value, text); };
const PIXEL = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6kYAAAAASUVORK5CYII=', 'base64');
const photo = (type = 'image/png', bytes = PIXEL) => new File([bytes], 'Minha fotó.png', { type });
const form = (fields) => { const data = new FormData(); for (const [k, v] of Object.entries(fields)) for (const one of [].concat(v)) data.append(k, one); return data; };
async function call(path, { token, body, method = body ? 'POST' : 'GET', status = 200 } = {}) {
	const r = await fetch(web + path, { method, headers: { ...(token && { authorization: 'Bearer ' + token }), ...(body && !(body instanceof FormData) && { 'content-type': 'application/json' }) }, body: body instanceof FormData ? body : body && JSON.stringify(body) });
	const answer = await r.json();
	equal(r.status, status, method + ' ' + path + ' ' + JSON.stringify(answer));
	return answer;
}
const fileOf = (path) => fetch(supabase.url + '/storage/v1/object/public/fotos/' + path).then((r) => r.status);

try {
	// ---- Signing up
	const lia = { name: 'Lia Teste', email: 'Lia@Example.test', password };
	for (const [change, why] of [[{ avatar: undefined }, 'photo'], [{ password: '123' }, 'password'], [{ email: 'x' }, 'e-mail'], [{ name: ' ' }, 'name'], [{ signup_vehicle: 'Carro inventado' }, 'car']]) {
		const fields = { ...lia, avatar: photo(), ...change };
		if (!fields.avatar) delete fields.avatar;
		await call('/api/ev/signup', { body: form(fields), status: 400 });
		equal((await list('users')).length, 0, 'nobody stays without ' + why);
	}
	await call('/api/ev/signup', { body: form({ ...lia, avatar: photo('text/html') }), status: 400 });
	await call('/api/ev/signup', { body: form({ ...lia, avatar: photo(), role: 'admin', verified: 'true', company: 'x' }) });
	const [row] = await list('users');
	equal([row.email, row.role, row.verified, row.company], ['lia@example.test', 'driver', false, ''], 'nobody chooses their own role');
	equal(await fileOf('users/' + row.id + '/' + row.avatar), 200, 'the photo opens');
	await call('/api/ev/signup', { body: form({ ...lia, avatar: photo() }), status: 400 });
	const token = await signIn('lia@example.test');

	// ---- The profile
	const first = row.avatar;
	const changed = await call('/api/ev/profile', { token, body: form({ name: ' Lia Nova ', role: 'admin', verified: 'true', email: 'outra@example.test', avatar: photo() }) });
	equal([changed.name, changed.role, changed.verified, changed.email], ['Lia Nova', 'driver', false, 'lia@example.test'], 'only what is theirs');
	equal([await fileOf('users/' + row.id + '/' + first), await fileOf('users/' + row.id + '/' + changed.avatar)], [400, 200], 'the old photo leaves');
	await call('/api/ev/profile', { body: form({ name: 'x' }), status: 401 });
	const direct = await browser().from('users').update({ role: 'admin' }).eq('id', row.id);
	ok(direct.error, 'the browser writes nothing by itself');

	// ---- The e-mail
	const mailTo = async (email, type) => { for (let i = 0; i < 40; i++) { const found = mails.find((m) => JSON.stringify(m.to).includes(email) && m.content.html.includes('tipo=' + type)); if (found) return found; await new Promise((done) => setTimeout(done, 50)); } return null; };
	ok(await mailTo('lia@example.test', 'magiclink'), 'the confirmation goes by itself after signing up');
	equal((await call('/api/ev/session', { token, method: 'POST' })).user.verified, false, 'a password does not confirm the e-mail');
	await call('/api/ev/recover', { body: { email: 'ninguem@example.test' } });
	await call('/api/ev/recover', { body: { email: 'x' }, status: 400 });
	await call('/api/ev/recover', { body: { email: 'lia@example.test' } });
	ok(await mailTo('lia@example.test', 'recovery'), 'the new password goes by e-mail');
	ok(!(await mailTo('ninguem@example.test', 'recovery')), 'and nobody else receives anything');
	const stolen = await person('trocado', 'driver', { verified: false });
	const { user: auth } = (await browser().auth.verifyOtp({ token_hash: await api.accounts.link('trocado@example.test', 'magiclink'), type: 'magiclink' })).data;
	equal((await api.run('session', { uid: auth.id, email: 'invasor@example.test', name: '', proof: 'link' })).user.verified, false, 'the link has to be of the e-mail of the account');
	equal((await api.run('session', { uid: auth.id, email: 'trocado@example.test', name: '', proof: 'link' })).user.id, stolen.id);

	// ---- Google
	const google = async (email, name) => {
		supabase.state.google = { email, name };
		const store = new Map();
		const visitor = (await import('@supabase/supabase-js')).createClient(supabase.url, supabase.env.SUPABASE_PUBLISHABLE_KEY, { auth: { flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false, storage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) } } });
		const { data } = await visitor.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: web + '/login', skipBrowserRedirect: true } });
		const back = await fetch(data.url, { redirect: 'manual' });
		const { data: opened, error } = await visitor.auth.exchangeCodeForSession(new URL(back.headers.get('location')).searchParams.get('code'));
		if (error) throw error;
		return opened.session.access_token;
	};
	const arrived = await call('/api/ev/session', { token: await google('nova@example.test', 'Nova Pessoa'), method: 'POST' });
	equal([arrived.fresh, arrived.user.role, arrived.user.verified, arrived.user.public_profile], [true, 'driver', true, false]);
	equal((await call('/api/ev/session', { token: await google('nova@example.test', 'Nova Pessoa'), method: 'POST' })).fresh, false, 'the second time is only an entrance');
	equal((await call('/api/ev/session', { token: await google('lia@example.test', 'Lia'), method: 'POST' })).user.verified, true, 'Google proves the e-mail');
	await assert.rejects(signIn('lia@example.test'), 'and the password of whoever signed up before stops working');

	// ---- The administration
	const admin = await person('gestao', 'admin'), operator = await person('rede', 'operator'), driver = await person('dora');
	for (const who of [operator, driver]) for (const table of ['map_stations', 'station_operators', 'vehicle_models', 'ocpi_connections']) await call('/api/ev/records/' + table, { token: who.token, body: { name: 'x' }, status: 403 });
	await call('/api/ev/records/users', { token: admin.token, body: { role: 'admin' }, status: 404 });
	await call('/api/ev/records/station_operators', { body: { name: 'x' }, status: 401 });
	const brand = await call('/api/ev/records/station_operators', { token: admin.token, body: form({ name: 'Rede Um', status: 'active', logo: photo() }) });
	equal(await fileOf('station_operators/' + brand.id + '/' + brand.logo), 200);
	const place = await call('/api/ev/records/map_stations', { token: admin.token, body: form({ name: 'Posto', latitude: '-23.5', longitude: '-46.6', station_operator: brand.id, published: 'true', photos: [photo(), photo()] }) });
	equal([place.photos.length, place.latitude, place.published], [2, -23.5, true]);
	const kept = await call('/api/ev/records/map_stations/' + place.id, { token: admin.token, method: 'PATCH', body: form({ photos: place.photos[1] }) });
	equal([kept.photos, await fileOf('map_stations/' + place.id + '/' + place.photos[0])], [[place.photos[1]], 400], 'the photo that was taken out leaves');
	equal((await rows('map_stations')).items.some((s) => s.id === place.id), true, 'a visitor sees the map');
	await call('/api/ev/records/map_stations/' + place.id, { token: admin.token, method: 'DELETE' });
	equal((await list('map_stations', 'id = "' + place.id + '"')).length, 0);

	// ---- The connections and their keys
	await call('/api/connections', { token: driver.token, body: { action: 'configure', payload: { name: 'Rede Um' } }, status: 403 });
	await call('/api/connections', { token: admin.token, body: { action: 'configure', payload: { name: 'Rede Um', base_url: 'http://127.0.0.1:9/a', token: 'chave-guardada', status: 'connected' } } });
	const all = await call('/api/ev/connections', { token: admin.token });
	const [link] = all;
	equal([link.name, link.status, JSON.stringify(link).includes('chave-guardada')], ['Rede Um', 'not_configured', false], 'only counts as connected after the test');
	await call('/api/ev/connections', { token: operator.token, status: 403 });
	await call('/api/connections', { token: admin.token, body: { action: 'configure', id: link.id, payload: { name: 'Rede Um', base_url: 'http://127.0.0.1:9/a', token: '' } } });
	equal((await list('ocpi_connections'))[0].token, 'chave-guardada', 'an empty key keeps the saved one');
	await call('/api/connections', { token: admin.token, body: { action: 'configure', id: link.id, payload: { name: 'Rede Um', base_url: 'http://127.0.0.1:9/outro', token: '' } } });
	equal((await list('ocpi_connections'))[0].token, '', 'and never goes to another address');
	equal((await call('/api/connections', { token: admin.token, body: { action: 'test', id: link.id } })).ok, false);
	const open = await call('/api/connections');
	equal(open.find((c) => c.operator.id === brand.id).connection.status, 'error');
	ok(!JSON.stringify(open).includes('chave-guardada'), 'no key in the open list');

	// ---- The assistant and its pictures
	const other = await person('eva');
	await api.run('copilot_save', { user: driver.id, messages: [{ role: 'user', content: [{ type: 'text', text: 'Oi' }] }, { role: 'assistant', content: [] }] });
	equal((await api.run('copilot_history', { user: driver.id, limit: 10 })).map((m) => m.role), ['user', 'assistant'], 'in the order of the conversation');
	equal([(await rows('_integratedAiMessages', driver.token)).items.length, (await rows('_integratedAiMessages', other.token)).items.length], [2, 0]);
	const [picture] = await api.files.keep('copilot', driver.id, [photo()]);
	const sign = async (who) => {
		const visitor = browser();
		await visitor.auth.signInWithPassword({ email: who.key + '@example.test', password });
		return (await visitor.storage.from('copilot').createSignedUrl('copilot/' + driver.id + '/' + picture, 60)).data?.signedUrl;
	};
	equal([(await fetch(await sign(driver))).status, await sign(other)], [200, undefined], 'each person opens only their own pictures');
	await call('/api/ev/copilot', { token: other.token, method: 'DELETE' });
	equal((await list('_integratedAiMessages')).length, 2);
	await call('/api/ev/copilot', { token: driver.token, method: 'DELETE' });
	equal((await list('_integratedAiMessages')).length, 0);

	// ---- A company asks to join
	await call('/api/ev/company-request', { body: { name: 'Rede Nova', operator_name: 'Rui', email: 'rui@example.test', password, document: '1' } });
	const rui = (await list('users', 'email = "rui@example.test"'))[0];
	equal([rui.role, (await list('companies', 'id = "' + rui.company + '"'))[0].status], ['operator', 'pending']);
	ok(await mailTo('rui@example.test', 'magiclink'), 'the company receives the confirmation too');
	await call('/api/ev/company-request', { body: { name: 'Outra', operator_name: 'Rui', email: 'rui2@example.test', password, document: '1' }, status: 400 });
	equal((await list('users', 'email = "rui2@example.test"')).length, 0, 'and the account of a refused request is taken back');
	await assert.rejects(signIn('rui2@example.test'));
	console.log('CONTAS OK · ' + checks + ' conferências');
} catch (error) {
	console.error(error);
	console.error(server.logs.slice(-6));
	process.exitCode = 1;
} finally { post.close(); await server.close(); }
