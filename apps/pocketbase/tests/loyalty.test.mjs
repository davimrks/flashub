import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'fm-loyalty-test-'));
const migrations = join(dir, 'pb_migrations');
const hooks = join(dir, 'hooks');
cpSync(join(root, 'pb_migrations'), migrations, { recursive: true });
cpSync(join(root, 'pb_hooks'), hooks, { recursive: true });

// The scenario runs inside PocketBase, against a disposable database.
function scenario(app) {
	// Migrations do not define the request errors that the hooks throw.
	for (const name of ['ForbiddenError', 'BadRequestError', 'NotFoundError']) globalThis[name] = class extends Error {};
	const lib = require(__hooks + '/ev-lib.js');
	const check = (value, message) => { if (!value) throw new Error(message); };
	const create = (name, fields) => {
		const row = new Record(app.findCollectionByNameOrId(name));
		Object.keys(fields).forEach((k) => row.set(k, fields[k]));
		app.save(row);
		return row;
	};
	const user = (id, role) => create('users', { name: id + ' Teste', email: id + '@example.test', password: $security.randomString(22), role, verified: true });
	const call = (who, action, data = {}) => lib.execute(app, who, action, data);
	const denied = (fn, message) => {
		let error = '';
		try { fn(); } catch (e) { error = String(e); }
		check(error, 'should be refused: ' + message);
		check(!/TypeError|ReferenceError/.test(error), message + ' broke: ' + error);
	};
	const get = (name, id) => app.findRecordById(name, id);
	const patch = (row, fields) => { Object.keys(fields).forEach((k) => row.set(k, fields[k])); app.save(row); };

	const admin = user('gestao', 'admin');
	const ana = user('ana', 'driver');
	const bia = user('bia', 'driver');
	const alpha = create('companies', { name: 'Alpha', status: 'active' });
	const beta = create('companies', { name: 'Beta', status: 'active' });
	const operator = user('rede', 'operator');
	patch(operator, { company: alpha.id });
	const rival = user('rival', 'operator');
	patch(rival, { company: beta.id });
	const program = create('programs', { company: alpha.id, scope: 'operator', name: 'Alpha Pontos', status: 'active', points_per_kwh: 1 });
	const drivers = {};
	for (const u of [ana, bia]) drivers[u.id] = create('drivers', { user: u.id, name: u.id, company: alpha.id });
	let serial = 0;
	const charge = (who, extra = {}) => {
		const external_id = 'r' + ++serial;
		call(operator, 'import_sessions', { rows: [{ external_id, occurred: new Date().toISOString(), status: 'confirmed', driver_id: drivers[who.id].id, kwh: 10, amount: 10, ...extra }] });
		return app.findFirstRecordByFilter('sessions', 'external_id = {:e}', { e: external_id });
	};
	const network = (who) => call(who, 'loyalty_list').cards.find((c) => c.owner === 'network');
	const prizes = (who) => call(who, 'loyalty_list').prizes;
	const rules = { total: 5, kind: 'free', value: 30, days: 30, cost: 25 };

	// Publishing
	charge(ana);
	check(!network(ana), 'no card before it is published');
	denied(() => call(ana, 'loyalty_save', rules), 'driver saving a card');
	denied(() => call(operator, 'loyalty_save', { ...rules, total: 4 }), 'four stamps');
	denied(() => call(operator, 'loyalty_save', { ...rules, total: 13 }), 'thirteen stamps');
	denied(() => call(operator, 'loyalty_save', { ...rules, kind: 'product', name: 'Café' }), 'shop prize in a network');
	denied(() => call(operator, 'loyalty_save', { ...rules, kind: 'discount', value: 101 }), 'discount over 100%');
	denied(() => call(rival, 'loyalty_save', { ...rules, kind: 'points', value: 50 }), 'points without a program');
	call(operator, 'loyalty_save', rules);
	check(call(operator, 'loyalty_manage').card.prize.label === 'Recarga grátis de até 30 kWh', 'prize label');
	check(network(ana).done === 0, 'earlier recharges do not count');

	// Stamps from recharges
	const first = charge(ana);
	charge(ana, { kwh: 0 });
	charge(ana, { status: 'cancelled' });
	charge(ana, { occurred: new Date(Date.now() - 86400000).toISOString() });
	check(network(ana).done === 1, 'only the confirmed recharge after publishing, got ' + network(ana).done);
	check(network(bia).done === 0, 'the card belongs to one driver');
	call(operator, 'cancel_session', { id: first.id });
	check(network(ana).done === 0, 'a cancelled recharge removes the stamp');
	call(operator, 'cancel_session', { id: first.id });

	// A new rule waits for the next card
	charge(ana);
	call(operator, 'loyalty_save', { ...rules, total: 6, kind: 'discount', value: 15 });
	check(network(ana).total === 5 && network(bia).total === 6, 'the started card keeps its rule');
	const run = [2, 3, 4].map(() => charge(ana));
	check(call(operator, 'loyalty_manage').stats.almost === 1, 'one recharge left');
	const fifth = charge(ana);
	let prize = prizes(ana)[0];
	check(prize.state === 'ready' && !prize.code && prize.prize.kind === 'free', 'ready without a code');
	check(network(ana).done === 0 && network(ana).total === 6, 'the next card has the new rule');
	check(app.findRecordsByFilter('notifications', 'user = {:u} && title = "Cartão completo"', '', 0, 0, { u: ana.id }).length === 1, 'completion notice');

	// Cancelling after completion
	const sixth = charge(ana);
	call(operator, 'cancel_session', { id: run[0].id });
	check(prizes(ana)[0].state === 'ready' && network(ana).done === 0, 'the next stamp keeps the prize');
	call(operator, 'cancel_session', { id: fifth.id });
	check(!prizes(ana).length && network(ana).done === 4 && network(ana).total === 5, 'the card reopens');
	charge(ana);

	// Redeeming and using
	prize = prizes(ana)[0];
	denied(() => call(bia, 'loyalty_redeem', { id: prize.id }), 'someone else redeeming');
	denied(() => call(operator, 'loyalty_use', { id: prize.id }), 'using before the code exists');
	patch(ana, { verified: false });
	denied(() => call(ana, 'loyalty_redeem', { id: prize.id }), 'unverified e-mail');
	patch(ana, { verified: true });
	const { code } = call(ana, 'loyalty_redeem', { id: prize.id });
	check(/^EV-[A-Z0-9]{8}$/.test(code) && call(ana, 'loyalty_redeem', { id: prize.id }).code === code, 'one code per prize');
	denied(() => call(rival, 'loyalty_use', { id: prize.id }), 'another network using the prize');
	call(operator, 'loyalty_use', { id: prize.id });
	denied(() => call(operator, 'loyalty_use', { id: prize.id }), 'using twice');
	call(operator, 'cancel_session', { id: sixth.id });
	check(prizes(ana)[0].state === 'used', 'a used prize stays used');
	const managed = call(operator, 'loyalty_manage');
	check(managed.stats.used === 1 && managed.stats.cost === 25 && managed.prizes[0].driver === 'ana Teste', 'numbers of the network');

	// Validity
	for (let i = 0; i < 6; i++) charge(bia);
	const late = prizes(bia)[0];
	patch(get('loyalty_holders', late.id), { until: '2020-01-01' });
	check(prizes(bia)[0].state === 'expired', 'expired prize');
	denied(() => call(bia, 'loyalty_redeem', { id: late.id }), 'redeeming an expired prize');

	// Extra points
	call(operator, 'loyalty_save', { ...rules, kind: 'points', value: 200 });
	const balance = () => app.findFirstRecordByFilter('wallets', 'user = {:u} && program = {:p}', { u: bia.id, p: program.id }).getFloat('balance');
	const before = balance();
	let last;
	for (let i = 0; i < 5; i++) last = charge(bia);
	check(balance() === before + 50 + 200, 'extra points in the wallet');
	check(prizes(bia)[0].state === 'credited' && !prizes(bia)[0].code, 'extra points need no code');
	call(operator, 'cancel_session', { id: last.id });
	check(balance() === before + 40, 'the extra points go back');
	charge(bia);
	check(balance() === before + 50 + 200, 'and come again when the card completes');

	// Pausing
	call(operator, 'loyalty_save', { ...rules, active: false });
	charge(bia);
	check(!network(bia), 'a paused card gives no stamps');
	call(operator, 'loyalty_save', rules);
	check(network(bia).done === 0, 'nothing counted while paused');

	// The shop
	const [station] = app.findRecordsByFilter('map_stations', 'published = true && deleted = false', '', 1, 0);
	const merchant = call(admin, 'merchant_save', { station: station.id, active: true, name: 'Café', address: 'Rua 1' }).id;
	const other = call(admin, 'merchant_save', { station: station.id, active: true, name: 'Padaria', address: 'Rua 2' }).id;
	const boss = user('dono', 'merchant');
	const cashier = user('caixa', 'merchant');
	const access = create('hub_merchant_staff', { merchant, user: boss.id, active: true });
	create('hub_merchant_staff', { merchant, user: cashier.id, active: true });
	const shopRules = { merchant, total: 5, kind: 'product', name: 'Café', days: 10, cost: 4 };
	denied(() => call(boss, 'loyalty_save', shopRules), 'saving before being the responsible person');
	denied(() => call(cashier, 'merchant_access', { merchant, id: access.id, owner: true }), 'cashier promoting someone');
	call(admin, 'merchant_access', { merchant, id: access.id, owner: true });
	check(get('hub_merchant_staff', access.id).getBool('active'), 'naming the responsible person keeps the access');
	call(boss, 'loyalty_save', shopRules);
	denied(() => call(boss, 'loyalty_save', { ...shopRules, merchant: other }), 'card of another shop');
	denied(() => call(cashier, 'loyalty_save', shopRules), 'cashier changing the card');
	denied(() => call(cashier, 'loyalty_manage', { merchant }), 'cashier reading the numbers');
	denied(() => call(boss, 'loyalty_list'), 'shop reading driver cards');
	check(call(boss, 'merchant_desk').shops[0].owner && !call(cashier, 'merchant_desk').shops[0].owner, 'who is responsible');
	check(call(cashier, 'merchant_desk', { merchant }).loyalty, 'the counter knows there is a card');

	const pass = call(ana, 'loyalty_pass');
	check(/^\d{6}$/.test(pass.code) && call(ana, 'loyalty_pass').code === pass.code, 'the code stays while it is valid');
	denied(() => call(cashier, 'merchant_client', { merchant: other, code: pass.code }), 'client in another shop');
	denied(() => call(cashier, 'merchant_client', { merchant, code: '12' }), 'short code');
	const seen = call(cashier, 'merchant_client', { merchant, code: pass.code }).client;
	check(seen.name === 'ana' && seen.done === 0 && seen.total === 5 && !seen.today, 'client card');
	check(call(cashier, 'merchant_stamp', { merchant, code: pass.code }).client.done === 1, 'first visit');
	denied(() => call(cashier, 'merchant_stamp', { merchant, code: pass.code }), 'the same code twice');
	denied(() => call(cashier, 'merchant_stamp', { merchant, code: call(ana, 'loyalty_pass').code }), 'two visits in one day');
	const old = app.findFirstRecordByFilter('loyalty_passes', 'user = {:u}', { u: ana.id });
	patch(old, { until: new Date(Date.now() - 1000).toISOString() });
	denied(() => call(cashier, 'merchant_client', { merchant, code: old.getString('code') }), 'expired code');
	check(call(ana, 'loyalty_pass').code !== old.getString('code'), 'a new code');
	const visit = () => {
		app.findRecordsByFilter('loyalty_stamps', 'key ~ "shop:"', '', 0, 0).forEach((s) => patch(s, { key: 'past:' + s.id }));
		return call(cashier, 'merchant_stamp', { merchant, code: call(ana, 'loyalty_pass').code }).client;
	};
	visit(); visit(); visit();
	check(visit().complete, 'fifth visit completes the card');
	const shopPrize = prizes(ana).find((p) => p.owner === 'shop');
	check(shopPrize.state === 'ready' && shopPrize.prize.label === 'Café grátis', 'shop prize');
	const ticket = call(ana, 'loyalty_redeem', { id: shopPrize.id }).code;
	denied(() => call(operator, 'loyalty_use', { id: shopPrize.id }), 'network using a shop prize');
	check(call(cashier, 'merchant_lookup', { merchant, code: ticket }).receipt.status === 'available', 'counter lookup');
	check(call(cashier, 'merchant_consume', { merchant, code: ticket }).consumed, 'counter delivery');
	check(!call(cashier, 'merchant_consume', { merchant, code: ticket }).consumed, 'delivered only once');
	check(call(cashier, 'merchant_desk', { merchant }).rows.some((r) => r.code === ticket && r.status === 'used'), 'counter history');
	check(call(boss, 'loyalty_manage', { merchant }).prizes[0].driver === '', 'the shop does not see names in the list');
	denied(() => call(admin, 'merchant_delete', { id: other === merchant ? other : merchant }), 'deleting a shop with a card');

	// Administration
	const all = call(admin, 'loyalty_manage', { all: true }).cards;
	check(all.length === 2, 'the administration sees every card');
	denied(() => call(operator, 'loyalty_manage', { all: true }), 'network seeing every card');
	denied(() => call(operator, 'loyalty_toggle', { id: all[0].id, active: false }), 'network using the administration switch');
	all.forEach((c) => call(admin, 'loyalty_toggle', { id: c.id, active: false }));
	check(!call(ana, 'loyalty_list').cards.some((c) => c.live), 'paused by the administration');

	$os.writeFile($os.getenv('QA_LOYALTY_MARKER'), 'ok', 0o600);
}

writeFileSync(join(migrations, '1899999999_test.js'), `migrate((app) => (${scenario})(app));`);
const executable = process.env.POCKETBASE_BIN || join(root, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
try {
	const marker = join(dir, 'passed.txt');
	execFileSync(executable, ['migrate', 'up', '--dir=' + join(dir, 'data'), '--migrationsDir=' + migrations, '--hooksDir=' + hooks], {
		cwd: dir,
		env: { ...process.env, PB_SUPERUSER_EMAIL: 'fixtures@example.invalid', PB_SUPERUSER_PASSWORD: randomBytes(25).toString('hex'), QA_LOYALTY_MARKER: marker },
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	if (readFileSync(marker, 'utf8') !== 'ok') throw new Error('The loyalty scenario did not finish.');
	console.log('Loyalty cards OK');
} catch (error) {
	console.error(String(error.stdout || ''), String(error.stderr || error));
	process.exitCode = 1;
} finally {
	rmSync(dir, { recursive: true, force: true });
}
