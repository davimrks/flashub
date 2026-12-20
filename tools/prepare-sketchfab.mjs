import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

// Run gltfpack first. Preserve the source attribution and normalize the paint slot.
const models = {
	'song-plus': { id: '46546075cf4a40d4b75f010685168b9f', paint: 'BodyPaint', glass: 'Windows' },
	'dolphin-mini': {
		id: 'c4a97baaadda487faa7ed90ecd1b057d',
		paint: 'Carro_Pintura',
		glass: 'Carro_Vidros2',
	},
};
const [, , name, source, optimized] = process.argv;
const spec = models[name];
assert(spec, 'Unsupported model');
function read(path) {
	const data = readFileSync(path);
	assert.equal(data.toString('ascii', 0, 4), 'glTF');
	const end = 20 + data.readUInt32LE(12);
	return { doc: JSON.parse(data.toString('utf8', 20, end)), bin: data.subarray(end) };
}
let { extras } = read(source).doc.asset;
if (name === 'song-plus') {
	assert.equal(
		createHash('sha256').update(readFileSync(source)).digest('hex'),
		'983acb5b4667ca13d47b19b02825c5b623f877711cd4ec1b24c6a3a0a47876cc',
	);
	extras = {
		title: '2023 BYD Song Plus',
		author: 'Nazh Design (https://sketchfab.com/NazhDesign)',
		source: 'https://sketchfab.com/3d-models/2023-byd-song-plus-' + spec.id,
		license: 'CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/)',
	};
}
assert(extras.source.endsWith(spec.id) && extras.license.startsWith('CC-BY-4.0'));
const { doc, bin } = read(optimized);
doc.asset.extras = {
	...extras,
	changes: 'Flashub: simplified geometry, custom body paint and glazing.',
};
const paint = doc.materials.find((m) => m.name === spec.paint);
const glass = doc.materials.find((m) => m.name === spec.glass);
assert(paint && glass);
paint.name = 'BodyPaint';
glass.name = 'Windows';
glass.alphaMode = 'BLEND';
if (name !== 'song-plus')
	glass.pbrMetallicRoughness = {
		baseColorFactor: [0.045, 0.08, 0.105, 0.46],
		metallicFactor: 0.25,
		roughnessFactor: 0.14,
	};
const json = Buffer.from(JSON.stringify(doc));
const header = Buffer.alloc(20 + Math.ceil(json.length / 4) * 4, 32);
header.write('glTF');
header.writeUInt32LE(2, 4);
header.writeUInt32LE(header.length + bin.length, 8);
header.writeUInt32LE(header.length - 20, 12);
header.write('JSON', 16);
json.copy(header, 20);
assert(header.length + bin.length <= 12000000);
writeFileSync('apps/web/public/vehicles/byd/' + name + '.glb', Buffer.concat([header, bin]));
