/**
 * Local demonstration with its own database, kept in .cache/demo. It never touches the daily one.
 * First run fills it with fictitious networks, shops and people. `--reset` starts over.
 * The accesses are written to .cache/demo/acessos.txt, which git ignores.
 */
import { crc32, deflateSync } from 'node:zlib';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { startNetworks } from './demo-networks.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pocketBase = join(root, 'apps', 'pocketbase');
const folder = join(root, '.cache', 'demo');
const host = '127.0.0.1';
const apiPort = process.env.DEMO_API_PORT || '18100';
const webPort = process.env.DEMO_WEB_PORT || '13010';
const api = 'http://' + host + ':' + apiPort;
const web = 'http://' + host + ':' + webPort;
const networkPort = Number(process.env.DEMO_NETWORK_PORT || 18101);
if (process.argv.includes('--reset')) rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

const secretFile = join(folder, 'segredos.json');
const fresh = !existsSync(secretFile);
const secrets = fresh ? { root: randomBytes(24).toString('hex'), password: 'demo-' + randomBytes(5).toString('hex') } : JSON.parse(readFileSync(secretFile, 'utf8'));
// Older demonstrations do not have the key that protects the keys of the networks.
const complete = !!secrets.keys;
secrets.keys ||= randomBytes(16).toString('hex');
if (fresh || !complete) writeFileSync(secretFile, JSON.stringify(secrets));

const minimal = Object.fromEntries(Object.entries(process.env).filter(([key]) => /^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(key)));
const children = [];
function start(command, args, options) {
	const child = spawn(command, args, { windowsHide: true, stdio: 'inherit', ...options });
	children.push(child);
	child.once('exit', () => stop(1));
}
let stopping = false;
let networks;
function stop(code) {
	if (stopping) return;
	stopping = true;
	for (const child of children) if (child.exitCode === null) child.kill();
	void networks?.close();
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

// Tables still waiting for approval live apart, so the daily database does not apply them when it starts.
const migrations = join(folder, 'pb_migrations');
rmSync(migrations, { recursive: true, force: true });
for (const source of ['pb_migrations', 'pb_migrations_pending']) if (existsSync(join(pocketBase, source))) cpSync(join(pocketBase, source), migrations, { recursive: true });
start(process.env.POCKETBASE_BIN || join(pocketBase, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'), [
	'serve', '--http=' + host + ':' + apiPort, '--dir=' + join(folder, 'pb_data'),
	'--migrationsDir=' + migrations, '--hooksDir=' + join(pocketBase, 'pb_hooks'), '--automigrate=false',
], { cwd: folder, env: { ...minimal, PB_SUPERUSER_EMAIL: 'demo-root@example.invalid', PB_SUPERUSER_PASSWORD: secrets.root, FLASHUB_LOG_TARGET: 'database', FLASHUB_KEYS_SECRET: secrets.keys, FLASHUB_OCPI_LOCAL: '1', FLASHUB_OCPI_URL: api,
	// E-mails stop in the page of the pretend networks.
	BUILDER_MAILER_API_URL: 'http://' + host + ':' + networkPort, BUILDER_MAILER_API_KEY: 'demo', BUILDER_MAILER_SENDER_ADDRESS: 'demo@example.invalid' } });

const people = {
	admin: ['Gestão Flashub', 'admin@demo.test'],
	operator: ['Rede Violeta', 'operadora@demo.test'],
	owner: ['Café da Alameda', 'loja@demo.test'],
	cashier: ['Caixa do Café', 'caixa@demo.test'],
	driver: ['Motorista Teste', 'motorista@demo.test'],
};
/** Someone who has just signed up: no car, no program, no recharge and no points. */
const newcomer = ['Motorista Novo', 'novo@demo.test'];

/** Fictitious drivers for the ranking: car, kWh in the last 30 days, kWh in the 30 before and whether the name shows. */
const crowd = [
	['Bianca Rocha', 'BYD Dolphin', 212, 150, true], ['Rafael Nunes', 'GWM Ora 03', 187, 196, true], ['Lívia Prado', 'BYD Seal', 163, 120, true],
	['Otávio Reis', 'BYD Dolphin Mini', 139, 160, true], ['Camila Duarte', 'GWM Ora 5', 118, 90, false], ['Hugo Teles', 'BYD Dolphin', 84, 102, true],
	['Marina Lopes', 'BYD Dolphin Mini', 57, 0, true], ['Sérgio Matos', 'BYD Song Plus', 174, 130, true], ['Paula Freire', 'GWM Haval H6', 156, 171, true],
	['Diego Ramos', 'BYD King', 128, 110, true], ['Nina Castro', 'BYD Song Pro', 109, 60, true], ['Caio Moura', 'BYD Atto 2', 93, 99, false],
	['Vera Pinto', 'GWM Haval H6', 71, 80, true], ['Igor Sales', 'BYD Song Plus', 46, 0, true],
];

const request = async (path, { token, body, method = body ? 'POST' : 'GET' } = {}) => {
	const response = await fetch(api + path, { method, headers: { ...(!(body instanceof FormData) && { 'content-type': 'application/json' }), ...(token && { authorization: token }) }, body: body instanceof FormData ? body : body && JSON.stringify(body) });
	const result = await response.json().catch(() => ({}));
	if (!response.ok) throw Error(path + ' ' + (body?.action || '') + ': ' + response.status + ' ' + result.message + ' ' + JSON.stringify(result.data || {}));
	return result;
};
const signIn = async (identity, password, collection = 'users') => (await request('/api/collections/' + collection + '/auth-with-password', { body: { identity, password } })).token;
/** A plain portrait, light figure on green, drawn here so no photo of anybody is needed. */
const portrait = () => {
	const size = 128;
	const rows = Array.from({ length: size }, (_, y) => [0, ...Array.from({ length: size }, (_, x) => {
		const figure = Math.hypot(x - 64, y - 48) < 24 || Math.hypot(x - 64, (y - 128) * 0.95) < 46;
		return figure ? [228, 242, 189] : [53, 89, 28];
	}).flat()]).flat();
	const chunk = (type, data) => {
		const body = Buffer.concat([Buffer.from(type), data]);
		const length = Buffer.alloc(4), sum = Buffer.alloc(4);
		length.writeUInt32BE(data.length);
		sum.writeUInt32BE(crc32(body));
		return Buffer.concat([length, body, sum]);
	};
	const header = Buffer.from([0, 0, 0, size, 0, 0, 0, size, 8, 2, 0, 0, 0]);
	return new Blob([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from(rows))), chunk('IEND', Buffer.alloc(0))], { type: 'image/png' });
};
const userForm = (fields) => {
	const form = new FormData();
	// Drivers need a picture to sign up.
	if (fields.role === 'driver') form.append('avatar', portrait(), 'pessoa.png');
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

/** Fills the ranking and the contests. Runs on every start and only adds what is missing. */
async function gather() {
	const token = await asRoot();
	const list = async (collection, filter) => (await request('/api/collections/' + collection + '/records?perPage=200&filter=' + encodeURIComponent(filter), { token })).items;
	const save = (collection, body) => request('/api/collections/' + collection + '/records', { token, body });
	const ago = (days) => new Date(Date.now() - days * 864e5).toISOString();
	const [company] = await list('companies', 'name = "Rede Violeta"');
	const units = await list('units', 'company = "' + company.id + '"');
	const before = new Set((await list('users', 'email ~ "ranking"')).map((u) => u.email));
	for (const [i, [name, vehicle, now, earlier, shows]] of crowd.entries()) {
		const email = 'ranking' + (i + 1) + '@demo.test';
		if (before.has(email)) continue;
		const user = await save('users', userForm({ name: name + ' · Demo', email, role: 'driver' }));
		// Every account starts private, so showing the name is a second step.
		if (shows) await request('/api/collections/users/records/' + user.id, { method: 'PATCH', token, body: { public_profile: true } });
		const driver = await save('drivers', { user: user.id, name: user.name, company: company.id });
		const charge = (total, from, times) => Promise.all(Array.from({ length: times }, (_, j) => save('sessions', {
			rank_vehicle: vehicle, company: company.id, external_id: 'rank-' + i + '-' + from + '-' + j, driver: driver.id, unit: units[(i + j) % units.length].id,
			occurred: ago(from + j * (26 / times) + i * 0.07), status: 'confirmed', kwh: Math.round((total / times) * 10) / 10, amount: Math.round((total / times) * 2),
		})));
		await charge(now, 1, 4 + (i % 3));
		if (earlier) await charge(earlier, 32, 4);
	}
	// Older demonstrations have a blank picture.
	for (const user of await list('users', 'avatar ~ "foto_"')) {
		const form = new FormData();
		form.append('avatar', portrait(), 'pessoa.png');
		await request('/api/collections/users/records/' + user.id, { method: 'PATCH', token, body: form });
	}
	// One redemption by the test driver, so the statement shows points going out too.
	const [driver] = await list('users', 'email = "' + people.driver[1] + '"');
	if (!(await list('redemptions', 'user = "' + driver.id + '"')).length) {
		const [reward] = await list('rewards', 'name ~ "30% no combo"');
		const [wallet] = await list('wallets', 'user = "' + driver.id + '" && program = "' + reward?.program + '"');
		const mine = await signIn(people.driver[1], secrets.password);
		if (wallet?.balance >= reward.points_cost) await request('/api/ev/action', { token: mine, body: { action: 'redeem', reward: reward.id, wallet: wallet.id, key: 'demonstracao', station: reward.station_id, points: reward.points_cost } });
	}
	await compete({ token, list, save, ago, company });
	await invite({ token, list, save, ago, company, units });
	// Real networks, only by name: none of them sends recharges to Flashub yet.
	for (const [name, color] of [['Isofen Mobi', '#06b6d4'], ['Shell Recharge', '#facc15'], ['Tupi', '#e11d2a'], ['Turbo Station', '#16a34a'], ['YellotMob', '#7c3aed']])
		if (!(await list('station_operators', 'name = "' + name + '"')).length) await save('station_operators', { name, status: 'active', color });
	await networks.connect({
		request, list, save, driverEmail: people.driver[1], newcomerEmail: newcomer[1],
		admin: await signIn(people.admin[1], secrets.password), driver: await signIn(people.driver[1], secrets.password),
	});
}

/** Friends of the test driver, one in each step: signed up, recharged and out of time. */
async function invite({ token, list, ago, company, units }) {
	const act = (who, action, body = {}) => request('/api/ev/action', { token: who, body: { action, ...body } });
	const mine = await signIn(people.driver[1], secrets.password);
	const { installed, code } = await act(mine, 'invite_status');
	if (!installed) return;
	for (const [i, name] of ['Ana Lima', 'Bruno Sá', 'Célia Moraes'].entries()) {
		const email = 'amigo' + (i + 1) + '@demo.test';
		if ((await list('users', 'email = "' + email + '"')).length) continue;
		const user = await request('/api/collections/users/records', { token, body: userForm({ name: name + ' · Demo', email, role: 'driver' }) });
		const friend = await signIn(email, secrets.password);
		await act(friend, 'invite_join', { code });
		const [row] = await list('invites', 'guest = "' + user.id + '"');
		if (i === 2) await request('/api/collections/invites/records/' + row.id, { method: 'PATCH', token, body: { until: ago(1) } });
		if (i !== 1) continue;
		await act(friend, 'vehicle_save', { brand: 'BYD', model: 'Dolphin Mini', body: 'hatch', color: '#d9e2dc' });
		const [program] = await list('programs', 'company = "' + company.id + '" && scope = "operator"');
		await act(friend, 'program_join', { program: program.id });
		await delay(1100);
		await act(await signIn(people.operator[1], secrets.password), 'import_sessions', { rows: [{ external_id: 'demo-convite', driver_id: email, unit: units[0].id, occurred: new Date().toISOString(), status: 'confirmed', kwh: 21.4, amount: 44 }] });
	}
}

/** Fictitious contests: one of each situation a driver can find. */
async function compete({ token, list, save, ago, company }) {
	const note = 'Disputa fictícia, só para demonstração. Ninguém recebe prêmio.';
	const change = (collection, id, body) => request('/api/collections/' + collection + '/records/' + id, { method: 'PATCH', token, body });
	const read = (p) => (typeof p.rules === 'string' ? JSON.parse(p.rules) : p.rules);
	const contests = await list('ranking_prizes', 'id != ""');
	const find = (title) => contests.find((p) => read(p).title === title);
	const month = (iso, n) => { const d = new Date(iso); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString(); };
	const rules = (title, start, end, more) => JSON.stringify({ optin: true, title, drive: 'ev', start, end, metric: 'kwh', ties: ['charges', 'units'], cents: [50000, 30000, 15000], reward: 'cash', period: 'month', repeat: false, edition: 1, note, ...more });
	const crew = {};
	for (const [i, [, vehicle]] of crowd.entries()) (crew[/King|Song|Atto|Haval/.test(vehicle) ? 'hybrid' : 'ev'] ??= []).push('ranking' + (i + 1) + '@demo.test');
	const enter = async (contest, emails, joined) => {
		for (const email of emails) {
			const [user] = await list('users', 'email = "' + email + '"');
			await save('contest_entries', { prize: contest.id, user: user.id, joined, left: '' });
		}
	};

	// The two that come with the platform, still untouched.
	for (const [title, drive] of [['Copa Elétricos', 'ev'], ['Copa Híbridos', 'hybrid']]) {
		const cup = find(title);
		if (!cup || cup.published || read(cup).cents.length) continue;
		const start = ago(21);
		await change('ranking_prizes', cup.id, { rules: rules(title, start, month(start, 1), { drive, repeat: true }), published: true, series: cup.id });
		await enter(cup, crew[drive], start);
	}
	// The network of the test driver, who is right behind the prize.
	if (!find('Desafio Violeta')) {
		const start = ago(31.5);
		const contest = await save('ranking_prizes', { version: 1, published: true, company: company.id, rules: rules('Desafio Violeta', start, month(start, 3), { cents: [60000, 40000, 20000], reward: 'credit', period: 'quarter' }) });
		await enter(contest, [...crew.ev, people.driver[1]], start);
	}
	// Already over, with the result confirmed by the network and one prize still to pay.
	if (!find('Copa de novembro')) {
		const start = ago(58);
		const contest = await save('ranking_prizes', { version: 1, published: true, company: company.id, rules: rules('Copa de novembro', start, ago(31.6), { cents: [40000, 20000, 10000], period: 'custom' }) });
		await enter(contest, [...crew.ev, people.driver[1]], start);
		const operator = await signIn(people.operator[1], secrets.password);
		const act = (action, body) => request('/api/ev/action', { token: operator, body: { action, id: contest.id, ...body } });
		const { winners } = await act('contest_results');
		await act('contest_close', { seen: winners.map((w) => w.user) });
		for (const w of (await act('contest_results')).winners.slice(0, 2)) await act('contest_pay', { result: w.id });
	}
	// Another network, and one that has not started.
	let [aurora] = await list('companies', 'name = "Rede Aurora"');
	if (!aurora) {
		const brand = await save('station_operators', { name: 'Rede Aurora', status: 'active', color: '#c2502e', description: 'Rede fictícia para demonstração.' });
		aurora = await save('companies', { name: 'Rede Aurora', status: 'active', station_operator: brand.id });
	}
	if (!find('Volta Aurora')) {
		const start = ago(5);
		await save('ranking_prizes', { version: 1, published: true, company: aurora.id, rules: rules('Volta Aurora', start, month(start, 12), { cents: [250000, 150000, 100000], period: 'year' }) });
	}
	if (!find('Largada do ano')) {
		const start = ago(-8);
		await save('ranking_prizes', { version: 1, published: true, rules: rules('Largada do ano', start, month(start, 2), { cents: [30000, 20000, 10000, 5000, 5000], period: 'bimester' }) });
	}
	// From before people could choose: it counted everybody.
	const old = find('Desafio de fim de ano');
	if (old) await fetch(api + '/api/collections/ranking_prizes/records/' + old.id, { method: 'DELETE', headers: { authorization: token } });
	if (!find('Desafio da primavera')) await save('ranking_prizes', { version: 1, published: true, rules: JSON.stringify({ drive: 'ev', title: 'Desafio da primavera', start: ago(58), end: ago(34), metric: 'kwh', ties: ['charges'], cents: [50000, 30000, 15000], note }) });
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
	networks = await startNetworks({ folder, host, port: networkPort });
	await waitFor(api + '/api/health');
	const ready = join(folder, 'pronto');
	if (!existsSync(ready)) {
		await seed();
		writeFileSync(ready, new Date().toISOString());
	}
	await welcome();
	await gather();
	writeFileSync(join(folder, 'acessos.txt'), [
		'Demonstração do Flashub: ' + web + '/login', 'Senha de todos os acessos: ' + secrets.password, '',
		'Motorista com pontos: ' + people.driver[1], 'Motorista novo, sem nada: ' + newcomer[1], 'Operadora: ' + people.operator[1], 'Responsável pela loja: ' + people.owner[1], 'Caixa: ' + people.cashier[1], 'Administração: ' + people.admin[1], 'Painel da rede simulada: http://' + host + ':' + networkPort, 'Amigos convidados pelo motorista: amigo1@demo.test até amigo3@demo.test', 'Participantes do ranking: ranking1@demo.test até ranking' + crowd.length + '@demo.test', '',
	].join('\r\n'));
	start(process.execPath, ['server.ts'], { cwd: join(root, 'apps', 'web'), env: { ...minimal, NODE_ENV: 'production', FLASHUB_LOCAL_MODELS: '1', HOST: host, PORT: webPort, POCKETBASE_URL: api } });
	await waitFor(web + '/hcgi/platform/api/health');
	console.log('DEMONSTRAÇÃO PRONTA · ' + web + '/login · acessos em .cache/demo/acessos.txt');
} catch (error) {
	console.error('FALHA NA DEMONSTRAÇÃO · ' + error.message);
	stop(1);
}
