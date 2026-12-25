import { test } from 'node:test';
import assert from 'node:assert/strict';
import { energyFacts, priceOf, weekdayOf } from '../src/lib/energy.ts';

const c = (occurred: string, kwh = 10, amount = 18) => ({ occurred, kwh, amount });

test('totals, averages and price use every charge', () => {
	const f = energyFacts([c('2026-12-11T15:00:00Z', 12, 24), c('2026-12-12T15:00:00Z', 8, 12)]);
	assert.deepEqual([f.count, f.kwh, f.amount, f.averageKwh, f.averageAmount, f.pricePerKwh], [2, 20, 36, 10, 18, 1.8]);
});
test('charges without a price stay out of the price, not out of the energy', () => {
	const f = energyFacts([c('2026-12-11T15:00:00Z', 10, 20), c('2026-12-12T15:00:00Z', 30, 0)]);
	assert.equal(f.pricePerKwh, 2);
	assert.equal(f.kwh, 40);
	assert.equal(energyFacts([c('2026-12-11T15:00:00Z', 10, 0)]).pricePerKwh, null);
});
test('the day follows São Paulo, even right after midnight in UTC', () => {
	// 01:30 UTC on Saturday is still Friday night in São Paulo.
	const f = energyFacts([c('2026-12-12T01:30:00Z'), c('2026-12-11T15:00:00Z'), c('2026-12-18T15:00:00Z'), c('2026-12-14T15:00:00Z')]);
	assert.equal(f.day, 'Sexta-feira');
});
test('no favourite day with few charges or a tie', () => {
	assert.equal(energyFacts([c('2026-12-11T15:00:00Z'), c('2026-12-18T15:00:00Z'), c('2026-12-25T15:00:00Z')]).day, null);
	assert.equal(energyFacts(['11', '12', '18', '19'].map(d => c('2026-12-' + d + 'T15:00:00Z'))).day, null);
});
test('no charges, no numbers that are not numbers', () => {
	const f = energyFacts([]);
	assert.deepEqual([f.kwh, f.averageKwh, f.pricePerKwh, f.day], [0, 0, null, null]);
});
test('ranges and the winning day come from the real charges', () => {
	const f = energyFacts([c('2026-12-13T15:00:00Z', 9, 18), c('2026-12-20T15:00:00Z', 13, 0), c('2026-12-06T15:00:00Z', 10, 15), c('2026-12-08T15:00:00Z', 10, 18)]);
	assert.deepEqual(f.kwhRange, { min: 9, max: 13 });
	assert.deepEqual(f.priceRange, { min: 1.5, max: 2 });
	assert.deepEqual([f.day, f.dayIndex, f.dayCount], ['Domingo', 0, 3]);
	assert.deepEqual([energyFacts([]).kwhRange, energyFacts([]).dayIndex], [null, -1]);
	assert.equal(weekdayOf('2026-12-12T01:30:00Z'), 5);
	assert.equal(priceOf(c('2026-12-12T01:30:00Z', 10, 0)), null);
});
