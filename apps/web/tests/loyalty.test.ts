import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nextStep } from '../src/lib/home-step.ts';
import { clock, columns, lastStamp, moving, totals, units, waiting, type LoyaltyCard, type LoyaltyPrize } from '../src/lib/loyalty.ts';

const owner = { owner: 'network' as const, company: 'c', merchant: '', name: 'Rede', station: '', place: '', near: '' };
const reward = { kind: 'free' as const, value: 30, name: '', label: 'Recarga grátis de até 30 kWh', short: 'Grátis' };
const card = (fields: Partial<LoyaltyCard>): LoyaltyCard => ({ ...owner, id: 'a', live: true, joined: true, total: 10, days: 30, done: 0, today: false, prize: reward, stamps: [], ...fields });
const prize = (fields: Partial<LoyaltyPrize>): LoyaltyPrize => ({ ...owner, id: 'p', card: 'a', prize: reward, total: 10, code: '', until: '2026-12-31', state: 'ready', finished: '', ...fields });

test('o cartão nunca deixa um ou dois carimbos sozinhos na última linha', () => {
	for (let total = totals.min; total <= totals.max; total++) {
		const rest = total % columns(total);
		assert.ok(rest === 0 || rest >= 3, `${total} carimbos`);
	}
});

test('recarga na rede, visita na loja', () => {
	assert.equal(units('network', 1), '1 recarga');
	assert.equal(units('shop', 3), '3 visitas');
});

test('o cartão escreve o lugar e a data do último carimbo, quando sabe os dois', () => {
	const at = (place: string, day: string) => ({ place, at: day });
	assert.equal(lastStamp([at('Shopping', '2026-12-12 15:00:00.000Z'), at('Alameda', '2026-12-02 15:00:00.000Z')]), 'Último carimbo: eletroposto Shopping, 12 de dezembro.');
	assert.equal(lastStamp([at('Eletroposto Shopping', '2026-12-12T15:00:00.000Z')]), 'Último carimbo: eletroposto Shopping, 12 de dezembro.');
	assert.equal(lastStamp([at('', '2026-12-12 15:00:00.000Z')]), '');
	assert.equal(lastStamp([at('Shopping', '')]), '');
	assert.equal(lastStamp([]), '');
});

test('o Início mostra o cartão mais perto do prêmio e ignora os pausados', () => {
	const cards = [card({ id: 'longe', done: 2 }), card({ id: 'pausado', done: 9, live: false }), card({ id: 'perto', owner: 'shop', done: 4, total: 5 }), card({ id: 'vazio', owner: 'shop' })];
	assert.equal(moving(cards)[0]?.id, 'perto');
	assert.equal(moving([card({ owner: 'shop' })]).length, 0);
	assert.equal(moving([card({ id: 'novo' })])[0]?.id, 'novo');
});

test('prêmio pronto espera o motorista, o que vence primeiro na frente', () => {
	const prizes = [prize({ id: 'depois' }), prize({ id: 'usado', state: 'used' }), prize({ id: 'antes', until: '2026-12-26' })];
	assert.deepEqual(waiting(prizes).map((p) => p.id), ['antes', 'depois']);
});

test('no Início, código pronto vem antes do prêmio, e o prêmio antes do resto', () => {
	const base = { codes: [], benefits: [], charges: 3, wallets: [], programs: [], companies: new Set<string>(), verified: true, needsVehicle: false, now: Date.parse('2026-12-24T12:00:00Z') };
	const prizes = [prize({}), prize({ id: 'q' })];
	const step = nextStep({ ...base, prizes });
	assert.ok(step.kind === 'prize' && step.more === 1);
	assert.equal(nextStep({ ...base, prizes, failed: true }).kind, 'prize');
	assert.equal(nextStep({ ...base, prizes, codes: [{ id: 'x', state: 'ready', until: '', created: '' }] }).kind, 'code');
	assert.equal(nextStep({ ...base, prizes: [prize({ state: 'redeemed' })] }).kind, 'charge');
});

test('o relógio do código não passa de zero', () => {
	assert.equal(clock(299_100), '5 min 00 s');
	assert.equal(clock(61_000), '1 min 01 s');
	assert.equal(clock(-5), '0 min 00 s');
});
