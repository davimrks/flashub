import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crest, crests } from '../src/lib/crest.ts';

test('cada faixa de níveis tem o seu brasão', () => {
	const names = Object.fromEntries([1, 9, 10, 11, 20, 21, 31, 41, 50, 51, 75, 76, 99, 100, 149, 150, 199, 200, 250].map((n) => [n, crest(n).name]));
	assert.deepEqual(names, {
		1: 'Madeira', 9: 'Madeira', 10: 'Madeira', 11: 'Bronze', 20: 'Bronze', 21: 'Prata', 31: 'Ouro', 41: 'Platina', 50: 'Platina', 51: 'Diamante',
		75: 'Diamante', 76: 'Ametista', 99: 'Ametista', 100: 'Estelar', 149: 'Estelar', 150: 'Supernova', 199: 'Supernova', 200: 'Supernova 2', 250: 'Supernova 3',
	});
});

test('o anel enche dentro da faixa e recomeça no brasão seguinte', () => {
	for (let level = 1; level <= 400; level++) {
		const { from, next, growth } = crest(level);
		assert.ok(from <= level && level < next, `nível ${level}`);
		assert.ok(growth > 0 && growth <= 1, `nível ${level}`);
		if (level + 1 === next) assert.equal(growth, 1);
	}
	assert.equal(crest(9).next, 11);
	assert.equal(crests.length, 9);
});
