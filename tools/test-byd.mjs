import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Box3, Vector3 } from 'three';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
// Node has no bitmap decoder. Browser tests cover embedded textures.
globalThis.self = globalThis;
globalThis.createImageBitmap = async () => ({ width: 1, height: 1, close() {} });
for (const [brand, models] of Object.entries({
	gwm: ['ora-03', 'haval-h6'],
	byd: ['dolphin-mini', 'song-plus', 'song-pro'],
})) {
	// Only real models with a known author ship with the site.
	const files = await readdir('apps/web/public/vehicles/' + brand);
	assert.deepEqual(files.sort(), models.map((model) => model + '.glb').sort());
	for (const model of models) {
		const file = await readFile('apps/web/public/vehicles/' + brand + '/' + model + '.glb');
		const { scene, asset } = await new GLTFLoader().parseAsync(
			file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
			'',
		);
		assert.match(asset.extras.license, /^CC-BY-4.0/);
		if (model === 'song-pro') assert.match(asset.extras.source, /6cf3e9a4c5b0421ba98777973395f2c2/);
		if (model === 'song-plus') assert.match(asset.extras.source, /46546075cf4a40d4b75f010685168b9f/);
		assert(asset.extras.author && asset.extras.source && asset.extras.changes);
		assert(file.byteLength < 6000000);
		const size = new Box3().setFromObject(scene).getSize(new Vector3());
		let windows = false;
		let changed = 0;
		scene.traverse((o) => {
			if (!o.isMesh) return;
			assert(o.geometry.attributes.position.array.every(Number.isFinite));
			if (o.material.name === 'Windows') windows = o.material.transparent && o.material.opacity < 1;
			const original = o.material.color.getHex();
			if (o.material.name === 'BodyPaint') {
				changed++;
				o.material.color.set('#d11372');
			}
			assert.equal(o.material.color.getHex(), o.material.name === 'BodyPaint' ? 0xd11372 : original);
		});
		assert(windows);
		if (model === 'song-pro') assert(changed >= 1);
		else assert.equal(changed, 1);
		assert(size.x > 1.6 && size.x < 2.6 && size.y > 1.4 && size.y < 2.1 && size.z > 3.7 && size.z < 5.6);
		console.log(
			model,
			scene.children[0].children.length,
			size.toArray().map((n) => n.toFixed(2)),
		);
	}
}
