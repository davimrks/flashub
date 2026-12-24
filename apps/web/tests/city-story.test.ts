import assert from 'node:assert/strict';
import { test } from 'node:test';
import { example, plural, pointsFor, recharge } from '../src/components/home/city/story.ts';

test('a recarga de 36 kWh fecha as duas carteiras do exemplo', () => {
	assert.deepEqual(recharge(36), {
		general: 36,
		network: 72,
		generalBalance: 151,
		networkBalance: 182,
		afterCoffee: 91,
	});
});

test('os pontos usam a parte inteira da conta', () => {
	assert.equal(pointsFor(18.5, 2), 37);
	assert.equal(pointsFor(18.9, 1), 18);
});

test('o café cabe no saldo em qualquer posição do simulador', () => {
	for (let kwh = 1; kwh <= 100; kwh++) {
		const { generalBalance, afterCoffee } = recharge(kwh);
		assert.ok(afterCoffee >= 0);
		assert.equal(generalBalance - afterCoffee, example.coffee);
	}
});

test('singular e plural', () => {
	assert.equal(plural(1, 'ponto', 'pontos'), '1 ponto');
	assert.equal(plural(36, 'ponto', 'pontos'), '36 pontos');
});
