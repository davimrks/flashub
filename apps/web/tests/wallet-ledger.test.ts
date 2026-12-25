import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, summarizeLedger } from '../src/lib/wallet-ledger.ts';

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
	});
	assert.deepEqual(summarizeLedger(points, 'rede', 'Entradas'), {
		rows: [points[2]],
		credits: 43,
		debits: 12.5,
	});
});
test('todas preserva a ordem e não altera os registros', () => {
	assert.deepEqual(summarizeLedger(points, 'all', 'Todas'), {
		rows: points,
		credits: 143,
		debits: 32.5,
	});
	assert.deepEqual(summarizeLedger(points, 'nova', 'Todas'), { rows: [], credits: 0, debits: 0 });
});

test('levels show the one reached and what is left for the next', () => {
	const tiers = 'Prata: 100\nOuro: 500\nsem valor\nVazio:';
	assert.deepEqual(levelOf(tiers, 40), { name: 'Essencial', next: { name: 'Prata', missing: 60 } });
	assert.deepEqual(levelOf(tiers, 100), { name: 'Prata', next: { name: 'Ouro', missing: 400 } });
	assert.deepEqual(levelOf(tiers, 900), { name: 'Ouro', next: undefined });
	assert.equal(levelOf('', 900), null);
});
