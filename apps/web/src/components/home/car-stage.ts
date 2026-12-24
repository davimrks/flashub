import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export async function mountCar(host: HTMLDivElement, signal: AbortSignal) {
	const response = await fetch('/vehicles/gwm/ora-03.glb', { signal });
	if (!response.ok) throw Error();
	const { scene: car } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
	const materials = new Set<T.Material>();
	const paints = new Set<T.MeshStandardMaterial>();
	car.traverse((o) => {
		if (o instanceof T.Mesh)
			for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
				materials.add(m);
				if (m.name === 'BodyPaint') {
					m.map = null;
					m.metalness = 0.6;
					m.roughness = 0.23;
					paints.add(m);
				}
			}
	});
	const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(32, 1, 0.1, 80);
	const env = new RoomEnvironment(),
		gen = new T.PMREMGenerator(renderer),
		reflection = gen.fromScene(env);
	scene.environment = reflection.texture;
	env.dispose();
	gen.dispose();
	const center = new T.Box3().setFromObject(car);
	const scale = 4.2 / center.getSize(new T.Vector3()).z;
	car.position.copy(center.getCenter(new T.Vector3())).multiplyScalar(-scale);
	car.scale.multiplyScalar(scale);
	const turn = new T.Group();
	turn.add(car);
	scene.add(turn);
	const sun = new T.DirectionalLight(0xfff8ed, 2.4);
	sun.position.set(3, 5, 4);
	scene.add(sun);
	renderer.setPixelRatio(Math.min(1.4, devicePixelRatio));
	camera.position.set(0, 1.5, 7);
	camera.lookAt(0, 0, 0);
	let frame = 0;
	function draw() {
		if (!frame)
			frame = requestAnimationFrame(() => {
				frame = 0;
				renderer.render(scene, camera);
			});
	}
	const resize = new ResizeObserver(() => {
		const { clientWidth: w, clientHeight: h } = host;
		if (!w || !h) return;
		renderer.setSize(w, h, false);
		camera.aspect = w / h;
		camera.zoom = Math.min(1.38, camera.aspect * 0.79);
		camera.updateProjectionMatrix();
		draw();
	});
	function dispose() {
		resize.disconnect();
		cancelAnimationFrame(frame);
		renderer.domElement.remove();
		reflection.dispose();
		car.traverse((o) => {
			if (o instanceof T.Mesh) o.geometry.dispose();
		});
		materials.forEach((m) => {
			for (const v of Object.values(m)) if (v instanceof T.Texture) v.dispose();
			m.dispose();
		});
		renderer.dispose();
	}
	if (signal.aborted) {
		dispose();
		return;
	}
	signal.addEventListener('abort', dispose, { once: true });
	host.append(renderer.domElement);
	resize.observe(host);
	return (degrees: number, color: string) => {
		turn.rotation.y = (degrees * Math.PI) / 180;
		paints.forEach((m) => m.color.set(color));
		draw();
	};
}
