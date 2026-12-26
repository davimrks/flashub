import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { artOf } from '../src/lib/car-art.ts';
import { paints } from '../src/lib/vehicle-colors.ts';

test('todo carro com modelo publicado tem arte em todas as cores de fábrica', () => {
	for (const name of ['BYD Dolphin Mini', 'BYD Song Pro', 'BYD Song Plus', 'GWM Ora 03', 'GWM Haval H6'])
		for (const color of Object.values(paints[name].colors)) {
			const [url] = artOf(name, color, paints[name].colors, false);
			assert(existsSync(new URL('../public' + url, import.meta.url)), url);
		}
});
test('modelo de uso não comercial só aparece neste computador', () => {
	const { colors } = paints['BYD Dolphin'];
	assert.deepEqual(artOf('BYD Dolphin', '#727981', colors, false), []);
	assert.deepEqual(artOf('BYD Dolphin', '#727981', colors, true), ['/local-previews/art/byd-dolphin-727981.webp']);
	assert.equal(artOf('BYD Song Plus', '#727981', paints['BYD Song Plus'].colors, true).length, 2);
});
test('cor antiga usa a mais próxima, e carro sem modelo não ganha arte de outro', () => {
	assert.deepEqual(artOf('BYD Dolphin', '#101010', paints['BYD Dolphin'].colors, true), ['/local-previews/art/byd-dolphin-15181c.webp']);
	assert.deepEqual(artOf('GWM Ora 5', '#ffffff', paints['GWM Ora 5'].colors, true), []);
	assert.deepEqual(artOf('Marca Modelo', '#ffffff', undefined, true), []);
});
