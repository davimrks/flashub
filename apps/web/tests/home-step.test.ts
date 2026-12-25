import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listBenefits, type Benefit } from '../src/lib/benefits.ts';
import type { EvRecord } from '../src/lib/ev.ts';
import { deadline, nextStep } from '../src/lib/home-step.ts';

const now = Date.parse('2026-12-24T15:00:00-03:00');
const program = (id: string, extra = {}) => ({ id, scope: 'operator', company: id, status: 'active', points_per_kwh: 1, ...extra }) as unknown as EvRecord;
const turbo = program('turbo');
const wallet = (id: string, balance: number) => ({ id: 'w-' + id, program: id, balance }) as unknown as EvRecord;
const benefit = (id: string, situation: Benefit['situation'], cost: number, balance: number, extra: Partial<Benefit> = {}) =>
	({ id, situation, cost, balance, stock: 3, origin: 'shop', company: 'turbo', wallet: {}, program: turbo, missing: Math.max(0, cost - balance), left: Math.max(0, balance - cost), ...extra }) as Benefit;
const code = (id: string, state: string, until = '', created = '2026-12-01') => ({ id, state, until, created });
type Input = Parameters<typeof nextStep<ReturnType<typeof code>>>[0];
const step = (benefits: Benefit[], codes = [] as ReturnType<typeof code>[], charges = 4, extra: Partial<Input> = {}) =>
	nextStep({ benefits, codes, charges, wallets: [wallet('turbo', 0)], programs: [turbo], companies: new Set<string>(), verified: true, needsVehicle: false, now, ...extra });

test('a ready code comes before everything, and the first to expire comes first', () => {
	const s = step([benefit('a', 'fits', 10, 50)], [code('sem-prazo', 'ready'), code('depois', 'ready', '2027-03-01'), code('antes', 'ready', '2026-12-30')]);
	assert.ok(s.kind === 'code' && s.code.id === 'antes' && s.more === 2);
});
test('used, expired and reversed codes do not count', () => {
	const s = step([benefit('a', 'fits', 10, 50)], [code('1', 'used'), code('2', 'expired'), code('3', 'reversed')]);
	assert.equal(s.kind, 'fits');
});
test('two codes with the same deadline: the newest one', () => {
	const s = step([], [code('velho', 'ready', '2027-01-01', '2026-11-01'), code('novo', 'ready', '2027-01-01', '2026-12-20')]);
	assert.ok(s.kind === 'code' && s.code.id === 'novo');
});
test('a benefit covered by the balance but blocked asks for the missing step, never says it is yours', () => {
	assert.equal(step([benefit('a', 'car', 10, 50)]).kind, 'unlock');
	assert.equal(step([benefit('a', 'email', 10, 50)]).kind, 'unlock');
});
test('sold out never becomes a suggestion', () => {
	assert.equal(step([benefit('a', 'soldout', 10, 0, { stock: 0 })]).kind, 'zero');
});
test('close starts at half of the price and picks the fewest missing points', () => {
	const s = step([benefit('longe', 'missing', 100, 60), benefit('perto', 'missing', 90, 81)]);
	assert.ok(s.kind === 'close' && s.benefit.id === 'perto');
	assert.equal(step([benefit('a', 'missing', 100, 49)]).kind, 'far');
	assert.equal(step([benefit('a', 'missing', 100, 50)]).kind, 'close');
});
test('no charges yet: the first step', () => {
	assert.equal(step([], [], 0).kind, 'first');
	assert.equal(step([benefit('a', 'join', 10, 0, { wallet: undefined })], [], 0).kind, 'first');
});
test('covered by the balance: names what is missing, one or two steps', () => {
	const needs = (situation: Benefit['situation'], extra: Partial<Input>) => {
		const s = step([benefit('a', situation, 10, 50)], [], 4, extra);
		return s.kind === 'unlock' && s.needs;
	};
	assert.equal(needs('car', { needsVehicle: true }), 'car');
	assert.equal(needs('email', { verified: false }), 'email');
	assert.equal(needs('email', { verified: false, needsVehicle: true }), 'both');
});
test('benefits that did not load: says so, but never hides a ready code', () => {
	assert.equal(step([], [], 0, { failed: true }).kind, 'error');
	assert.equal(step([], [code('a', 'ready')], 0, { failed: true }).kind, 'code');
});
test('counts the other benefits the balance covers', () => {
	const s = step([benefit('a', 'fits', 10, 50), benefit('b', 'fits', 20, 50), benefit('c', 'missing', 90, 50)]);
	assert.ok(s.kind === 'fits' && s.more === 1);
});
test('an unconfirmed e-mail does not hide how much is missing', () => {
	assert.equal(step([benefit('a', 'email', 40, 32)], [], 4, { verified: false }).kind, 'close');
	assert.equal(step([benefit('a', 'email', 90, 10)], [], 4, { verified: false }).kind, 'far');
});
test('points without a charge, from an achievement or a campaign, are never treated as a first visit', () => {
	assert.equal(step([benefit('a', 'missing', 60, 20)], [], 0).kind, 'far');
	assert.equal(step([], [], 0, { wallets: [wallet('turbo', 20)] }).kind, 'kept');
});
test('points with nothing to trade them for are kept, each program with its own balance', () => {
	const s = step([benefit('a', 'soldout', 10, 50, { stock: 0 })], [], 4, { programs: [turbo, program('volt')], wallets: [wallet('turbo', 20), wallet('volt', 70)] });
	assert.deepEqual(s.kind === 'kept' && s.balances.map(b => [b.program.id, b.balance]), [['volt', 70], ['turbo', 20]]);
});
test('an inactive program still trades points, but is never a goal for new ones', () => {
	const off = program('turbo', { status: 'inactive' });
	const extra = { programs: [off], wallets: [wallet('turbo', 30)] };
	assert.equal(step([benefit('a', 'fits', 10, 30, { program: off })], [], 4, extra).kind, 'fits');
	assert.equal(step([benefit('a', 'missing', 40, 30, { program: off })], [], 4, extra).kind, 'kept');
});
test('charged without a program: choose one, and nothing is promised when there is none', () => {
	const s = step([], [], 4, { wallets: [] });
	assert.ok(s.kind === 'join' && s.programs[0].id === 'turbo');
	assert.equal(step([], [], 4, { wallets: [], programs: [] }).kind, 'charge');
	assert.equal(step([], [], 4, { programs: [program('turbo', { status: 'inactive' })] }).kind, 'charge');
});
test('zero balance: the next charge earns only where the driver takes part', () => {
	const s = step([benefit('a', 'missing', 40, 0)], [], 4, { programs: [turbo, program('volt')] });
	assert.deepEqual(s.kind === 'zero' && s.programs.map(p => p.id), ['turbo']);
	// The network has the driver on file, and the server opens the wallet with the first charge.
	assert.equal(step([], [], 4, { wallets: [], companies: new Set(['turbo']) }).kind, 'zero');
	assert.equal(step([], [], 4, { programs: [program('turbo', { points_per_kwh: 0 })] }).kind, 'charge');
});
test('first charge already inside a program', () => {
	const s = step([], [], 0);
	assert.ok(s.kind === 'first' && s.programs[0].id === 'turbo');
	const none = step([], [], 0, { wallets: [] });
	assert.ok(none.kind === 'first' && !none.programs.length);
});
test('every combination ends in a step that is true for that person', () => {
	let seen = 0;
	const pick = [0, 1] as const;
	for (const ready of pick) for (const charges of [0, 4]) for (const status of ['active', 'inactive', '']) for (const balance of [null, 0, 20, 45, 200])
		for (const offer of ['', 'free', 'paid', 'soldout']) for (const verified of [true, false]) for (const needsVehicle of [true, false]) for (const failed of [true, false]) {
			const p = program('turbo', { status });
			const programs = status ? [p] : [];
			const wallets = balance === null || !status ? [] : [{ ...wallet('turbo', balance), user: 'u' } as EvRecord];
			const rewards = offer && status ? [{ id: 'r', status: 'active', program: 'turbo', points_cost: offer === 'free' ? 0 : 60, stock: offer === 'soldout' ? 0 : 5 }] : [];
			const benefits = failed ? [] : listBenefits({ records: { rewards, programs, wallets } as never, user: { id: 'u', verified } as never, needsVehicle, operators: [], merchants: [], offers: [] });
			const s = nextStep({ codes: ready ? [code('c', 'ready')] : [], benefits, charges, wallets, programs, companies: new Set<string>(), verified, needsVehicle, failed, now });
			const has = wallets.length ? balance! : 0;
			seen++;
			if (ready) assert.equal(s.kind, 'code');
			else if (failed) assert.equal(s.kind, 'error');
			else {
				if (has > 0) assert.ok(['fits', 'unlock', 'close', 'far', 'kept'].includes(s.kind), 'points hidden: ' + s.kind);
				if (s.kind === 'first') assert.ok(!charges);
				if (s.kind === 'fits') assert.ok(verified && !needsVehicle && has >= s.benefit.cost);
				if (s.kind === 'unlock') assert.ok(has >= s.benefit.cost && (!verified || needsVehicle));
				if (['close', 'far', 'zero'].includes(s.kind)) assert.equal(status, 'active');
				if (s.kind === 'zero') assert.equal(has, 0);
			}
		}
	assert.equal(seen, 1920);
});
test('deadlines count days in São Paulo', () => {
	assert.equal(deadline('2026-12-24T23:00:00-03:00', now), 'Termina hoje');
	assert.equal(deadline('2026-12-25T23:30:00-03:00', now), 'Termina amanhã');
	assert.equal(deadline('2026-12-27T12:00:00-03:00', now), 'Termina em 3 dias');
	assert.equal(deadline('2027-02-01T12:00:00-03:00', now), 'Até 01/02/2027');
	assert.equal(deadline('', now), '');
});
