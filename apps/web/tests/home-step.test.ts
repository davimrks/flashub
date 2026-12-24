import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Benefit } from '../src/lib/benefits.ts';
import { deadline, nextStep } from '../src/lib/home-step.ts';

const now = Date.parse('2026-12-24T15:00:00-03:00');
const benefit = (id: string, situation: Benefit['situation'], cost: number, balance: number, extra: Partial<Benefit> = {}) =>
	({ id, situation, cost, balance, stock: 3, origin: 'shop', company: 'turbo', wallet: {}, missing: Math.max(0, cost - balance), left: Math.max(0, balance - cost), ...extra }) as Benefit;
const code = (id: string, state: string, until = '', created = '2026-12-01') => ({ id, state, until, created });
const step = (benefits: Benefit[], codes = [] as ReturnType<typeof code>[], charges = 4) => nextStep({ benefits, codes, charges, now });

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
	assert.equal(step([benefit('a', 'email', 90, 10)]).kind, 'charge');
});
test('sold out never becomes a suggestion', () => {
	assert.equal(step([benefit('a', 'soldout', 10, 50, { stock: 0 })]).kind, 'charge');
});
test('close starts at half of the price and picks the fewest missing points', () => {
	const s = step([benefit('longe', 'missing', 100, 60), benefit('perto', 'missing', 90, 81)]);
	assert.ok(s.kind === 'close' && s.benefit.id === 'perto');
	assert.equal(step([benefit('a', 'missing', 100, 49)]).kind, 'charge');
	assert.equal(step([benefit('a', 'missing', 100, 50)]).kind, 'close');
});
test('no charges yet: the first step', () => {
	assert.equal(step([], [], 0).kind, 'first');
	assert.equal(step([benefit('a', 'join', 10, 0, { wallet: undefined })], [], 0).kind, 'first');
});
test('deadlines count days in São Paulo', () => {
	assert.equal(deadline('2026-12-24T23:00:00-03:00', now), 'Termina hoje');
	assert.equal(deadline('2026-12-25T23:30:00-03:00', now), 'Termina amanhã');
	assert.equal(deadline('2026-12-27T12:00:00-03:00', now), 'Termina em 3 dias');
	assert.equal(deadline('2027-02-01T12:00:00-03:00', now), 'Até 01/02/2027');
	assert.equal(deadline('', now), '');
});
