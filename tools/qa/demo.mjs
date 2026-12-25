/**
 * Local demonstration with its own database, kept in .cache/demo. It never touches the daily one.
 * First run fills it with fictitious networks, shops and people. `--reset` starts over.
 * The accesses are written to .cache/demo/acessos.txt, which git ignores.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pocketBase = join(root, 'apps', 'pocketbase');
const folder = join(root, '.cache', 'demo');
const host = '127.0.0.1';
const apiPort = process.env.DEMO_API_PORT || '18100';
const webPort = process.env.DEMO_WEB_PORT || '13010';
const api = 'http://' + host + ':' + apiPort;
const web = 'http://' + host + ':' + webPort;
if (process.argv.includes('--reset')) rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

const secretFile = join(folder, 'segredos.json');
const fresh = !existsSync(secretFile);
const secrets = fresh ? { root: randomBytes(24).toString('hex'), password: 'demo-' + randomBytes(5).toString('hex') } : JSON.parse(readFileSync(secretFile, 'utf8'));
if (fresh) writeFileSync(secretFile, JSON.stringify(secrets));

const minimal = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(key)));
const children = [];
function start(command, args, options) {
	const child = spawn(command, args, { windowsHide: true, stdio: 'inherit', ...options });
	children.push(child);
	child.once('exit', () => stop(1));
}
let stopping = false;
function stop(code) {
	if (stopping) return;
	stopping = true;
	for (const child of children) if (child.exitCode === null) child.kill();
	process.exitCode = code;
}
process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
async function waitFor(url) {
	for (let i = 0; i < 150 && !stopping; i++) {
		if (await fetch(url).then((r) => r.ok, () => false)) return;
		await delay(200);
	}
	throw Error('Sem resposta em ' + url);
}

start(process.env.POCKETBASE_BIN || join(pocketBase, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'), [
	'serve', '--http=' + host + ':' + apiPort, '--dir=' + join(folder, 'pb_data'),
	'--migrationsDir=' + join(pocketBase, 'pb_migrations'), '--hooksDir=' + join(pocketBase, 'pb_hooks'), '--automigrate=false',
], { cwd: folder, env: { ...minimal, PB_SUPERUSER_EMAIL: 'demo-root@example.invalid', PB_SUPERUSER_PASSWORD: secrets.root, FLASHUB_LOG_TARGET: 'database' } });

const people = {
	admin: ['Gestão Flashub', 'admin@demo.test'],
	operator: ['Rede Violeta', 'operadora@demo.test'],
	owner: ['Café da Alameda', 'loja@demo.test'],
	cashier: ['Caixa do Café', 'caixa@demo.test'],
	driver: ['Motorista Teste', 'motorista@demo.test'],
};
/** Someone who has just signed up: no car, no program, no recharge and no points. */
const newcomer = ['Motorista Novo', 'novo@demo.test'];

const request = async (path, { token, body, method = body ? 'POST' : 'GET' } = {}) => {
	const response = await fetch(api + path, { method, headers: { ...(!(body instanceof FormData) && { 'content-type': 'application/json' }), ...(token && { authorization: token }) }, body: body instanceof FormData ? body : body && JSON.stringify(body) });
	const result = await response.json().catch(() => ({}));
	if (!response.ok) throw Error(path + ' ' + (body?.action || '') + ': ' + response.status + ' ' + result.message + ' ' + JSON.stringify(result.data || {}));
	return result;
};
const signIn = async (identity, password, collection = 'users') => (await request('/api/collections/' + collection + '/auth-with-password', { body: { identity, password } })).token;
const userForm = (fields) => {
	const form = new FormData();
	// Drivers need a picture to sign up: a plain green square will do.
	if (fields.role === 'driver') form.append('avatar', new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6kYAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' }), 'foto.png');
	for (const [field, value] of Object.entries({ verified: true, password: secrets.password, passwordConfirm: secrets.password, ...fields })) form.append(field, String(value));
	return form;
};
const asRoot = () => signIn('demo-root@example.invalid', secrets.root, '_superusers');

/** Also reaches demonstrations created before this access existed. */
async function welcome() {
	const token = await asRoot();
	const [name, email] = newcomer;
	const found = await request('/api/collections/users/records?filter=' + encodeURIComponent('email = "' + email + '"'), { token });
	if (!found.totalItems) await request('/api/collections/users/records', { token, body: userForm({ name, email, role: 'driver' }) });
}

async function seed() {
	const superuser = await asRoot();
	const save = (collection, body) => request('/api/collections/' + collection + '/records', { token: superuser, body });
	const patch = (collection, id, body) => request('/api/collections/' + collection + '/records/' + id, { token: superuser, body, method: 'PATCH' });
	const list = async (collection, filter) => (await request('/api/collections/' + collection + '/records?perPage=200&filter=' + encodeURIComponent(filter), { token: superuser })).items;
	const action = (token, name, body = {}) => request('/api/ev/action', { token, body: { action: name, ...body } });
	const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();

	const brand = await save('station_operators', { name: 'Rede Violeta', status: 'active', color: '#6340b8', description: 'Rede fictícia para demonstração.' });
	const company = await save('companies', { name: 'Rede Violeta', status: 'active', station_operator: brand.id });
	const users = {};
	for (const [key, [name, email]] of Object.entries(people)) {
		const role = { owner: 'merchant', cashier: 'merchant' }[key] || key;
		users[key] = await save('users', userForm({ name, email, role, ...(key === 'operator' && { company: company.id }) }));
	}
	const token = {};
	for (const key of Object.keys(people)) token[key] = await signIn(people[key][1], secrets.password);

	await action(token.driver, 'vehicle_save', { brand: 'BYD', model: 'Dolphin', body: 'hatch', color: '#3f6b1f' });
	await save('programs', { company: company.id, scope: 'operator', name: 'Rede Violeta', status: 'active', points_per_kwh: 2 });
	await action(token.operator, 'program_save', { name: 'Rede Violeta', points_per_kwh: 2, validity_days: 365, referral_points: 50 });
	const [network] = await list('programs', 'company = "' + company.id + '"');
	const [general] = await list('programs', 'scope = "general" && status = "active"');
	for (const program of [network, general]) await action(token.driver, 'program_join', { program: program.id });
	const units = [];
	for (const name of ['Alameda', 'Hospital', 'Shopping']) units.push((await action(token.operator, 'record_save', { collection: 'units', name, status: 'active' })).id);
	const stations = [];
	for (const [i, name] of ['Alameda', 'Hospital', 'Shopping'].entries())
		stations.push((await save('map_stations', { name, latitude: -23.561 + i * 0.006, longitude: -46.656 + i * 0.005, city: 'São Paulo', state: 'SP', address: 'Endereço fictício, ' + (i + 1), published: true, station_operator: brand.id, operator_name: brand.name, operator_color: brand.color, power_kw: 60, technology: 'DC', connector: 'CCS2', num_connectors: 2 })).id);

	// The network's card: nine of ten recharges
	const card = await action(token.operator, 'loyalty_save', { total: 10, kind: 'free', value: 30, days: 30, cost: 45 });
	await patch('loyalty_cards', card.id, { since: ago(60) });
	await action(token.operator, 'import_sessions', { rows: Array.from({ length: 9 }, (_, i) => ({ external_id: 'demo-' + i, driver_id: people.driver[1], unit: units[i % 3], occurred: ago(45 - i * 5), status: 'confirmed', kwh: 18 + ((i * 7) % 19), amount: 40 + i * 3 })) });

	// The shops: one card on its way and one finished
	const shops = [];
	for (const [name, station, total, visits, product] of [['Café da Alameda', stations[0], 10, 7, 'Combo café e lanche'], ['Padaria da Praça', stations[2], 5, 5, 'Pão na chapa']]) {
		const merchant = (await action(token.admin, 'merchant_save', { name, station, address: 'Térreo, loja 2', active: true })).id;
		shops.push(merchant);
		const grant = await save('hub_merchant_staff', { merchant, user: users.owner.id, active: true });
		await action(token.admin, 'merchant_access', { merchant, id: grant.id, active: true, owner: true });
		const saved = await action(token.owner, 'loyalty_save', { merchant, total, kind: 'product', name: product, days: 30, cost: 9 });
		for (let i = 0; i < visits; i++) {
			const { code } = await action(token.driver, 'loyalty_pass');
			await action(token.owner, 'merchant_stamp', { merchant, code });
			// One visit a day: the ones already made move to earlier days.
			const today = (await list('loyalty_stamps', 'key ~ "shop:' + saved.id + '"'))[0];
			await patch('loyalty_stamps', today.id, { key: 'demo:' + today.id, at: ago((visits - i) * 3) });
		}
	}
	await save('hub_merchant_staff', { merchant: shops[0], user: users.cashier.id, active: true });
	await action(token.admin, 'offer_save', { station: stations[0], merchant: shops[0], program: general.id, name: '30% no combo', description: 'Café com lanche', until: ago(-60).slice(0, 10), terms: 'Um por pessoa, no balcão.', theme: 'sun', points: 60, cost: 6, stock: 40 });
	await action(token.admin, 'offer_save', { station: stations[2], merchant: shops[1], program: network.id, name: 'Almoço com sobremesa', description: 'Prato do dia', until: ago(-60).slice(0, 10), terms: 'De segunda a sexta.', theme: 'lime', points: 900, cost: 20, stock: 20 });
}

try {
	await waitFor(api + '/api/health');
	const ready = join(folder, 'pronto');
	if (!existsSync(ready)) {
		await seed();
		writeFileSync(ready, new Date().toISOString());
	}
	await welcome();
	writeFileSync(join(folder, 'acessos.txt'), [
		'Demonstração do Flashub: ' + web + '/login', 'Senha de todos os acessos: ' + secrets.password, '',
		'Motorista com pontos: ' + people.driver[1], 'Motorista novo, sem nada: ' + newcomer[1], 'Operadora: ' + people.operator[1], 'Responsável pela loja: ' + people.owner[1], 'Caixa: ' + people.cashier[1], 'Administração: ' + people.admin[1], '',
	].join('\r\n'));
	start(process.execPath, ['server.ts'], { cwd: join(root, 'apps', 'web'), env: { ...minimal, NODE_ENV: 'production', FLASHUB_LOCAL_MODELS: '1', HOST: host, PORT: webPort, POCKETBASE_URL: api } });
	await waitFor(web + '/hcgi/platform/api/health');
	console.log('DEMONSTRAÇÃO PRONTA · ' + web + '/login · acessos em .cache/demo/acessos.txt');
} catch (error) {
	console.error('FALHA NA DEMONSTRAÇÃO · ' + error.message);
	stop(1);
}
