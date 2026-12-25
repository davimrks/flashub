import assert from 'node:assert/strict';
import { test } from 'node:test';
import { stations } from '../src/components/home/driver/data.ts';
import { coins, coinsFor, deals, example, inWords, networkStamps, plural, pointsFor, recharge, stampsAt, visitLimits } from '../src/components/home/city/story.ts';

test('a recarga de 36 kWh fecha as duas carteiras do exemplo', () => {
	assert.deepEqual(recharge(36), {
		general: 36,
		network: 72,
		generalBalance: 151,
		networkBalance: 182,
		afterDeal: 91,
	});
});

test('os pontos usam a parte inteira da conta', () => {
	assert.equal(pointsFor(18.5, 2), 37);
	assert.equal(pointsFor(18.9, 1), 18);
});

test('a oferta do café cabe no saldo em qualquer posição do simulador', () => {
	for (let kwh = 1; kwh <= 100; kwh++) {
		const { generalBalance, afterDeal } = recharge(kwh);
		assert.ok(afterDeal >= 0);
		assert.equal(generalBalance - afterDeal, example.deal);
	}
});

test('singular e plural', () => {
	assert.equal(plural(1, 'ponto', 'pontos'), '1 ponto');
	assert.equal(plural(36, 'ponto', 'pontos'), '36 pontos');
});

test('o cartão enche com a rolagem e nunca passa do total', () => {
	assert.deepEqual([-1, 0, 0.5, 1, 9].map((share) => stampsAt(share, 2, 10)), [2, 2, 6, 10, 10]);
	for (let total = visitLimits.min; total <= visitLimits.max; total++) {
		assert.equal(stampsAt(1, 1, total), total);
		assert.ok(inWords(total));
	}
	assert.equal(inWords(10), 'Dez');
});

test('as colunas de pontos crescem com a energia e cabem na maquete', () => {
	for (const { side, coins: room } of coins.columns) {
		assert.equal(coinsFor(side, 0), 0);
		assert.equal(coinsFor(side, 100), room);
		for (let kwh = 1; kwh <= 100; kwh++) assert.ok(coinsFor(side, kwh) >= coinsFor(side, kwh - 1));
	}
	assert.equal(coinsFor('network', 36), 2 * coinsFor('general', 36));
});

test('cada escolha do café tem desconto e prêmio do cartão', () => {
	for (const deal of deals) assert.match(deal.prize, / grátis$/);
});

test('o cartão da rede só recebe recargas feitas na própria rede', () => {
	assert.equal(networkStamps.length, 10);
	for (const name of networkStamps) assert.equal(stations.find((s) => s.name === name)?.network, example.network);
});
