// Input: Sketchfab GLBs simplified with gltfpack -si 0.23 -km -ke -noq.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { join } from 'node:path';

for (const [model, uid, body, glass] of [
	['song-plus', '6cf3e9a4c5b0421ba98777973395f2c2', 'BYD_Song_Plus_Car_Paint_shader.001', 'BYD_Song_Plus_Car_Glass_FrontWindowShield_shader.001'],
	['ora-03', '97956f36470c4ec4aa5a85164d2e22f3', '0100_SteelBlue', '0102_RoyalBlue'],
	['haval-h6', '5f4841ba0ea344b0b78f1938c6f3dd37', 'mat1', 'mat4'],
]) {
	const input = readFileSync(join(process.argv[2], model + '-packed.glb'));
	const end = 20 + input.readUInt32LE(12);
	const doc = JSON.parse(input.toString('utf8', 20, end));
	const credits = doc.asset.extras;
	assert(credits.author && credits.source.endsWith(uid) && credits.license.startsWith('CC-BY-4.0 '));
	if (model === 'song-plus') {
		for (const material of doc.materials) {
			if (/Glass_(Headlamp|ReerLight)/.test(material.name)) {
				material.alphaMode = 'BLEND';
				material.pbrMetallicRoughness.baseColorFactor = [0.45, 0.55, 0.61, 0.22];
			}
		}
		const paint = doc.materials.findIndex(m => m.name === body);
		const windows = doc.materials.findIndex(m => m.name === glass);
		for (const mesh of doc.meshes) {
			for (const part of mesh.primitives) {
				const name = doc.materials[part.material].name;
				if (name.includes('_Car_Paint_')) part.material = paint;
				if (/_Car_Glass.*(DoorGlass|Window|Skylight)/.test(name)) part.material = windows;
			}
		}
		const root = doc.nodes.push({ children: doc.scenes[0].nodes, scale: [3.92, 3.92, 3.92] });
		doc.scenes[0].nodes = [root - 1];
	} else {
		assert.deepEqual(doc.nodes, [{ mesh: 0 }]);
	}
	if (model === 'haval-h6') {
		doc.nodes[0].rotation = [0, 1, 0, 0];
		doc.nodes[0].scale = [0.001, 0.001, 0.001];
		credits.author = 'GARAGISTA (' + credits.author + ')';
	}
	credits.changes = 'Flashub: mesh simplification, orientation, paint and glazing.';
	doc.materials.find(m => m.name === body).name = 'BodyPaint';
	const window = doc.materials.find(m => m.name === glass);
	window.name = 'Windows';
	window.alphaMode = 'BLEND';
	window.pbrMetallicRoughness = {
		baseColorFactor: [0.014, 0.033, 0.052, 0.91], metallicFactor: 0.4, roughnessFactor: 0.12,
	};
	const json = Buffer.from(JSON.stringify(doc));
	const padded = Buffer.alloc(Math.ceil(json.length / 4) * 4, 32);
	json.copy(padded);
	const output = Buffer.concat([input.subarray(0, 20), padded, input.subarray(end)]);
	output.writeUInt32LE(output.length, 8);
	output.writeUInt32LE(padded.length, 12);
	const brand = model === 'song-plus' ? 'byd' : 'gwm';
	writeFileSync('apps/web/public/vehicles/' + brand + '/' + model + '.glb', output);
}
