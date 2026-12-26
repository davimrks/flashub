import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'fm-contest-test-'));
const migrations = join(dir, 'pb_migrations');
const hooks = join(dir, 'hooks');
cpSync(join(root, 'pb_migrations'), migrations, { recursive: true });
cpSync(join(root, 'pb_migrations_pending'), migrations, { recursive: true });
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

	const DAY = 86400000;
	const ago = (days) => new Date(Date.now() - days * DAY).toISOString();
	const admin = user('gestao', 'admin');
	const alpha = create('companies', { name: 'Alpha', status: 'active' });
	const beta = create('companies', { name: 'Beta', status: 'active' });
	const operator = user('rede', 'operator');
	patch(operator, { company: alpha.id });
	const rival = user('rival', 'operator');
	patch(rival, { company: beta.id });
	create('programs', { company: alpha.id, scope: 'operator', name: 'Alpha Pontos', status: 'active', points_per_kwh: 1 });
	const people = {};
	const person = (name, model, companies = [alpha]) => {
		const who = user(name, 'driver');
		call(who, 'vehicle_save', { brand: 'BYD', model, body: 'hatch', color: '#ffffff' });
		people[who.id] = {};
		for (const c of companies) people[who.id][c.id] = create('drivers', { user: who.id, name, company: c.id });
		return get('users', who.id);
	};
	const ana = person('ana', 'Dolphin', [alpha, beta]);
	const bia = person('bia', 'Seal');
	const caio = person('caio', 'Dolphin');
	const kim = person('kim', 'King');
	const out = person('out', 'Dolphin', [beta]);
	let serial = 0;
	const charge = (who, kwh, days = 0, company = alpha) => {
		const external_id = 'c' + ++serial;
		call(company === alpha ? operator : rival, 'import_sessions', { rows: [{ external_id, occurred: days ? ago(days) : new Date().toISOString(), status: 'confirmed', driver_id: people[who.id][company.id].id, kwh, amount: 10 }] });
		return app.findFirstRecordByFilter('sessions', 'external_id = {:e}', { e: external_id });
	};
	const values = { title: 'Copa Alpha', drive: 'ev', start: ago(10), end: '', metric: 'kwh', ties: ['charges'], cents: [30000, 20000, 10000], reward: 'cash', period: 'month', repeat: false, note: '', published: true };
	const make = (who, extra = {}) => call(who, 'contest_save', { ...values, ...extra }).contest;
	const see = (who, id) => call(who, 'contest', { id });
	const listed = (who, id) => call(who, 'contests').contests.find((c) => c.id === id);
	const join = (who, c) => call(who, 'contest_join', { id: c.id, version: c.version });
	const rules = (id) => JSON.parse(get('ranking_prizes', id).getString('rules'));
	/** Moves the clock of a contest by rewriting its dates. */
	const shift = (id, fields) => patch(get('ranking_prizes', id), { rules: JSON.stringify({ ...rules(id), ...fields }) });
	const backdate = (id, who, days) => patch(app.findFirstRecordByFilter('contest_entries', 'prize = {:p} && user = {:u} && left = ""', { p: id, u: who.id }), { joined: ago(days) });

	// The two cups wait for dates and prizes
	const drafts = call(admin, 'contests_manage').contests;
	check(drafts.map((c) => c.title).sort().join() === 'Copa Elétricos,Copa Híbridos' && drafts.every((c) => !c.published), 'two drafts');
	check(call(ana, 'contests').contests.length === 0, 'drivers do not see drafts');
	denied(() => call(admin, 'contest_save', { ...drafts[0], published: true }), 'publishing without prizes or dates');
	check(call(admin, 'contest_save', { ...drafts[0] }).contest.version === 2, 'an unfinished draft can be saved');

	// Who can create and change what
	denied(() => make(ana), 'driver creating a contest');
	denied(() => make(operator, { cents: [10000, 20000] }), 'second place worth more');
	denied(() => make(operator, { cents: [100, 0] }), 'empty place');
	denied(() => make(operator, { reward: 'gift' }), 'unknown prize');
	denied(() => make(rival, { reward: 'points' }), 'points without a program');
	denied(() => make(operator, { period: 'custom', end: ago(1) }), 'ending in the past');
	const cup = make(operator, { company: beta.id });
	check(cup.sponsor.company === alpha.id, 'a network only creates its own');
	denied(() => call(rival, 'contest_save', { ...cup, title: 'Minha' }), 'changing the contest of another network');
	denied(() => call(rival, 'contest_repeat', { id: cup.id, repeat: true }), 'repeating the contest of another network');
	denied(() => call(rival, 'contest_results', { id: cup.id }), 'reading the results of another network');
	denied(() => call(operator, 'contest_save', { ...cup, cents: [1] }), 'changing after the start');
	denied(() => call(operator, 'contest_pause', { id: cup.id, paused: true, reason: 'x' }), 'network pausing');
	check(!call(rival, 'contests_manage').contests.length, 'each network manages its own');
	check(call(admin, 'contests_manage').contests.some((c) => c.id === cup.id && !c.own), 'the administration sees all');

	// Joining
	check(!listed(ana, cup.id).mine && listed(ana, cup.id).blocked === '', 'can join');
	check(listed(kim, cup.id).blocked === 'drive' && listed(out, cup.id).blocked === 'network' && listed(admin, cup.id).blocked === 'role', 'reasons');
	denied(() => join(kim, cup), 'hybrid in a contest for electric cars');
	denied(() => join(out, cup), 'person from another network');
	denied(() => join(admin, cup), 'administration joining');
	denied(() => call(ana, 'contest_join', { id: cup.id, version: 99 }), 'joining rules that changed');
	charge(ana, 50, 2);
	join(ana, cup);
	join(ana, cup);
	check(app.findRecordsByFilter('contest_entries', 'prize = {:p}', '', 0, 0, { p: cup.id }).length === 1, 'joining twice keeps one entry');
	let seen = see(ana, cup.id);
	check(seen.contest.mine && !seen.me && seen.total === 0 && seen.contest.people === 1, 'charges from before joining do not count');

	// Counting
	backdate(cup.id, ana, 5);
	for (const who of [bia, caio]) { join(who, cup); backdate(cup.id, who, 5); }
	charge(bia, 70, 1);
	charge(caio, 20, 3);
	charge(ana, 500, 1, beta);
	seen = see(ana, cup.id);
	check(seen.total === 3 && seen.me.score === 50 && seen.me.position === 2, 'only charges of the network count ' + JSON.stringify(seen.me));
	check(seen.contest.mine.paid && seen.contest.mine.gap === null, 'nobody below the paid places ' + JSON.stringify(seen.contest.mine));
	check(seen.me.days.length === 5 && seen.me.days.filter(Boolean).length === 1, 'last five days');
	check(seen.entries[0].name === 'Participante anônimo' && !seen.entries[0].userId && !seen.entries[0].vehicle, 'privacy');
	check(see(caio, cup.id).me.position === 3, 'third');

	// Swapping the car: what already counted stays, the other kind does not count
	call(ana, 'vehicle_save', { brand: 'BYD', model: 'King', body: 'sedan', color: '#ffffff' });
	charge(ana, 900);
	check(see(ana, cup.id).me.score === 50, 'a hybrid charge does not count');
	const late = charge(ana, 5, 1);
	check(late.getString('rank_vehicle') === 'BYD Dolphin', 'a charge from before the swap belongs to the old car');
	check(see(ana, cup.id).me.score === 55, 'and still counts for it');
	const free = call(ana, 'rankings', { drive: 'hybrid', start: ago(3), end: new Date().toISOString() });
	check(free.me.score === 900 && free.me.vehicle === 'BYD King', 'free ranking follows the new car');
	call(ana, 'vehicle_save', { brand: 'BYD', model: 'Dolphin', body: 'hatch', color: '#ffffff' });
	const back = charge(ana, 5);
	check(back.getString('rank_vehicle') === 'BYD Dolphin' && see(ana, cup.id).me.score === 60, 'swapping back');

	// A cancelled charge leaves the table
	call(operator, 'cancel_session', { id: back.id });
	check(see(ana, cup.id).me.score === 55, 'cancelled charge');

	// Leaving and coming back starts from zero
	call(caio, 'contest_leave', { id: cup.id });
	check(see(ana, cup.id).total === 2 && !listed(caio, cup.id).mine, 'left');
	join(caio, cup);
	check(!see(caio, cup.id).me && see(caio, cup.id).contest.mine, 'back from zero');
	backdate(cup.id, caio, 4);

	// Pause
	denied(() => call(admin, 'contest_pause', { id: cup.id, paused: true }), 'pausing without a reason');
	call(admin, 'contest_pause', { id: cup.id, paused: true, reason: 'Regras em análise' });
	const dora = person('dora', 'Dolphin');
	denied(() => join(dora, cup), 'joining while paused');
	check(listed(ana, cup.id).paused === 'Regras em análise', 'the reason is shown');
	call(admin, 'contest_pause', { id: cup.id, paused: false });

	// Result: nothing before the end, ties need a decision, payment once
	denied(() => call(operator, 'contest_close', { id: cup.id, seen: [] }), 'closing before the end');
	charge(caio, 35, 2);
	shift(cup.id, { end: ago(0.0001) });
	denied(() => call(ana, 'contest_leave', { id: cup.id }), 'leaving after the end');
	const result = call(operator, 'contest_results', { id: cup.id });
	check(!result.closed && result.winners.length === 3 && result.winners[1].tied && result.winners[1].pot === 30000, 'tie shares the pot ' + JSON.stringify(result));
	const order = result.winners.map((w) => w.user);
	denied(() => call(operator, 'contest_close', { id: cup.id, seen: order }), 'tie without amounts');
	denied(() => call(operator, 'contest_close', { id: cup.id, seen: order, amounts: { [ana.id]: 15000, [caio.id]: 14000 } }), 'tie that does not add up');
	denied(() => call(operator, 'contest_close', { id: cup.id, seen: order.slice(1), amounts: { [ana.id]: 15000, [caio.id]: 15000 } }), 'table that changed');
	call(operator, 'contest_close', { id: cup.id, seen: order, amounts: { [ana.id]: 15000, [caio.id]: 15000 } });
	denied(() => call(operator, 'contest_close', { id: cup.id, seen: order }), 'closing twice');
	check(listed(ana, cup.id).mine.amount === 15000 && !listed(ana, cup.id).mine.received, 'waiting for the payment');
	const mine = call(operator, 'contest_results', { id: cup.id }).winners.find((w) => w.user === ana.id);
	denied(() => call(rival, 'contest_pay', { id: cup.id, result: mine.id }), 'another network paying');
	call(operator, 'contest_pay', { id: cup.id, result: mine.id });
	check(listed(ana, cup.id).mine.received, 'paid');
	const frozen = see(ana, cup.id);
	call(operator, 'cancel_session', { id: app.findFirstRecordByFilter('sessions', 'external_id = {:e}', { e: late.getString('external_id') }).id });
	check(see(ana, cup.id).me.score === frozen.me.score && frozen.total === 3, 'a confirmed table does not change');

	// Points fall in the wallet of the network once
	const points = make(operator, { title: 'Pontos', reward: 'points', cents: [500], start: ago(3) });
	join(bia, points);
	backdate(points.id, bia, 2);
	shift(points.id, { end: ago(0.0001) });
	call(operator, 'contest_close', { id: points.id, seen: [bia.id] });
	const wallet = () => app.findFirstRecordByFilter('wallets', 'driver = {:d}', { d: people[bia.id][alpha.id].id }).getFloat('balance');
	const before = wallet();
	const prize = call(operator, 'contest_results', { id: points.id }).winners[0];
	call(operator, 'contest_pay', { id: points.id, result: prize.id });
	call(operator, 'contest_pay', { id: points.id, result: prize.id });
	check(wallet() === before + 500, 'points credited once');

	// Editions: the next one opens alone and nobody is carried over
	const monthly = make(admin, { title: 'Copa', repeat: true, start: '2024-01-31T03:00:00.000Z', published: false });
	check(monthly.end === '2024-02-29T03:00:00.000Z', 'a short month ends on its last day: ' + monthly.end);
	patch(get('ranking_prizes', monthly.id), { published: true });
	join(ana, { id: call(ana, 'contests').contests.find((c) => c.title === 'Copa' && !(Date.parse(c.end) < Date.now())).id, version: 1 });
	const editions = app.findRecordsByFilter('ranking_prizes', 'series = {:s}', '', 0, 0, { s: monthly.id });
	check(editions.length === 2, 'skipped editions are not created: ' + editions.length);
	call(ana, 'contests');
	check(app.findRecordsByFilter('ranking_prizes', 'series = {:s}', '', 0, 0, { s: monthly.id }).length === 2, 'one per period');
	const current = editions.find((r) => r.id !== monthly.id);
	const dates = rules(current.id);
	check(Date.parse(dates.start) <= Date.now() && Date.parse(dates.end) > Date.now(), 'current edition');
	check(new Date(Date.parse(dates.end) + DAY - 3 * 3600000).getUTCDate() <= 3 || new Date(Date.parse(dates.end) - 3 * 3600000).getUTCDate() === 31, 'the day of the month comes from the first edition ' + dates.end);
	shift(current.id, { end: ago(0.0001), first: ago(40), start: ago(9), edition: 1 });
	call(ana, 'contests');
	const next = app.findRecordsByFilter('ranking_prizes', 'series = {:s}', '', 0, 0, { s: monthly.id }).map((r) => r.id).filter((id) => ![monthly.id, current.id].includes(id));
	check(next.length === 1 && !listed(ana, next[0]).mine, 'a new edition asks people to join again');
	call(admin, 'contest_repeat', { id: next[0], repeat: false });
	shift(next[0], { end: ago(0.0001) });
	call(ana, 'contests');
	check(app.findRecordsByFilter('ranking_prizes', 'series = {:s}', '', 0, 0, { s: monthly.id }).length === 3, 'stopped repeating');

	// Future contests take early entries, and can still change
	const soon = make(operator, { title: 'Logo', start: ago(-5) });
	join(bia, soon);
	check(listed(bia, soon.id).mine && see(bia, soon.id).total === 0, 'joined before the start');
	const changed = call(operator, 'contest_save', { ...soon, title: 'Logo mais' }).contest;
	check(changed.version === 2 && listed(bia, soon.id).title === 'Logo mais', 'changed before the start');
	denied(() => call(operator, 'contest_delete', { id: soon.id }), 'deleting what is published');

	// Contests from before keep counting everybody, and never mix with the new ones
	const old = call(admin, 'prize_save', { title: 'Antiga', drive: 'ev', start: ago(6), end: ago(-6), metric: 'kwh', ties: [], cents: [100], published: true }).prize;
	check(!listed(ana, old.id).optin && listed(ana, old.id).people === 3, 'old rule counts everybody ' + JSON.stringify(listed(ana, old.id)));
	denied(() => join(ana, old), 'joining an automatic contest');
	check(see(ana, old.id).me.score === call(ana, 'rankings', { prize: old.id }).me.score, 'same result as before');
	check(call(ana, 'prizes_list').prizes.length === 1, 'the old list only has the old ones');
	denied(() => call(ana, 'rankings', { prize: soon.id }), 'new contest through the old door');
	denied(() => call(admin, 'prize_save', { ...soon, title: 'x' }), 'new contest saved through the old door');

	// A suspended network takes its contests with it
	patch(get('companies', alpha.id), { status: 'suspended' });
	check(!listed(ana, soon.id), 'suspended network');
	denied(() => make(operator), 'suspended network creating');

	// Without the tables only the old contests are left
	for (const name of ['contest_results', 'contest_entries']) app.delete(app.findCollectionByNameOrId(name));
	app.findRecordsByFilter('ranking_prizes', 'rules ~ \'"optin":true\'', '', 0, 0).forEach((r) => app.delete(r));
	check(call(ana, 'contests').contests.length === 1 && see(ana, old.id).total === 3, 'server without the tables');
	denied(() => make(admin), 'creating without the tables');

	$os.writeFile($os.getenv('QA_CONTEST_MARKER'), 'ok', 0o600);
}

writeFileSync(join(migrations, '1899999999_test.js'), `migrate((app) => (${scenario})(app));`);
const executable = process.env.POCKETBASE_BIN || join(root, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
try {
	const marker = join(dir, 'passed.txt');
	execFileSync(executable, ['migrate', 'up', '--dir=' + join(dir, 'data'), '--migrationsDir=' + migrations, '--hooksDir=' + hooks], {
		cwd: dir,
		env: { ...process.env, PB_SUPERUSER_EMAIL: 'fixtures@example.invalid', PB_SUPERUSER_PASSWORD: randomBytes(25).toString('hex'), QA_CONTEST_MARKER: marker },
		stdio: ['ignore', 'pipe', 'pipe'],
	});
	if (readFileSync(marker, 'utf8') !== 'ok') throw new Error('The contest scenario did not finish.');
	console.log('Contests OK');
} catch (error) {
	console.error(String(error.stdout || ''), String(error.stderr || error));
	process.exitCode = 1;
} finally {
	rmSync(dir, { recursive: true, force: true });
}
