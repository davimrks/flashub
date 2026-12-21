import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paints } from '../src/lib/vehicle-colors.ts';

test('paletas identificam edição e origem, sem amostras repetidas', () => {
	assert.deepEqual(Object.keys(paints).sort(), [
		'BYD Atto 2',
		'BYD Dolphin',
		'BYD Dolphin Mini',
		'BYD King',
		'BYD Seal',
		'BYD Song Plus',
		'BYD Song Pro',
		'GWM Haval H6',
		'GWM Ora 03',
		'GWM Ora 5',
	]);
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
	assert.deepEqual(Object.keys(paints['BYD Song Pro'].colors), ['Branco', 'Cinza', 'Azul', 'Preto']);
	assert.ok(!paints['BYD Song Plus'].colors.Azul);
	assert.deepEqual(Object.keys(paints['BYD Atto 2'].colors).sort(), [
		'Malachite Darkcyan (GS)',
		'Obsidian Black',
		'Skiing White',
		'Time Grey',
	]);
});

test('Dolphin Mini GL/GS e Dolphin GS usam apenas a paleta das fichas atuais da BYD Brasil', () => {
	assert.deepEqual(Object.keys(paints['BYD Dolphin Mini'].colors).sort(), [
		'Apricity White',
		'Glacier Blue',
		'Obsidian Black',
		'Sprout Green',
	]);
	assert.deepEqual(Object.keys(paints['BYD Dolphin'].colors).sort(), [
		'Delan Black',
		'Dolphin Grey',
		'Sand White',
	]);
});
