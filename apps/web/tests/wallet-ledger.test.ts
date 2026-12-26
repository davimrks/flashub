import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byDay, kindOf, levelOf, summarizeLedger } from '../src/lib/wallet-ledger.ts';

const points = [
	{ wallet: 'geral', amount: 100 },
	{ wallet: 'rede', amount: -12.5 },
	{ wallet: 'rede', amount: 43 },
	{ wallet: 'geral', amount: -20 },
];

test('uma carteira mantém os totais ao alternar entradas e saídas', () => {
	assert.deepEqual(summarizeLedger(points, 'rede', 'Saídas'), {
		rows: [points[1]],
		credits: 43,
		debits: 12.5,
		entries: 2,
	});
	assert.deepEqual(summarizeLedger(points, 'rede', 'Entradas'), {
		rows: [points[2]],
		credits: 43,
		debits: 12.5,
		entries: 2,
	});
});
test('todas preserva a ordem e não altera os registros', () => {
	assert.deepEqual(summarizeLedger(points, 'all', 'Todas'), {
		rows: points,
		credits: 143,
		debits: 32.5,
		entries: 4,
	});
	assert.deepEqual(summarizeLedger(points, 'nova', 'Todas'), { rows: [], credits: 0, debits: 0, entries: 0 });
});

test('levels show the one reached and what is left for the next', () => {
	const tiers = 'Prata: 100\nOuro: 500\nsem valor\nVazio:';
	assert.deepEqual(levelOf(tiers, 40), { name: 'Essencial', next: { name: 'Prata', missing: 60 } });
	assert.deepEqual(levelOf(tiers, 100), { name: 'Prata', next: { name: 'Ouro', missing: 400 } });
	assert.deepEqual(levelOf(tiers, 900), { name: 'Ouro', next: undefined });
	assert.equal(levelOf('', 900), null);
});

test('cada motivo do servidor vira um tipo de movimentação', () => {
	const of = (reason: string, amount = 10) => kindOf({ reason, amount });
	assert.equal(of('Recarga confirmada'), 'charge');
	assert.equal(of('Conquista: Energia Inicial'), 'award');
	assert.equal(of('Resgate: Almoço', -60), 'spent');
	assert.equal(of('Personalização · Portão', -1), 'spent');
	assert.equal(of('Expiração de pontos', -5), 'expired');
	assert.equal(of('Estorno do cartão fidelidade', -5), 'undone');
	assert.equal(of('Ajuste'), 'other');
});
test('o extrato agrupa pelo dia de Brasília', () => {
	const now = Date.parse('2026-12-25T15:00:00Z');
	const rows = ['2026-12-25 14:00:00Z', '2026-12-25 02:00:00Z', '2026-12-20 12:00:00Z', '2026-12-20 11:00:00Z', '2025-12-20 12:00:00Z', ''].map(created => ({ created }));
	assert.deepEqual(byDay(rows, now).map(([day, list]) => [day, list.length]), [['Hoje', 1], ['Ontem', 1], ['20 de dezembro', 2], ['20 de dezembro de 2025', 1], ['Sem data', 1]]);
	assert.deepEqual(byDay([], now), []);
});
