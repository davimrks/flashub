import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canJoin, endOf, featured, headline, left, moment, pick, reason, shortcut, when, worth, zone, type Contest, type Mine } from '../src/lib/contests.ts';

const now = Date.parse('2026-12-10T12:00:00Z');
const make = (id: string, more: Partial<Contest> = {}): Contest => ({
	id, title: id, drive: 'ev', start: '2026-12-01T03:00:00Z', end: '2027-01-01T03:00:00Z', metric: 'kwh', ties: [], cents: [30000, 20000, 10000], reward: 'cash', period: 'month', repeat: false, note: '',
	version: 1, optin: true, edition: 1, published: true, paused: '', closed: '', sponsor: { name: 'Rede Violeta', company: 'v', active: true }, people: 3, blocked: '', mine: null, ...more,
});
const mine = (more: Partial<Mine> = {}): Mine => ({ joined: '2026-12-02T00:00:00Z', amount: null, received: '', ...more });
const over = { start: '2026-11-01T03:00:00Z', end: '2026-12-01T03:00:00Z' };

test('valores do prêmio por tipo', () => {
	assert.equal(worth('cash', 50000), 'R$ 500');
	assert.equal(worth('credit', 1250), 'R$ 12,50');
	assert.equal(worth('points', 1500), '1.500 pontos');
	assert.deepEqual(headline(make('a', { reward: 'points', cents: [1000, 500] })), ['1.500', 'pontos da rede']);
	assert.deepEqual(headline(make('a')), ['R$ 600', 'em dinheiro']);
});

test('prazo e contagem', () => {
	assert.deepEqual(left('2026-12-11T14:30:00Z', now), { days: 1, hours: 2, minutes: 30 });
	assert.deepEqual(left('2026-12-01T00:00:00Z', now), { days: 0, hours: 0, minutes: 0 });
	assert.equal(when(make('a', { end: '2026-12-10T14:30:00Z' }), now), 'Termina em 2 h 30 min');
	assert.equal(when(make('a', { end: '2026-12-11T12:00:00Z' }), now), 'Termina em 1 dia');
	assert.equal(when(make('a', { start: '2027-01-01T03:00:00Z', end: '2027-02-01T03:00:00Z' }), now), 'Começa em 1 de janeiro');
	assert.equal(when(make('a', over), now), 'Terminou em 30 de novembro');
});

test('quem pode entrar e o motivo de quem não pode', () => {
	assert.equal(canJoin(make('a'), now), true);
	for (const no of [{ mine: mine() }, { blocked: 'drive' as const }, { paused: 'x' }, { optin: false }, over]) assert.equal(canJoin(make('a', no), now), false);
	assert.equal(reason(make('a', { drive: 'hybrid', blocked: 'drive' }), 'ev')?.text, 'Só para híbridos. Seu carro é elétrico.');
	assert.equal(reason(make('a', { blocked: 'drive' }), 'hybrid')?.text, 'Só para elétricos. Seu carro é híbrido.');
	assert.match(reason(make('a', { blocked: 'network' }), 'ev')!.text, /Rede Violeta/);
	assert.equal(reason(make('a'), 'ev'), null);
});

test('filtros e ordem dos cartões', () => {
	const list = [make('fora', { blocked: 'drive', drive: 'hybrid' }), make('posso'), make('dentro', { mine: mine() }), make('fim', over)];
	const ids = (f: Parameters<typeof pick>[1]) => pick(list, f, now).map(c => c.id).join();
	assert.equal(ids('all'), 'dentro,posso,fora');
	assert.equal(ids('open'), 'posso');
	assert.equal(ids('mine'), 'dentro');
	assert.equal(ids('hybrid'), 'fora');
	assert.equal(ids('over'), 'fim');
});

test('destaque e atalho', () => {
	const small = make('pequena', { cents: [100] });
	const big = make('grande', { cents: [90000] });
	const points = make('pontos', { reward: 'points', cents: [9_000_000] });
	const far = make('longe', { mine: mine({ position: 9, paid: false, gap: 80, target: 100 }) });
	const near = make('perto', { mine: mine({ position: 4, paid: false, gap: 5, target: 100 }) });
	const shut = make('fechada', { blocked: 'network', cents: [500000] });
	assert.equal(featured([small, points, big, near, shut], now)?.id, 'grande');
	assert.equal(featured([far, near, shut], now)?.id, 'perto');
	assert.equal(featured([shut], now)?.id, 'fechada');
	assert.equal(featured([make('fim', over)], now), undefined);
	assert.equal(shortcut([big, far, near], now)?.id, 'perto');
	assert.equal(shortcut([small, big], now)?.id, 'grande');
	assert.equal(shortcut([shut], now), undefined);
});

test('faixas da tabela e comemoração só do que aconteceu', () => {
	assert.deepEqual([1, 3, 4, 5, 6, 7].map(p => zone(p, 4)), [1, 3, 'paid', 'near', 'near', undefined]);
	assert.equal(moment(5, 3, 3), 'prize');
	assert.equal(moment(3, 2, 3), 'up');
	for (const [before, after] of [[undefined, 1], [2, 2], [2, 4], [4, undefined]] as const) assert.equal(moment(before, after, 3), null);
});

test('fim calculado como no servidor', () => {
	assert.equal(endOf('2024-01-31T03:00:00.000Z', 'month', ''), '2024-02-29T03:00:00.000Z');
	assert.equal(endOf('2026-12-01T03:00:00.000Z', 'quarter', ''), '2027-03-01T03:00:00.000Z');
	assert.equal(endOf('2026-12-01T03:00:00.000Z', 'custom', 'x'), 'x');
	assert.equal(endOf('', 'year', ''), '');
});
