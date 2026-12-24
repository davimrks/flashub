import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { cars, type Vehicle } from './vehicle';

export function inspectModel(buffer: ArrayBuffer) {
	const data = new DataView(buffer);
	if (
		buffer.byteLength > 12000000 ||
		buffer.byteLength < 24 ||
		data.getUint32(0, true) !== 0x46546c67 ||
		data.getUint32(4, true) !== 2 ||
		data.getUint32(8, true) !== buffer.byteLength
	)
		throw Error('Escolha um arquivo GLB 2.0 de até 12 MB.');
	const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, data.getUint32(12, true))));
	if (
		!doc.meshes?.length ||
		[...(doc.buffers || []), ...(doc.images || [])].some((x) => x.uri) ||
		doc.extensionsRequired?.some((k: string) => /draco|meshopt|basisu/i.test(k))
	)
		throw Error('Exporte o GLB com malha sem compressão e texturas incorporadas.');
	return (doc.materials || []).map((m: { name?: string }) => m.name || '').filter(Boolean) as string[];
}

export async function loadCar(vehicle: Vehicle, signal: AbortSignal, bundledOnly = false) {
	const key = vehicle.brand + ' ' + vehicle.model;
	const local =
		!['BYD King', 'BYD Atto 2'].includes(key) &&
		cars.some(([brand, model]) => brand === vehicle.brand && model === vehicle.model)
			? '/vehicles/' +
				vehicle.brand.toLowerCase() +
				'/' +
				vehicle.model.toLowerCase().replaceAll(' ', '-') +
				'.glb'
			: null;
	const list = bundledOnly ? null : await pb
		.collection('vehicle_models')
		.getList(1, 1, { filter: pb.filter('model_key={:key}', { key }), requestKey: null, signal })
		.catch((err) => {
			if (signal.aborted) throw err;
			return null;
		});
	const record = list?.items[0];
	// Never include evaluation meshes in the deployment or request them outside local development.
	const samples: Record<string, [string, string]> = {
		'BYD Song Plus': ['song-plus', 'CarPaint'],
		'BYD Seal': ['seal', 'Car_Paint'],
		'BYD Dolphin': ['dolphin', 'CarPaint_1'],
		'BYD King': ['king', 'CarPaint'],
	};
	const sample =
		!bundledOnly && import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(location.hostname) && !record
			? samples[key]
			: undefined;
	const preview = sample
		? await fetch('/local-previews/' + sample[0] + '.glb', { signal }).catch(() => null)
		: null;
	const available = preview?.ok && !preview.headers.get('content-type')?.includes('text/html');
	if (!available && !record && !local) return;
	const url = record
		? pb.files.getURL(record, record.asset, { token: await pb.files.getToken() })
		: local!;
	const res = available ? preview : await fetch(url, { signal });
	const paint = available ? sample![1] : record ? record.paint : 'BodyPaint';
	if (!res.ok) throw Error('Modelo indisponível.');
	const buffer = await res.arrayBuffer();
	inspectModel(buffer);
	const [T, { GLTFLoader }] = await Promise.all([
		import('three'),
		import('three/examples/jsm/loaders/GLTFLoader.js'),
	]);
	const manager = new T.LoadingManager();
	manager.setURLModifier((url) => {
		if (!url.startsWith('blob:')) throw Error('Referência externa no modelo.');
		return url;
	});
	const gltf = await new GLTFLoader(manager).parseAsync(buffer, '');
	const car = gltf.scene;
	car.userData.bundled = !record;
	car.userData.localPreview = !!available;
	if (!record) car.userData.creator = gltf.asset.extras?.author?.split(' (')[0];
	car.rotation.y = ((record?.yaw || 0) * Math.PI) / 180;
	const bounds = new T.Box3().setFromObject(car),
		size = bounds.getSize(new T.Vector3());
	if (!Number.isFinite(size.length()) || Math.min(size.x, size.y, size.z) <= 0)
		throw Error('Geometria inválida.');
	const scale = Math.min(
		available && size.z < 0.1 ? 100 : record ? Infinity : 1.08,
		2.4 / size.x,
		5.05 / size.z,
		2.1 / size.y,
	);
	const center = bounds.getCenter(new T.Vector3());
	car.scale.multiplyScalar(scale);
	car.position.set(-center.x * scale, 0.035 - bounds.min.y * scale, 0.15 - center.z * scale);
	car.traverse((obj) => {
		if (!(obj instanceof T.Mesh)) return;
		for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) {
			if (
				paint &&
				(m.name === paint || (available && key === 'BYD Dolphin' && m.name === 'PCrPaint_2')) &&
				m.color
			) {
				m.color.set(vehicle.color);
				if (!record) {
					const enamel = new T.MeshPhysicalMaterial({
						name: m.name,
						color: m.color,
						metalness: 0.58,
						roughness: 0.27,
						clearcoat: 1,
						clearcoatRoughness: 0.115,
						envMapIntensity: 1.12,
						side: m.side,
					});
					obj.material = enamel;
					m.dispose();
				}
			}
			if (!record && m.name === 'Windows') {
				m.depthWrite = false;
				m.envMapIntensity = 0.68;
			}
		}
	});
	return car;
}
