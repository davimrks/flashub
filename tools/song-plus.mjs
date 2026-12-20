// Convert the vertex-painted 3D Builder source from the Sketchfab ZIP.
// Run node tools/song-plus.mjs path/to/source.glb intermediate.glb
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
globalThis.FileReader = class {
	readAsArrayBuffer(blob) {
		blob.arrayBuffer().then((data) => {
			this.result = data;
			this.onloadend();
		});
	}
};
const source = readFileSync(process.argv[2]);
const offset = 20 + source.readUInt32LE(12);
const doc = JSON.parse(source.toString('utf8', 20, offset));
assert.equal(doc.asset.generator, '3D Builder');
assert.deepEqual(
	doc.accessors.map((a) => a.count),
	[252468, 252468, 1433493],
);
function attribute(slot, Type, width) {
	const acc = doc.accessors[slot];
	return new Type(
		source.buffer,
		source.byteOffset + offset + 8 + doc.bufferViews[acc.bufferView].byteOffset,
		acc.count * width,
	);
}
const xyz = attribute(0, Float32Array, 3);
const colors = attribute(1, Uint32Array, 1);
const indices = attribute(2, Uint32Array, 1);
const parts = {
	BodyPaint: ['#eeeeee', 0.5, 0.25],
	Windows: ['#13212d', 0.42, 0.12],
	Tire: ['#141618', 0.08, 0.69],
	Chrome: ['#c6c9cb', 0.82, 0.24],
	Grille: ['#32383b', 0.65, 0.29],
	Tail: ['#c00820', 0.36, 0.15],
};
const groups = Object.fromEntries(Object.keys(parts).map((key) => [key, []]));
function surface(i) {
	switch (colors[i]) {
		case 0xffffffff:
			return 'BodyPaint';
		case 0xffbcbcbc:
			return 'Chrome';
		case 0xff808080:
			return 'Grille';
		case 0xff150088:
			return 'Tail';
		case 0xff000000:
			return xyz[i * 3 + 2] > 0.026 ? 'Windows' : 'Tire';
		default:
			throw Error('Unexpected vertex color');
	}
}
for (let i = 0; i < indices.length; i += 3) {
	const [a, b, c] = indices.subarray(i, i + 3);
	groups[surface(a)].push(a, b, c);
}
const scene = new T.Scene();
for (const [name, faces] of Object.entries(groups)) {
	const [color, metalness, roughness] = parts[name];
	const material = new T.MeshStandardMaterial({
		name,
		color,
		metalness,
		roughness,
		side: T.DoubleSide,
		transparent: name === 'Windows',
		opacity: name === 'Windows' ? 0.94 : 1,
	});
	const positions = [],
		lookup = new Map();
	const remapped = faces.map((i) => {
		if (!lookup.has(i)) {
			lookup.set(i, positions.length / 3);
			positions.push(xyz[3 * i] * 39.2, xyz[3 * i + 2] * 39.2, -xyz[3 * i + 1] * 39.2);
		}
		return lookup.get(i);
	});
	const geo = new T.BufferGeometry();
	geo.setIndex(remapped);
	geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
	geo.computeVertexNormals();
	scene.add(new T.Mesh(geo, material));
}
const out = await new GLTFExporter().parseAsync(scene, { binary: true });
writeFileSync(process.argv[3], new Uint8Array(out));
