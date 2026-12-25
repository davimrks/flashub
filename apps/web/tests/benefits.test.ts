import { test } from 'node:test';
import assert from 'node:assert/strict';
import { affordable, almostThere, endsSoon, energyFor, goalOf, highlights, listBenefits, listPlaces, pointName, shopKind } from '../src/lib/benefits.ts';
import type { EvRecord } from '../src/lib/ev.ts';
import type { MapStation } from '../src/lib/map-stations.ts';

const row = (data: Record<string, unknown>) => data as unknown as EvRecord;
const reward = (id: string, program: string, points_cost: number, extra = {}) =>
	row({ id, name: id, program, points_cost, stock: 5, status: 'active', station_id: '', ...extra });
const shop = (id: string, station: string, name = id) => ({ id, name, station, active: true, address: 'Loja 1', place: station, city: '', street: '' });
const offer = (rewardId: string, merchant: string, until = '2027-03-24') => ({ id: 'o-' + rewardId, reward: rewardId, merchant, theme: '', photo: '', until, terms: '', live: true });

const base = {
	user: row({ id: 'u', verified: true }),
	operators: [{ id: 'turbo' }, { id: 'isofen' }],
	merchants: [shop('cafe', 'eldorado', 'Café da Praça'), shop('pao', 'eldorado'), shop('suco', 'iguatemi')],
	offers: [offer('cappuccino', 'cafe'), offer('queijo', 'pao'), offer('suco300', 'suco', '2026-12-30')],
	records: {
		programs: [
			row({ id: 'g', scope: 'general', status: 'active', points_per_kwh: 1 }),
			row({ id: 't', scope: 'operator', status: 'active', company: 'turbo', points_per_kwh: 2 }),
			row({ id: 'i', scope: 'operator', status: 'active', company: 'isofen' }),
			row({ id: 's', scope: 'operator', status: 'active', company: 'shell' }),
		],
		wallets: [
			row({ id: 'wg', program: 'g', user: 'u', balance: 160 }),
			row({ id: 'wt', program: 't', user: 'u', balance: 91 }),
			row({ id: 'other', program: 's', user: 'someone', balance: 900 }),
		],
		rewards: [
			reward('cappuccino', 't', 60, { station_id: 'eldorado' }),
			reward('queijo', 't', 120, { station_id: 'eldorado' }),
			reward('suco300', 'g', 80, { station_id: 'iguatemi' }),
			reward('taxa', 't', 40),
			reward('credito', 'i', 0),
			reward('shell', 's', 50),
			reward('esgotado', 'g', 1, { stock: 0 }),
			reward('inativo', 'g', 1, { status: 'inactive' }),
			reward('sem-oferta', 't', 1, { station_id: 'eldorado' }),
		],
	},
};
const benefits = listBenefits(base);
const find = (id: string) => benefits.find(b => b.id === id)!;

test('cada benefício usa só a carteira do próprio programa', () => {
	assert.deepEqual([find('cappuccino').balance, find('cappuccino').left, find('cappuccino').situation], [91, 31, 'fits']);
	assert.deepEqual([find('queijo').missing, find('queijo').situation], [29, 'missing']);
	assert.equal(find('suco300').left, 80);
	// A carteira de outra pessoa nunca conta como saldo.
	assert.deepEqual([find('shell').balance, find('shell').situation, find('shell').linked], [0, 'join', false]);
	assert.equal(affordable(find('credito')), false);
});

test('esgotado continua na lista, no fim, e o que não vale some', () => {
	assert.equal(benefits.at(-1)?.id, 'esgotado');
	assert.equal(find('inativo'), undefined);
	assert.equal(find('sem-oferta'), undefined);
});

test('conta sem e-mail confirmado ou sem carro mostra o passo que falta', () => {
	const pending = listBenefits({ ...base, user: row({ id: 'u', verified: false }) });
	assert(pending.filter(b => b.stock > 0).every(b => b.situation === 'email'));
	const noCar = listBenefits({ ...base, needsVehicle: true });
	assert.equal(noCar.find(b => b.id === 'cappuccino')?.situation, 'car');
	assert.equal(noCar.find(b => b.id === 'queijo')?.situation, 'missing');
});

test('ofertas pertencem ao eletroposto do comércio', () => {
	const stations = ['eldorado', 'iguatemi', 'vazio'].map(id => ({ id, name: id }) as MapStation);
	const places = listPlaces(stations, base.merchants, benefits);
	assert.deepEqual(places.map(p => [p.shops.length, p.count, p.fits]), [[2, 2, 1], [1, 1, 1], [0, 0, 0]]);
	assert.equal(places[0].shops[0].shop.id, 'cafe');
	assert.equal(places[0].shops[0].kind, 'cafe');
});

test('destaques variam a origem e o quase lá pega o mais próximo', () => {
	const now = Date.parse('2026-12-24T12:00:00Z');
	assert.deepEqual(highlights(benefits, now).map(b => b.id).sort(), ['cappuccino', 'suco300', 'taxa']);
	assert.equal(almostThere(benefits)?.id, 'queijo');
	assert.equal(energyFor(29, find('queijo').program), 15);
	assert.equal(energyFor(29), 0);
	assert(endsSoon('2026-12-30', now));
	assert(!endsSoon('2027-03-24', now));
	assert(!endsSoon('2026-12-20', now));
});

test('o nome do ponto não repete a rede', () => {
	assert.equal(pointName({ name: 'Turbo Station · Shopping Eldorado', operator_name: 'Turbo Station' }), 'Shopping Eldorado');
	assert.equal(pointName({ name: 'Turbo Station', operator_name: 'Turbo Station' }), 'Turbo Station');
	assert.equal(pointName({ name: 'Shopping Eldorado', operator_name: '' }), 'Shopping Eldorado');
});

test('o tipo de loja vem do nome e, na falta dele, das ofertas', () => {
	assert.equal(shopKind('Conveniência do Terminal'), 'market');
	assert.equal(shopKind('Lava-Rápido Central'), 'wash');
	assert.equal(shopKind('Ponto 21', ['Suco natural']), 'juice');
	assert.equal(shopKind('Ponto 21'), 'store');
});

test('a balance points to what it covers, then to the closest benefit, always in its own program', () => {
	const b = (id: string, program: string, cost: number, balance: number, extra = {}) =>
		({ id, program: { id: program }, wallet: {}, stock: 1, origin: 'network', company: program, cost, balance, missing: Math.max(0, cost - balance), situation: cost > balance ? 'missing' : 'fits', ...extra }) as unknown as Parameters<typeof goalOf>[0][number];
	const list = [b('longe', 'a', 90, 50), b('perto', 'a', 60, 50), b('outro', 'b', 10, 50), b('carro', 'c', 10, 50, { situation: 'car' })];
	assert.equal(goalOf(list, 'a', 0)?.id, 'perto');
	assert.equal(goalOf([...list, b('cabe', 'a', 40, 50)], 'a', 0)?.id, 'cabe');
	assert.equal(goalOf(list, 'c', 0)?.id, 'carro');
	assert.equal(goalOf(list, 'vazio', 0), undefined);
});
