import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export async function mountCar(host: HTMLDivElement, signal: AbortSignal) {
	const response = await fetch('/vehicles/byd/dolphin.glb', { signal });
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
	if (!paints.size) throw Error('Pintura indisponível');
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
	const floor = (-center.getSize(new T.Vector3()).y * scale) / 2;
	function panel(width: number, height: number, x: number, y: number, z: number, color: number, horizontal = false) {
		const material = new T.MeshBasicMaterial({ color });
		materials.add(material);
		const mesh = new T.Mesh(new T.PlaneGeometry(width, height), material);
		mesh.position.set(x, y, z);
		if (horizontal) mesh.rotation.x = -Math.PI / 2;
		scene.add(mesh);
		return mesh;
	}
	panel(30, 30, 0, floor, 0, 0x24342f, true);
	panel(30, 10, 0, floor + 5, -4, 0x101d1c);
	for (let i = -6; i <= 6; i++) {
		panel(0.012, 10, i, floor + 5, -3.99, 0x32433e);
		panel(0.012, 16, i, floor + 0.001, 0, 0x17251e, true);
		panel(18, 0.012, 0, floor + 0.001, i, 0x17251e, true);
	}
	for (const side of [-1, 1]) {
		panel(0.045, 3, side * 2.8, floor + 1.5, -3.96, 0xd4ee88);
		panel(0.045, 8, side * 2.8, floor + 0.004, 0, 0x8ea878, true);
	}
	const shade = document.createElement('canvas');
	shade.width = shade.height = 128;
	const ctx = shade.getContext('2d')!;
	const gradient = ctx.createRadialGradient(64, 64, 24, 64, 64, 64);
	gradient.addColorStop(0, '#000f');
	gradient.addColorStop(0.46, '#000c');
	gradient.addColorStop(1, '#0000');
	ctx.fillStyle = gradient;
	ctx.fillRect(0, 0, 128, 128);
	const shadow = panel(3.25, 5.75, 0, floor + 0.01, 0, 0xffffff, true);
	shadow.material.map = new T.CanvasTexture(shade);
	shadow.material.transparent = true;
	shadow.material.depthWrite = false;
	turn.add(shadow);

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
		camera.zoom = Math.min(1.12, camera.aspect * 0.75);
		camera.updateProjectionMatrix();
		draw();
	});
	function dispose() {
		resize.disconnect();
		cancelAnimationFrame(frame);
		renderer.domElement.remove();
		reflection.dispose();
		scene.traverse((o) => {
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
