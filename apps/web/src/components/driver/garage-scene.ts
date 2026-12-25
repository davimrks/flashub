import { garageSurfaces, projectSurface } from './garage-surfaces';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function garageScene(
	host: HTMLElement,
	buttons: HTMLButtonElement[],
	initial: string,
	/** Always a real model. Without one the bay stays empty: no car is ever drawn in its place. */
	actual?: T.Group,
) {
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(36, 1, 0.1, 100);
	const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
	const renderer = new T.WebGLRenderer({
		antialias: !mobile,
		alpha: true,
		powerPreference: mobile ? 'default' : 'high-performance',
	});
	renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
	renderer.domElement.setAttribute('aria-hidden', 'true');
	renderer.toneMapping = T.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 0.95;
	const env = new RoomEnvironment(),
		pmrem = new T.PMREMGenerator(renderer);
	// Large softboxes form continuous reflections across the clearcoat and glass.
	for (const d of [-1, 1]) {
		const softbox = new T.Mesh(
			new T.PlaneGeometry(1.05, 7),
			new T.MeshBasicMaterial({ color: new T.Color(5.8, 6.1, 6.4), side: T.DoubleSide }),
		);
		softbox.position.set(d * 3, 3.6, 1.8);
		softbox.lookAt(0, 0, 0);
		softbox.rotateZ(d * 0.41);
		env.add(softbox);
	}
	const reflection = pmrem.fromScene(env, 0.025);
	scene.environment = reflection.texture;
	scene.environmentIntensity = 0.72;
	env.dispose();
	pmrem.dispose();
	scene.background = new T.Color('#152124');
	host.prepend(renderer.domElement);
	const room = new T.Group();
	scene.add(room);
	const mat = (color: string, metalness = 0.16) => new T.MeshStandardMaterial({ color, metalness, roughness: 0.42 });
	const neon = new T.MeshBasicMaterial({ color: initial }),
		led = new T.MeshBasicMaterial({ color: '#e0fcff' });
	const floor = mat('#222a30'),
		steel = mat('#67818b'),
		black = mat('#0b1016'),
		rubber = mat('#12171b');
	function mesh(geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, parent = room) {
		const obj = new T.Mesh(geo, m);
		obj.position.set(x, y, z);
		parent.add(obj);
		return obj;
	}
	const box = (x: number, y: number, z: number, w: number, h: number, d: number, m: T.Material, r = 0, g = room) =>
		mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z, g);
	const cyl = (x: number, y: number, z: number, rt: number, rb: number, h: number, m: T.Material, g = room) =>
		mesh(new T.CylinderGeometry(rt, rb, h, 32), m, x, y, z, g);
	function tube(points: number[][], r: number, m: T.Material, g = room) {
		const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
		return mesh(new T.TubeGeometry(curve, 38, r, 8, false), m, 0, 0, 0, g);
	}
	scene.add(new T.HemisphereLight(0xdff5ff, 0x8497a9, 1.65));
	const sun = new T.DirectionalLight(0xfff8ef, 2.45);
	sun.position.set(3, 8, 6);
	scene.add(sun);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFShadowMap;
	renderer.shadowMap.autoUpdate = false;
	renderer.shadowMap.needsUpdate = true;
	sun.castShadow = true;
	sun.shadow.mapSize.setScalar(mobile ? 512 : 1024);
	Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.2, far: 20 });
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.normalBias = 0.022;
	sun.shadow.bias = -0.00025;
	sun.shadow.radius = 3;
	sun.shadow.intensity = 0.64;
	floor.roughness = 0.34;
	floor.metalness = 0.23;
	const rim = new T.DirectionalLight(0x98cdff, 2);
	rim.position.set(-4, 4, -6);
	scene.add(rim);
	const accent = new T.PointLight(initial, 6, 6);
	accent.position.set(0, 2, -2);
	room.add(accent);
	const wall = mat('#18242a');
	// Workshop floor and floating plinth
	box(0, -0.23, 0, 9.7, 0.44, 6.8, black, 0.12);

	for (let i = 0; i < 8; i++)
		for (let j = 0; j < 6; j++) box((i - 3.5) * 1.2, 0, (j - 2.5) * 1.12, 1.188, 0.06, 1.107, floor);
	for (const x of [-1.68, 1.68]) box(x, 0.036, 0.4, 0.046, 0.012, 6, steel);
	box(0, 0.16, -3, 9.4, 0.25, 0.15, black);
	box(0, 0.3, -2.93, 9.2, 0.024, 0.03, neon);
	// Dark staggered grille. The two light tracks follow the driver's accent.
	const signY = 2.55,
		signHeight = 0.91;
	const gunmetal = mat('#20292c', 0.55);
	box(0, 1.77, -3.025, 2.82, 2.9, 0.12, black, 0.035);
	for (let i = -8; i <= 8; i++) {
		const x = i * 0.158;
		box(x, 1.77, -2.94, 0.124, 2.87, 0.08, gunmetal, 0.014);
	}
	for (const side of [-1, 1]) {
		box(side * 1.375, 1.77, -2.91, 0.025, 2.84, 0.018, neon);
		box(side * 0.94, signY, -2.878, 0.62, 0.018, 0.022, neon);
	}
	// Reuse the SVG path, stroke and theme of the header mark.
	const mark = document.querySelector<HTMLElement>('.brand-mark');
	const path = mark?.querySelector('svg path')?.getAttribute('d');
	const lime = mark ? getComputedStyle(mark).backgroundColor : '#d4ee88';
	if (mark && path) {
		const sign = document.createElement('canvas');
		sign.width = 340;
		sign.height = 360;
		const ctx = sign.getContext('2d')!;
		ctx.fillStyle = lime;
		ctx.beginPath();
		ctx.roundRect(0, 0, 340, 360, 110);
		ctx.fill();
		ctx.translate(170, 180);
		ctx.scale(200 / 24, 200 / 24);
		ctx.translate(-12, -12);
		const bolt = new Path2D(path);
		ctx.fillStyle = ctx.strokeStyle = getComputedStyle(mark).color;
		ctx.lineCap = ctx.lineJoin = 'round';
		ctx.lineWidth = 1.6;
		ctx.fill(bolt);
		ctx.stroke(bolt);
		const texture = new T.CanvasTexture(sign);
		texture.colorSpace = T.SRGBColorSpace;
		mesh(
			new T.PlaneGeometry((signHeight * 34) / 36, signHeight),
			new T.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
			0,
			signY,
			-2.78,
		);
	}
	const frameFinish = mat('#090c0d', 0.22);
	box(-2.86, 1.62, -2.79, 2.47, 2.25, 0.23, frameFinish, 0.05);
	box(-2.86, 1.62, -2.67, 2.34, 2.12, 0.04, black);
	const board = document.createElement('canvas');
	board.width = 768;
	board.height = 680;
	const chalk = board.getContext('2d')!;
	const slate = chalk.createRadialGradient(384, 320, 35, 384, 340, 490);
	slate.addColorStop(0, '#203940');
	slate.addColorStop(1, '#0a1418');
	chalk.fillStyle = slate;
	chalk.fillRect(0, 0, board.width, board.height);
	chalk.translate(board.width / 2, board.height / 2);
	chalk.lineCap = 'round';
	chalk.lineJoin = 'round';
	// Keep the route, the two drivers and the invitation on one optical axis.
	chalk.lineWidth = 4;
	chalk.strokeStyle = '#7caaa965';
	chalk.beginPath();
	chalk.arc(0, 0, 243, 0, Math.PI * 2);
	chalk.stroke();
	chalk.lineWidth = 7;
	chalk.strokeStyle = '#94d8c5';
	chalk.setLineDash([5, 18]);
	chalk.stroke(
		new Path2D('M-202 48 C-225 -51 -164 -131 -91 -150 M91 -150 C164 -131 225 -51 202 48 M-80 179 Q0 222 80 179'),
	);
	chalk.setLineDash([]);
	for (const x of [-167, 167]) {
		chalk.save();
		chalk.translate(x, 125);
		chalk.fillStyle = '#102329';
		chalk.strokeStyle = '#cdece5';
		chalk.beginPath();
		chalk.arc(0, 0, 78, 0, 2 * Math.PI);
		chalk.fill();
		chalk.stroke();
		chalk.beginPath();
		chalk.arc(0, -20, 22, 0, 2 * Math.PI);
		chalk.stroke();
		chalk.stroke(new Path2D('M-40 39 C-30 -5 30 -5 40 39'));
		chalk.restore();
	}
	chalk.fillStyle = lime;
	chalk.fill(new Path2D('M-128 -97 L132 -183 L56 45 L-8 -31 L-50 12 L-49 -63 Z'));
	chalk.strokeStyle = '#162c26';
	chalk.lineWidth = 8;
	chalk.stroke(new Path2D('M-54 -63 L105 -163 L-9 -33'));
	const slateMap = new T.CanvasTexture(board);
	slateMap.colorSpace = T.SRGBColorSpace;
	mesh(
		new T.PlaneGeometry(2.28, 2.06),
		new T.MeshBasicMaterial({ map: slateMap, toneMapped: false }),
		-2.86,
		1.62,
		-2.64,
	);
	box(-2.86, 0.59, -2.56, 2.36, 0.05, 0.22, frameFinish, 0.01);
	box(-2.27, 0.64, -2.53, 0.27, 0.055, 0.1, rubber, 0.01);
	box(-2.55, 0.635, -2.51, 0.15, 0.03, 0.03, led);
	// The workshop extends beyond the frame so the entire viewport is inside the bay.
	const graphite = mat('#1d272b', 0.32);
	floor.roughness = 0.47;
	box(0, -0.083, 2, 65, 0.2, 56, floor);
	for (let x = -15; x <= 15; x++) box(x * 1.2, 0.019, 3, 0.012, 0.002, 25, black);
	for (let z = -3; z < 14; z++) box(0, 0.019, z * 1.12, 40, 0.002, 0.012, black);
	box(2.55, 3, -3.22, 14.9, 6, 0.24, wall);
	box(-4.95, 4, 6, 0.36, 12, 20, wall);
	box(10, 4, 4, 0.26, 12, 22, wall);
	const ceiling = mat('#1d272b', 0.32);
	box(0, 5.7, 2, 36, 0.2, 16, ceiling);
	// The sectional door spans the entire right bay, including its seals.
	const gate = mat('#384549', 0.48);
	const left = 4.52,
		right = 9.87,
		mid = (left + right) / 2,
		span = right - left;
	box(mid, 1.93, -3.04, span, 3.84, 0.09, rubber);
	for (const edge of [left + 0.045, right - 0.045]) box(edge, 1.93, -2.96, 0.09, 3.84, 0.16, gunmetal, 0.012);
	box(mid, 3.87, -2.97, span, 0.12, 0.18, gunmetal, 0.014);
	for (let i = 0; i < 8; i++) {
		const y = 0.29 + i * 0.468;
		box(mid, y, -2.96, span - 0.2, 0.457, 0.112, gate, 0.018);
		box(mid, y - 0.218, -2.904, span - 0.24, 0.012, 0.012, gunmetal);
	}
	box(mid, 0.78, -2.894, 0.55, 0.105, 0.03, rubber, 0.018);
	box(mid, 0.806, -2.866, 0.45, 0.04, 0.055, steel, 0.008);
	const pedestal = mat('#1a1e20', 0.54);
	const brass = mat('#cea660', 0.86);
	const satin = mat('#b6bfc5', 0.81);
	// Two cantilevered shelves against the rear wall.
	const cabinet = new T.Group();
	cabinet.position.set(2.98, 0.59, -2.81);
	room.add(cabinet);
	for (let i = 0; i < 2; i++) {
		const y = 0.45 + i * 0.81;
		box(0, y, 0, 2.08, 0.074, 0.59, pedestal, 0.015, cabinet);
		for (const d of [-1, 1]) box(0.78 * d, y - 0.094, -0.196, 0.048, 0.135, 0.19, gunmetal, 0.006, cabinet);
		for (const side of [-1, 0, 1]) {
			const x = side * 0.62;
			const metal = side === 0 ? brass : satin;
			const size = side === 0 ? 1 : 0.77;
			const profile = [
				[0.116, 0],
				[0.127, 0.014],
				[0.094, 0.029],
				[0.041, 0.047],
				[0.027, 0.107],
				[0.056, 0.13],
				[0.038, 0.151],
				[0.115, 0.218],
				[0.153, 0.303],
				[0.16, 0.411],
				[0.17, 0.425],
				[0.158, 0.437],
				[0.148, 0.421],
				[0.135, 0.32],
				[0.09, 0.24],
				[0, 0.205],
			];
			const cup = new T.LatheGeometry(
				profile.map(([r, h]) => new T.Vector2(r * size, h * size)),
				32,
			);
			mesh(cup, metal, x, y + 0.135, 0, cabinet);
			for (const d of [-1, 1])
				tube(
					[
						[0.142, 0.375],
						[0.213, 0.39],
						[0.192, 0.283],
						[0.101, 0.222],
					].map(([r, h]) => [x + d * r * size, y + 0.135 + h * size, 0]),
					0.012,
					metal,
					cabinet,
				);
			box(x, y + 0.078, 0, 0.283, 0.114, 0.244, black, 0.012, cabinet);
			box(x, y + 0.075, 0.125, 0.173, 0.048, 0.003, metal, 0, cabinet);
		}
	}
	// Dual DC dispenser. Its screen is a static texture, with no per-frame canvas work.
	const kiosk = new T.Group();
	room.add(kiosk);
	kiosk.position.set(-3.03, 0, 1.22);
	kiosk.rotation.y = 0.2;

	const enamel = mat('#10191d', 0.46);
	// Recessed status strip follows the driver's accent.
	const bezel = mat('#223037', 0.72);
	box(0, 2.14, 0.008, 0.83, 0.105, 0.55, enamel, 0.045, kiosk);
	box(0, 2.138, 0.284, 0.62, 0.014, 0.008, neon, 0, kiosk);
	box(0, 0.09, 0, 0.96, 0.16, 0.69, rubber, 0.05, kiosk);
	box(0, 0.19, 0, 0.84, 0.06, 0.57, bezel, 0.02, kiosk);
	box(0, 1.17, 0, 0.82, 1.96, 0.53, enamel, 0.086, kiosk);
	box(0, 1.54, 0.235, 0.735, 1.15, 0.1, bezel, 0.04, kiosk);
	box(0, 1.54, 0.268, 0.704, 1.12, 0.06, black, 0.03, kiosk);
	// Recessed contactless reader below the glass.
	box(-0.135, 1.07, 0.301, 0.3, 0.125, 0.02, rubber, 0.012, kiosk);
	for (let i = 0; i < 3; i++)
		mesh(new T.TorusGeometry(0.02 + i * 0.013, 0.003, 4, 12, 1.6), led, -0.155, 1.07, 0.314, kiosk).rotation.z = -0.8;
	box(-0.052, 1.07, 0.314, 0.023, 0.008, 0.005, neon, 0, kiosk);
	const display = document.createElement('canvas');
	display.width = 512;
	display.height = 640;
	const lcd = display.getContext('2d')!;
	const screen = lcd.createRadialGradient(256, 297, 35, 256, 297, 346);
	screen.addColorStop(0, '#17323b');
	screen.addColorStop(1, '#050c11');
	lcd.fillStyle = screen;
	lcd.fillRect(0, 0, 512, 640);
	lcd.fillStyle = '#edf9fa';
	lcd.font = 'bold 48px Arial';
	lcd.fillText('Flashub', 16, 53);
	lcd.fillStyle = lime;
	lcd.font = 'bold 43px Arial';
	lcd.fillText('DC', 425, 51);
	lcd.textAlign = 'center';
	lcd.lineCap = 'round';
	lcd.beginPath();
	lcd.arc(256, 270, 168, Math.PI * 0.77, Math.PI * 2.23);
	lcd.strokeStyle = lime;
	lcd.lineWidth = 11;
	lcd.stroke();
	lcd.font = 'bold 132px Arial';
	lcd.fillStyle = 'white';
	lcd.fillText('150', 256, 310);
	lcd.font = 'bold 49px Arial';
	lcd.fillStyle = lime;
	lcd.fillText('kW', 256, 382);
	for (const [i, x] of [128, 384].entries()) {
		lcd.fillStyle = '#142a2e';
		lcd.beginPath();
		lcd.roundRect(x - 116, 472, 232, 150, 23);
		lcd.fill();
		lcd.fillStyle = '#f5ffff';
		lcd.font = 'bold 55px Arial';
		lcd.fillText('0' + (i + 1), x, 540);
		lcd.fillStyle = '#a8d1cc';
		lcd.font = 'bold 40px Arial';
		lcd.fillText('CCS2', x, 597);
	}
	const panel = new T.CanvasTexture(display);
	panel.colorSpace = T.SRGBColorSpace;
	mesh(
		new T.PlaneGeometry(0.64, 0.8),
		new T.MeshBasicMaterial({ map: panel, toneMapped: false }),
		0,
		1.615,
		0.3,
		kiosk,
	);
	mesh(new T.CircleGeometry(0.075, 24), mat('#ffba2a'), 0.195, 1.07, 0.303, kiosk);
	mesh(new T.CylinderGeometry(0.047, 0.047, 0.06, 24), mat('#de231b'), 0.195, 1.07, 0.338, kiosk).rotation.x =
		Math.PI / 2;
	for (let i = 0; i < 5; i++) box(0, 0.32 + i * 0.035, 0.268, 0.53, 0.014, 0.012, black, 0, kiosk);
	for (const d of [-1, 1]) {
		box(0.385 * d, 1.15, 0.227, 0.04, 1.76, 0.058, bezel, 0.013, kiosk);
		box(0.38 * d, 0.685, 0.262, 0.011, 0.72, 0.01, steel, 0, kiosk);
		box(0.415 * d, 1.29, 0.05, 0.105, 0.32, 0.23, black, 0.036, kiosk);
		tube(
			[
				[0.38 * d, 1.91, 0],
				[0.64 * d, 1.73, 0.03],
				[0.74 * d, 0.51, 0.07],
				[0.62 * d, 0.25, 0.22],
				[0.46 * d, 0.36, 0.39],
				[0.5 * d, 1.07, 0.36],
			],
			0.033,
			rubber,
			kiosk,
		);
		tube(
			[
				[0.5 * d, 1.05, 0.36],
				[0.51 * d, 1.24, 0.36],
				[0.46 * d, 1.31, 0.17],
			],
			0.06,
			black,
			kiosk,
		);
		box(0.51 * d, 1.19, 0.396, 0.086, 0.16, 0.056, steel, 0.022, kiosk);
		box(0.48 * d, 1.29, 0.235, 0.13, 0.13, 0.048, neon, 0.016, kiosk);
		box(d * 1.53, 0.04, 0.15, 0.026, 0.012, 5.45, neon);
	}
	const wash = new T.PointLight(0xffdbaf, 5, 4);
	wash.position.set(2.95, 2.8, -1.84);
	room.add(wash);
	const fill = new T.PointLight(0xc9edff, 7, 5);
	fill.position.set(-1.5, 3, 1.6);
	room.add(fill);
	// Place of the car in the bay, with its shadows.
	const car = new T.Group();
	car.position.set(0, 0.05, 0.15);
	car.rotation.y = -Math.PI / 2;
	if (actual) room.add(car);
	// A soft contact shadow keeps the tyres and chassis grounded between light sources.
	const shadowMap = document.createElement('canvas');
	shadowMap.width = shadowMap.height = 128;
	const ctx = shadowMap.getContext('2d')!;
	const fade = ctx.createRadialGradient(64, 64, 1, 64, 64, 64);
	fade.addColorStop(0, 'rgba(0,4,8,.9)');
	fade.addColorStop(0.55, 'rgba(0,4,8,.73)');
	fade.addColorStop(1, 'rgba(0,4,8,0)');
	ctx.fillStyle = fade;
	ctx.fillRect(0, 0, 128, 128);
	const shade = new T.CanvasTexture(shadowMap);
	const shadow = new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false });
	mesh(new T.PlaneGeometry(7.1, 3.7), shadow, 0, -0.012, 0, car).rotation.x = -Math.PI / 2;
	for (const x of [-1.57, 1.58])
		for (const z of [-1, 1]) {
			mesh(new T.PlaneGeometry(1.4, 0.85), shadow, x, -0.01, z, car).rotation.x = -Math.PI / 2;
		}
	for (const [x, z, width, depth] of [[-3.03, 1.22, 2.1, 1.3]]) {
		mesh(new T.PlaneGeometry(width, depth), shadow, x, 0.043, z).rotation.x = -Math.PI / 2;
	}
	const spill = new T.PointLight(initial, 1.4, 3.1);
	spill.position.set(0, 0.16, 2.72);
	room.add(spill);
	if (actual) {
		const extent = new T.Box3().setFromObject(actual).getSize(new T.Vector3());
		car.scale.set(extent.z / 5.08, 1, extent.x / 2.13);
	}
	// Bake static transforms once per material.
	room.updateMatrixWorld(true);
	const batches = new Map<T.Material, T.BufferGeometry[]>();
	const originals: T.Mesh[] = [];
	room.traverse((o) => {
		if (!(o instanceof T.Mesh) || Array.isArray(o.material) || o.material.transparent || o.material.map) return;
		const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
		geo.deleteAttribute('uv'); // Solid materials, including the custom body without UVs
		geo.applyMatrix4(o.matrixWorld);
		if (o.material === floor || o.material === wall || o.material === gate) projectSurface(geo, o.material === floor);
		if (!batches.has(o.material)) batches.set(o.material, []);
		batches.get(o.material)!.push(geo);
		originals.push(o);
	});
	for (const o of originals) {
		o.removeFromParent();
		o.geometry.dispose();
	}
	for (const [material, geos] of batches) {
		const combined = mergeGeometries(geos);
		if (!combined) {
			for (const geo of geos) room.add(new T.Mesh(geo, material));
			continue;
		}
		room.add(new T.Mesh(combined, material));
		geos.forEach((g) => g.dispose());
	}
	if (actual) {
		room.add(actual);
	}
	room.traverse((o) => {
		if (!(o instanceof T.Mesh) || o.material.transparent || o.material.isMeshBasicMaterial) return;
		o.castShadow = o.material !== floor && o.material !== ceiling && o.material !== wall;
		o.receiveShadow = true;
	});
	let magnify = 0.84,
		angle = 0,
		width = 0,
		height = 0,
		frame = 0,
		settle = 0,
		drag = false,
		scale = 0;
	const spots = [
		new T.Vector3(-2.85, 3.03, -2.45),
		new T.Vector3(2.98, 2.83, -2.81),
		new T.Vector3(0, 2.16, 0.5),
		new T.Vector3(-3.03, 0.66, 1.5),
	];
	const projected = new T.Vector3();
	const signEdge = new T.Vector3(0, 0, -2.78);
	const bounds = buttons.map(() => 0);
	let shortcutHeight = 0;
	let preview: HTMLCanvasElement | null = null;
	const render = () => {
		frame = 0;
		if (!width || !height) return;
		const portrait = width < height;
		const desired = Math.min(
			Math.max(window.devicePixelRatio || 1, 1.25),
			drag ? 0.72 : mobile ? 1.2 : 1.45,
			Math.sqrt((drag ? 165000 : mobile ? 680000 : 1500000) / (width * height)),
		);
		if (desired !== scale) {
			scale = desired;
			renderer.setDrawingBufferSize(width, height, scale);
		}
		const radius = portrait ? 9 : 8;
		// Extend the orbit into a lateral track, keeping the camera inside the left wall.
		const orbit = Math.max(-0.5, angle);
		const showGate = preview?.isConnected && preview.dataset.kind === 'gate';
		const track = showGate ? 1 : T.MathUtils.smoothstep(-angle, 0.5, 1.4);
		const mix = (a: number, b: number) => T.MathUtils.lerp(a, b, track);
		camera.position.set(
			mix(radius * Math.sin(orbit), mid),
			mix(portrait ? 3.02 : 2.29, 2.12),
			mix(radius * Math.cos(orbit), 5.6),
		);
		camera.zoom = showGate ? 1 : magnify;
		camera.updateProjectionMatrix();
		camera.lookAt(mid * track, mix(1.35, 1.93), -3 * track);
		camera.updateMatrixWorld();
		renderer.render(scene, camera);
		// Copy one rendered frame without a second WebGL context or a permanent drawing buffer.
		if (preview?.isConnected) {
			const source = renderer.domElement;
			preview.width = Math.min(720, source.width);
			preview.height = Math.round((preview.width * source.height) / source.width);
			preview.getContext('2d')?.drawImage(source, 0, 0, preview.width, preview.height);
			preview.hidden = false;
			preview = null;
			if (showGate) schedule();
		}

		spots.forEach((point, i) => {
			const v = projected.copy(point).project(camera),
				btn = buttons[i];
			if (!btn) return;
			const x = Math.max(bounds[i], Math.min(width - bounds[i], ((1 + v.x) * width) / 2));
			const y =
				i === 3
					? Math.min(height - 94, Math.max(height * 0.58, ((1 - v.y) * height) / 2))
					: Math.max(width < 600 ? 154 : 115, Math.min(height - 90, ((1 - v.y) * height) / 2));
			btn.style.left = x + 'px';
			let top = y;
			if (i === 2) {
				const side = portrait ? -1 : 1;
				signEdge.y = signY - (side * signHeight) / 2;
				const edge = ((1 - projected.copy(signEdge).project(camera).y) * height) / 2;
				top = Math.max(portrait ? 154 : 115, edge + side * (shortcutHeight / 2 + 8));
			}
			// Stack hotspots that project outside the view as the driver turns toward the door.
			if (track > 0) {
				const start = portrait ? 161 : 130;
				const step = Math.max(46, Math.min(57, (height - start - 132) / 3));
				top = T.MathUtils.lerp(top, start + i * step, T.MathUtils.smoothstep(track, 0, 0.55));
			}
			btn.style.top = top + 'px';
		});
	};
	const schedule = () => {
		if (!frame) frame = requestAnimationFrame(render);
	};
	const surfaces = garageSurfaces(floor, wall, gate, mobile, schedule);
	const resize = new ResizeObserver(() => {
		buttons.forEach((button, i) => {
			bounds[i] = button.offsetWidth / 2 + 8;
		});
		shortcutHeight = buttons[2]?.offsetHeight ?? 0;
		width = host.clientWidth;
		height = host.clientHeight;
		if (!height || !width) return;
		const portrait = width < height;
		const half = portrait ? 3.78 : Math.max(3.86, (1.97 * width) / height);
		camera.aspect = width / height;
		camera.fov = (2 * Math.atan(half / camera.aspect / (portrait ? 9 : 8)) * 180) / Math.PI;
		camera.updateProjectionMatrix();
		scale = 0;
		schedule();
	});
	resize.observe(host);
	buttons.forEach((button) => resize.observe(button));
	const canvas = renderer.domElement;
	const pointers = new Map<number, { x: number; y: number }>();
	const pinch = () => {
		const [a, b] = [...pointers.values()];
		return b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
	};
	const move = () => {
		drag = true;
		schedule();
		window.clearTimeout(settle);
		settle = window.setTimeout(() => {
			drag = false;
			schedule();
		}, 190);
	};
	const zoom = (factor: number) => {
		magnify = Math.max(0.64, Math.min(1.36, magnify * factor));
		move();
	};
	canvas.style.touchAction = 'none';
	canvas.onwheel = (e) => {
		if (e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		zoom(Math.exp(-Math.sign(e.deltaY) * 0.085));
	};
	canvas.onpointerdown = (e) => {
		canvas.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
	};
	canvas.onlostpointercapture = (e) => {
		pointers.delete(e.pointerId);
	};
	function rotate(delta: number) {
		angle = Math.max(-1.4, Math.min(0.74, angle + delta));
		move();
	}
	canvas.onpointermove = (e) => {
		const last = pointers.get(e.pointerId);
		if (!last) return;
		const before = pointers.size > 1 ? pinch() : 0;
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (before) {
			zoom(pinch() / before);
			return;
		}
		rotate((last.x - e.clientX) * 0.004);
	};
	return {
		async finish(design: string, tint: string, door: string, coat: string, target: HTMLCanvasElement | null) {
			preview = null;
			const applied = await surfaces.apply(design, tint, door, coat);
			if (applied) preview = target;
			return applied;
		},
		rotate,
		repaint(hex: string) {
 actual?.traverse((part) => {
 if (part instanceof T.Mesh && part.material.name === 'BodyPaint') part.material.color.set(hex);
 });
 schedule();
 },
 color(hex: string) {
			neon.color.set(hex);
			accent.color.set(hex);
			spill.color.set(hex);
			schedule();
		},
		zoom,
		reset() {
			magnify = 0.84;
			angle = 0;
			schedule();
		},
		dispose() {
			cancelAnimationFrame(frame);
			window.clearTimeout(settle);
			resize.disconnect();
			sun.shadow.dispose();
			surfaces.dispose();
			shade.dispose();
			reflection.dispose();
			room.traverse((o) => {
				if (o instanceof T.Mesh) {
					o.geometry.dispose();
					for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
						for (const value of Object.values(m)) if (value instanceof T.Texture) value.dispose();
						m.dispose();
					}
				}
			});
			renderer.dispose();
			canvas.remove();
		},
	};
}
