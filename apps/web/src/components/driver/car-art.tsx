import { useEffect, useState } from 'react';
import { paints } from '@/lib/vehicle-colors';
import { artOf } from '@/lib/car-art';
import { loadCar, uploadedModel } from './vehicle-asset';
import type { Vehicle } from './vehicle';

const EMPTY = '/vehicles/art/garagem.webp';
const WIDTH = 1600, HEIGHT = 688;
/** Pictures taken here, kept while the app is open. */
const shots = new Map<string, string>();

/** Same place and lens as tools/car-art/render.py, for models an administrator uploads: only the car, over the empty garage. */
async function shoot(vehicle: Vehicle, signal: AbortSignal) {
	const car = await loadCar(vehicle, signal);
	if (!car) return '';
	const [T, { RoomEnvironment }] = await Promise.all([import('three'), import('three/examples/jsm/environments/RoomEnvironment.js')]);
	const renderer = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
	try {
		renderer.setSize(WIDTH, HEIGHT, false);
		renderer.toneMapping = T.ACESFilmicToneMapping;
		const scene = new T.Scene();
		const light = new T.PMREMGenerator(renderer);
		const room = new RoomEnvironment();
		const reflection = light.fromScene(room, 0.04);
		scene.environment = reflection.texture;
		scene.environmentIntensity = 0.75;
		const front = new T.DirectionalLight(0xfff6e4, 1.6);
		front.position.set(0, 5, 6);
		scene.add(front, car);
		const camera = new T.PerspectiveCamera((2 * Math.atan(((18 / 54) * HEIGHT) / WIDTH) * 180) / Math.PI, WIDTH / HEIGHT, 0.1, 60);
		camera.position.set(0, 1.25, 9.6);
		camera.rotation.x = -Math.PI / 180;
		camera.setViewOffset(WIDTH, HEIGHT, -0.2 * WIDTH, 0.02 * WIDTH, WIDTH, HEIGHT);
		renderer.render(scene, camera);
		const url = renderer.domElement.toDataURL('image/webp', 0.9);
		car.traverse((o) => {
			if (!(o instanceof T.Mesh)) return;
			o.geometry.dispose();
			for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
				for (const value of Object.values(m)) if (value instanceof T.Texture) value.dispose();
				m.dispose();
			}
		});
		room.dispose();
		light.dispose();
		reflection.dispose();
		return url;
	} finally {
		renderer.dispose();
		renderer.forceContextLoss();
	}
}

/** The driver's car in a lit garage, behind the position. Without a real model of it, the garage waits empty. */
export function CarArt({ vehicle }: { vehicle: Vehicle }) {
	const name = vehicle.brand + ' ' + vehicle.model;
	const key = name + vehicle.color;
	const [found, setFound] = useState<{ key: string; list: string[] }>();
	useEffect(() => {
		const request = new AbortController();
		const ready = (list: string[]) => { if (!request.signal.aborted) setFound({ key, list }); };
		const drawn = artOf(name, vehicle.color, paints[name]?.colors, ['localhost', '127.0.0.1'].includes(location.hostname));
		if (shots.has(key)) ready([shots.get(key)!]);
		else uploadedModel(name, request.signal)
			.then(async (record) => {
				if (!record) return ready(drawn);
				const shot = await shoot(vehicle, request.signal);
				if (shot) shots.set(key, shot);
				ready(shot ? [shot] : drawn);
			})
			.catch(() => ready(drawn));
		return () => request.abort();
		// The key says everything that changes the picture.
	}, [key]); // eslint-disable-line react-hooks/exhaustive-deps
	const list = found?.key === key ? found.list : [];
	return (
		<div className="rank-art" aria-hidden="true">
			<img src={EMPTY} alt="" width={WIDTH} height={HEIGHT} />
			{/* A picture that is not on this server gives way to the next one. */}
			{list[0] && <img key={list[0]} src={list[0]} alt="" width={WIDTH} height={HEIGHT} onError={() => setFound({ key, list: list.slice(1) })} />}
		</div>
	);
}
