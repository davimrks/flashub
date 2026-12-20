import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paints } from '../src/lib/vehicle-colors.ts';

test('paletas identificam edição e origem, sem amostras repetidas', () => {
	assert.equal(Object.keys(paints).length, 15);
	for (const entry of Object.values(paints)) {
		assert.ok(entry.version);
		assert.equal(new URL(entry.source).protocol, 'https:');
		const sample = Object.values(entry.colors);
		assert.ok(sample.length > 0);
		assert.equal(new Set(sample).size, sample.length);
		for (const hex of sample) assert.match(hex, /^#[0-9a-f]{6}$/);
	}
});
test('pintura do BYD fica restrita ao modelo selecionado', () => {
	assert.ok(paints['BYD Seal'].colors['Glacier Blue']);
	assert.ok(!paints['BYD Dolphin'].colors['Glacier Blue']);
	assert.ok(paints['BYD King'].colors['Inkstone Blue']);
	assert.ok(!paints['BYD Song Plus'].colors['Inkstone Blue']);
	assert.ok(paints['BYD Atto 2'].colors['Hiking Green']);
});
