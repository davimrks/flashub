import { variant, fallbackCar } from './vehicle';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export function garageScene(
	host: HTMLElement,
	buttons: HTMLButtonElement[],
	initial: string,
	vehicle = fallbackCar,
	actual?: T.Group,
) {
	const scene = new T.Scene(),
		camera = new T.PerspectiveCamera(36, 1, 0.1, 100);
	const renderer = new T.WebGLRenderer({
		antialias: true,
		alpha: true,
		powerPreference: 'high-performance',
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
	const mat = (color: string, metalness = 0.16) =>
		new T.MeshStandardMaterial({ color, metalness, roughness: 0.42 });
	const neon = new T.MeshBasicMaterial({ color: initial }),
		led = new T.MeshBasicMaterial({ color: '#e0fcff' });
	const floor = mat('#222a30'),
		steel = mat('#67818b'),
		black = mat('#0b1016'),
		rubber = mat('#12171b'),
		glass = mat('#0e1c23', 0.68),
		paint = mat(vehicle.color, 0.35);
	function mesh(geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number, parent = room) {
		const obj = new T.Mesh(geo, m);
		obj.position.set(x, y, z);
		parent.add(obj);
		return obj;
	}
	const box = (
		x: number,
		y: number,
		z: number,
		w: number,
		h: number,
		d: number,
		m: T.Material,
		r = 0,
		g = room,
	) => mesh(r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d), m, x, y, z, g);
	const cyl = (
		x: number,
		y: number,
		z: number,
		rt: number,
		rb: number,
		h: number,
		m: T.Material,
		g = room,
	) => mesh(new T.CylinderGeometry(rt, rb, h, 32), m, x, y, z, g);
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
	sun.shadow.mapSize.set(1024, 1024);
	Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.2, far: 20 });
	sun.shadow.camera.updateProjectionMatrix();
	sun.shadow.normalBias = 0.022;
	sun.shadow.bias = -0.00025;
	sun.shadow.radius = 3;
	sun.shadow.intensity = 0.64;
	paint.roughness = 0.18;
	paint.metalness = 0.65;
	glass.roughness = 0.13;
	glass.envMapIntensity = 1.45;
	floor.roughness = 0.34;
	floor.metalness = 0.23;
	const rim = new T.DirectionalLight(0x98cdff, 2);
	rim.position.set(-4, 4, -6);
	scene.add(rim);
	const accent = new T.PointLight(initial, 6, 6);
	accent.position.set(0, 2, -2);
	room.add(accent);
	const wall = mat('#233039');
	// Workshop floor and floating plinth
	box(0, -0.23, 0, 9.7, 0.44, 6.8, black, 0.12);

	for (let i = 0; i < 8; i++)
		for (let j = 0; j < 6; j++) box((i - 3.5) * 1.2, 0, (j - 2.5) * 1.12, 1.188, 0.06, 1.107, floor);
	for (const x of [-1.68, 1.68]) box(x, 0.036, 0.4, 0.046, 0.012, 6, steel);
	for (let i = 0; i < 9; i++)
		box(-3.12, 0.038, -0.8 + i * 0.35, 0.56, 0.012, 0.13, neon).rotation.y = -0.45;
	for (const x of [-4.7, 4.7]) box(x, 1.65, -3.17, 0.22, 3.3, 0.28, black);
	box(0, 1.64, -3.2, 9.5, 3.25, 0.2, wall);
	for (let i = 0; i < 19; i++) box(-4.5 + i * 0.5, 1.65, -3.075, 0.035, 3.2, 0.05, black);
	box(0, 3.28, -3.06, 9.68, 0.19, 0.53, steel, 0.04);
	box(0, 3.16, -2.83, 9.55, 0.055, 0.06, led);
	box(0, 0.21, -3, 9.4, 0.23, 0.15, black);
	box(0, 0.34, -2.93, 9.2, 0.035, 0.03, neon);
	box(-4.7, 1.55, -1.45, 0.18, 3.1, 3.45, wall);
	for (let i = 0; i < 6; i++) box(-4.58, 1.57, -2.8 + i * 0.55, 0.08, 2.73, 0.07, i % 2 ? steel : led);
	// Dark staggered grille. The two light tracks follow the driver's accent.
	const gunmetal = mat('#20292c', 0.55);
	box(0, 1.77, -3.025, 2.82, 2.9, 0.12, black, 0.035);
	for (let i = -8; i <= 8; i++) {
		const x = i * 0.158;
		box(x, 1.77, -2.94, 0.124, 2.87, 0.08, gunmetal, 0.014);
	}
	for (const side of [-1, 1]) {
		box(side * 1.375, 1.77, -2.91, 0.025, 2.84, 0.018, neon);
		box(side * 0.88, 2.71, -2.878, 0.73, 0.018, 0.022, neon);
	}
	// Reuse the SVG path, stroke and theme of the header mark.
	const mark = document.querySelector<HTMLElement>('.brand-mark');
	const path = mark?.querySelector('svg path')?.getAttribute('d');
	const lime = mark ? getComputedStyle(mark).backgroundColor : '#c2ef32';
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
			new T.PlaneGeometry(0.68, 0.72),
			new T.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }),
			0,
			2.72,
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
	const slate = chalk.createLinearGradient(0, 0, 680, 680);
	slate.addColorStop(0, '#344740');
	slate.addColorStop(1, '#11241f');
	chalk.fillStyle = slate;
	chalk.fillRect(0, 0, 768, 680);
	chalk.fillStyle = 'rgba(242,255,231,.09)';
	for (let i = 0; i < 6500; i++)
		chalk.fillRect((i * 337.73) % 768, (i * i * 7.03) % 680, 1 + (i % 8), 1);
	chalk.lineWidth = 7;
	chalk.lineCap = 'round';
	chalk.strokeStyle = '#f9e59b';
	chalk.setLineDash([10, 20]);
	chalk.beginPath();
	chalk.moveTo(125, 245);
	chalk.bezierCurveTo(350, 180, 290, 640, 545, 475);
	chalk.quadraticCurveTo(690, 385, 603, 220);
	chalk.stroke();
	chalk.setLineDash([]);
	for (const [x, y] of [
		[135, 186],
		[445, 485],
		[581, 208],
	]) {
		chalk.save();
		chalk.translate(x, y);
		chalk.rotate(((x % 5) - 2) * 0.065);
		chalk.strokeStyle = '#eefff7';
		chalk.fillStyle = '#294439';
		chalk.beginPath();
		chalk.arc(0, 0, 88, 0, Math.PI * 2);
		chalk.fill();
		chalk.stroke();
		chalk.beginPath();
		chalk.arc(0, -24, 26, 0, Math.PI * 2);
		chalk.stroke();
		chalk.beginPath();
		chalk.moveTo(-49, 48);
		chalk.bezierCurveTo(-45, 1, 45, 1, 49, 48);
		chalk.stroke();
		chalk.strokeStyle = '#c9fa65';
		chalk.beginPath();
		chalk.moveTo(66, -70);
		chalk.lineTo(110, -70);
		chalk.moveTo(88, -92);
		chalk.lineTo(88, -48);
		chalk.stroke();
		chalk.restore();
	}
	chalk.font = 'italic bold 44px cursive';
	chalk.fillStyle = '#f6f5de';
	chalk.fillText('Convites', 307, 105);
	chalk.strokeStyle = '#c9fa65';
	chalk.beginPath();
	chalk.moveTo(303, 124);
	chalk.lineTo(480, 116);
	chalk.stroke();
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
	floor.roughness = 0.6;
	box(0, -0.083, 2, 65, 0.2, 56, floor);
	for (let x = -15; x <= 15; x++) box(x * 1.2, 0.019, 3, 0.012, 0.002, 25, black);
	for (let z = -3; z < 14; z++) box(0, 0.019, z * 1.12, 40, 0.002, 0.012, black);
	box(0, 5, -3.39, 54, 12, 0.24, wall);
	box(-4.95, 4, 6, 0.36, 12, 20, graphite);
	box(10, 4, 4, 0.26, 12, 22, graphite);
	box(0, 5.7, 2, 36, 0.2, 16, graphite);
	for (let i = -5; i <= 9; i += 2) {
		box(i, 5.42, 1, 0.13, 0.25, 10, black);
		box(i, 5.27, 1, 0.082, 0.03, 6.5, led);
	}
	for (const x of [-4.6, -1.55, 1.55, 4.55, 7.6]) {
		box(x, 2.65, -3.04, 0.16, 5.3, 0.22, graphite);
		box(x, 1.7, -2.915, 0.034, 2.65, 0.036, led);
	}
	for (let i = 0; i < 21; i++) box(6.05, 0.15 + i * 0.172, -3, 2.58, 0.152, 0.08, steel);
	for (let i = 0; i < 5; i++) {
		box(-4.69, 2.38, 1 + i * 1.65, 0.1, 4.8, 0.11, steel);
		box(-4.68, 1.3, 1.8 + i * 1.65, 0.1, 0.05, 1.48, neon);
	}
	for (let i = 0; i < 4; i++) box(0, 3.57 + i * 0.33, -3.13, 22, 0.13, 0.18, graphite);
	for (const x of [-2.9, 3.4]) {
		box(x, 0.04, 2.75, 0.035, 0.01, 1.22, neon);
		box(x, 0.04, 3.28, 0.82, 0.01, 0.035, neon);
	}
	const pedestal = mat('#1a1e20', 0.54);
	const brass = mat('#cea660', 0.86);
	const satin = mat('#b6bfc5', 0.81);
	// Freestanding glass display, lit from the shelf edges.
	const cabinet = new T.Group();
	cabinet.position.set(2.92, 0, -1.62);
	cabinet.rotation.y = -0.16;
	room.add(cabinet);
	box(0, 0.24, 0, 1.66, 0.42, 0.59, pedestal, 0.028, cabinet);
	box(0, 1.26, -0.272, 1.62, 1.68, 0.042, black, 0.018, cabinet);
	for (const d of [-1, 1]) {
		box(d * 0.8, 1.26, 0, 0.04, 1.68, 0.56, pedestal, 0.01, cabinet);
		box(d * 0.765, 1.25, -0.205, 0.012, 1.56, 0.014, led, 0, cabinet);
	}
	for (let i = 0; i < 3; i++) {
		const y = 0.45 + i * 0.81;
		box(0, y, 0, 1.65, 0.034, 0.58, pedestal, 0.008, cabinet);
		box(0, y - 0.022, 0.265, 1.53, 0.009, 0.012, led, 0, cabinet);
		if (i === 2) continue;
		for (const side of [-1, 0, 1]) {
			const x = side * 0.505;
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
	box(
		0,
		1.26,
		0.294,
		1.56,
		1.57,
		0.007,
		new T.MeshStandardMaterial({
			color: 0x98cbdf,
			transparent: true,
			opacity: 0.12,
			roughness: 0.08,
			depthWrite: false,
		}),
		0,
		cabinet,
	);
	// Dual DC dispenser. Its screen is a static texture, with no per-frame canvas work.
	const kiosk = new T.Group();
	room.add(kiosk);
	kiosk.position.set(-2.55, 0, 1.22);
	kiosk.rotation.y = 0.2;
	const enamel = mat('#20282c', 0.52);
	box(0, 0.11, 0, 0.98, 0.16, 0.7, rubber, 0.045, kiosk);
	box(0, 1.13, 0, 0.81, 1.96, 0.53, enamel, 0.075, kiosk);
	box(0, 1.54, 0.245, 0.704, 1.02, 0.077, black, 0.035, kiosk);
	box(0, 2.105, 0, 0.88, 0.09, 0.61, black, 0.035, kiosk);
	box(0, 2.08, 0.309, 0.76, 0.023, 0.01, neon, 0, kiosk);
	const display = document.createElement('canvas');
	display.width = 512;
	display.height = 640;
	const lcd = display.getContext('2d')!;
	const screen = lcd.createLinearGradient(0, 0, 512, 640);
	screen.addColorStop(0, '#162027');
	screen.addColorStop(1, '#05090b');
	lcd.fillStyle = screen;
	lcd.fillRect(0, 0, 512, 640);
	lcd.fillStyle = 'white';
	lcd.font = 'bold 56px Arial';
	lcd.fillText('Flashub', 22, 66);
	lcd.fillStyle = lime;
	lcd.beginPath();
	lcd.roundRect(376, 16, 114, 64, 16);
	lcd.fill();
	lcd.fillStyle = '#101608';
	lcd.font = 'bold 48px Arial';
	lcd.fillText('DC', 398, 66);
	lcd.fillStyle = '#3f5057';
	lcd.fillRect(24, 107, 464, 3);
	lcd.fillStyle = 'white';
	lcd.font = 'bold 164px Arial';
	lcd.fillText('150', 18, 284);
	lcd.font = 'bold 70px Arial';
	lcd.fillStyle = lime;
	lcd.fillText('kW', 318, 284);
	for (let i = 0; i < 24; i++) {
		lcd.fillStyle = i < 18 ? lime : '#374045';
		lcd.fillRect(24 + 19.5 * i, 332, 14, 32);
	}
	for (const [i, x] of [22, 264].entries()) {
		lcd.fillStyle = '#1e2d33';
		lcd.beginPath();
		lcd.roundRect(x, 416, 220, 190, 18);
		lcd.fill();
		lcd.fillStyle = lime;
		lcd.beginPath();
		lcd.arc(x + 48, 474, 13, 0, Math.PI * 2);
		lcd.fill();
		lcd.fillStyle = 'white';
		lcd.font = 'bold 62px Arial';
		lcd.fillText('0' + (i + 1), x + 86, 497);
		lcd.font = 'bold 46px Arial';
		lcd.fillStyle = '#c2d4db';
		lcd.fillText('CCS2', x + 48, 568);
	}
	const panel = new T.CanvasTexture(display);
	panel.colorSpace = T.SRGBColorSpace;
	mesh(
		new T.PlaneGeometry(0.58, 0.725),
		new T.MeshBasicMaterial({ map: panel, toneMapped: false }),
		0,
		1.63,
		0.288,
		kiosk,
	);
	box(-0.12, 1.13, 0.29, 0.29, 0.12, 0.04, steel, 0.012, kiosk);
	box(-0.12, 1.13, 0.315, 0.21, 0.024, 0.008, black, 0, kiosk);
	mesh(new T.CircleGeometry(0.075, 24), mat('#ffba2a'), 0.195, 1.13, 0.303, kiosk);
	mesh(
		new T.CylinderGeometry(0.047, 0.047, 0.06, 24),
		mat('#de231b'),
		0.195,
		1.13,
		0.338,
		kiosk,
	).rotation.x = Math.PI / 2;
	for (let i = 0; i < 11; i++) box(0, 0.31 + i * 0.043, 0.268, 0.55, 0.022, 0.017, black, 0, kiosk);
	for (const d of [-1, 1]) {
		box(0.38 * d, 1.55, 0.255, 0.018, 0.89, 0.022, neon, 0, kiosk);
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
		box(0.51 * d, 1.19, 0.396, 0.086, 0.16, 0.056, enamel, 0.022, kiosk);
		box(0.48 * d, 1.29, 0.235, 0.13, 0.13, 0.048, neon, 0.016, kiosk);
		box(d * 1.58, 3.22, -0.96, 0.105, 0.05, 3.8, led, 0.01);
		box(d * 1.53, 0.04, 0.15, 0.026, 0.012, 5.45, neon);
	}
	const wash = new T.PointLight(0xffdbaf, 5, 4);
	wash.position.set(2.95, 2.8, -1.84);
	room.add(wash);
	const fill = new T.PointLight(0xc9edff, 7, 5);
	fill.position.set(-1.5, 3, 1.6);
	room.add(fill);
	// Sculpted electric coupe, sections along the longitudinal axis
	const car = new T.Group();
	room.add(car);
	car.position.set(0, 0.05, 0.15);
	car.rotation.y = -Math.PI / 2;
	const shell = (sections: number[][], m: T.Material) => {
		const positions: number[] = [],
			indices: number[] = [];
		sections.forEach(([x, y, w, h], i) => {
			const ring = [
				[0, h],
				[w * 0.8, h],
				[w, h * 0.77],
				[w * 0.98, h * 0.16],
				[w * 0.8, 0],
				[-w * 0.8, 0],
				[-w * 0.98, h * 0.16],
				[-w, h * 0.77],
				[-w * 0.8, h],
			];
			ring.forEach(([z, dy], j) => {
				positions.push(x, y + dy, z);
				const a = i * 9 + j,
					b = i * 9 + ((j + 1) % 9);
				if (i) indices.push(a - 9, b - 9, b, a - 9, b, a);
				if ((i === 0 || i === sections.length - 1) && j > 0 && j < 8) indices.push(i * 9, a, a + 1);
			});
		});
		const geo = new T.BufferGeometry();
		geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
		geo.setIndex(indices);
		geo.computeVertexNormals();
		m.side = T.DoubleSide;
		mesh(geo, m, 0, 0, 0, car);
	};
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
	for (const [x, z, width, depth] of [
		[-2.55, 1.22, 2.1, 1.3],
		[2.92, -1.62, 3, 1.38],
	]) {
		mesh(new T.PlaneGeometry(width, depth), shadow, x, 0.043, z).rotation.x = -Math.PI / 2;
	}
	const spill = new T.PointLight(initial, 1.4, 3.1);
	spill.position.set(0, 0.16, 2.72);
	room.add(spill);
	if (!actual) {
		const spec = variant(vehicle),
			body = spec?.[2] || vehicle.body;
		const tall = body === 'suv',
			compact = body === 'hatch',
			truck = body === 'pickup';
		const [length, widthFactor, heightFactor] = spec
			? [spec[3], spec[4], spec[5]]
			: truck
				? [1.06, 1.03, 1.16]
				: tall
					? [0.95, 0.98, 1.09]
					: compact
						? [0.82, 0.89, 1]
						: [1, 1, 1];
		car.scale.set(length, heightFactor, widthFactor);
		const back = spec?.[6] ?? (tall || compact ? 0.16 : 0),
			nose = spec?.[7] ?? 0;
		const roofStart = truck ? -0.45 : -0.96 - 2 * back,
			roofEnd = 0.36 + nose;
		const front = truck ? 0.68 : tall ? 0.54 : compact ? 0.43 : 0.36;
		shell(
			[
				[-2.5, 0.31, 0.87, truck ? 0.8 : 0.58],
				[-2.28, 0.22, 1.02, 0.83],
				[-1.6, 0.2, 1.05, 0.91],
				[0.65, 0.2, 1.01, 0.83],
				[1.6, 0.21, 1.06, 0.74 + nose * 0.5],
				[2.31, 0.23, 1, front + 0.2],
				[2.54, 0.32, 0.88, front],
			],
			paint,
		);
		shell(
			[
				[truck ? -0.62 : -1.93 - back, 1, 0.86, 0.04],
				[roofStart, 1, 0.88, 0.58],
				[-0.3, 1, 0.9, 0.66],
				[roofEnd, 0.98, 0.88, 0.62],
				[1.32 + nose, 0.92, 0.91, 0.05],
			],
			glass,
		);
		const roofCenter = (roofStart + roofEnd) / 2;
		box(roofCenter, 1.617, 0, roofEnd - roofStart + 0.05, 0.09, 1.36, paint, 0.044, car);
		box(roofCenter, 1.664, 0, roofEnd - roofStart - 0.12, 0.026, 1.14, glass, 0.012, car);
		if (truck) box(-1.56, 1.114, 0, 1.8, 0.05, 1.62, rubber, 0.02, car);
		const round = vehicle.model === 'Ora 03',
			split = vehicle.model === 'Dolphin Mini' || vehicle.model === 'EX30';
		const shark = vehicle.brand === 'BYD' && vehicle.model === 'Shark';
		if (shark) {
			const trim = mat('#343940', 0.55),
				chrome = mat('#c5cdd2', 0.4);
			box(2.56, 0.736, 0, 0.095, 0.51, 1.65, black, 0.04, car);
			for (let i = -9; i <= 9; i++) box(2.615, 0.728, i * 0.063, 0.032, 0.4, 0.018, trim, 0.008, car);
			box(2.64, 0.735, 0, 0.032, 0.196, 1.08, rubber, 0.012, car);
			const stamp = document.createElement('canvas');
			stamp.width = 512;
			stamp.height = 96;
			const ink = stamp.getContext('2d')!;
			ink.fillStyle = '#15191f';
			ink.fillRect(0, 0, 512, 96);
			ink.fillStyle = '#d2d9dd';
			ink.font = '900 83px Arial';
			ink.textAlign = 'center';
			ink.scale(1.58, 1);
			ink.fillText('B Y D', 162, 77);
			const logoMap = new T.CanvasTexture(stamp);
			logoMap.colorSpace = T.SRGBColorSpace;
			mesh(
				new T.PlaneGeometry(0.95, 0.18),
				new T.MeshBasicMaterial({ map: logoMap }),
				2.66,
				0.735,
				0,
				car,
			).rotation.y = Math.PI / 2;
			box(2.62, 0.46, 0, 0.165, 0.16, 1.94, rubber, 0.055, car);
			box(2.64, 0.356, 0, 0.125, 0.098, 1.08, chrome, 0.032, car);
			box(2.617, 0.973, 0, 0.024, 0.029, 1.74, led, 0, car);
			for (const s of [-1, 1]) {
				box(2.59, 0.767, 0.755 * s, 0.11, 0.48, 0.32, black, 0.04, car);
				for (const y of [0.665, 0.814]) box(2.65, y, 0.745 * s, 0.033, 0.095, 0.16, chrome, 0.014, car);
				box(2.662, 0.779, 0.884 * s, 0.018, 0.393, 0.035, led, 0.008, car);
				for (const y of [0.588, 0.966]) box(2.665, y, 0.74 * s, 0.025, 0.036, 0.32, led, 0.009, car);
				box(2.712, 0.455, 0.752 * s, 0.024, 0.052, 0.166, steel, 0.009, car);
				box(1.86, 0.98, 0.68 * s, 1.27, 0.06, 0.115, paint, 0.029, car).rotation.z = -0.024;
				box(-0.04, 1.685, 0.642 * s, 1.23, 0.046, 0.055, trim, 0.018, car);
				box(-1.55, 1.146, 0.847 * s, 1.75, 0.105, 0.127, trim, 0.04, car);
				box(0, 0.255, 1.06 * s, 2.05, 0.064, 0.14, trim, 0.02, car);
				box(0.74, 1.169, 1.11 * s, 0.202, 0.176, 0.315, paint, 0.033, car);
			}
		} else if (tall || truck) {
			box(2.545, 0.65, 0, 0.04, front - 0.09, 1.62, black, 0.02, car);
			for (let i = -6; i <= 6; i++)
				box(2.575, 0.65, i * 0.115, 0.024, front - 0.15, 0.025, steel, 0, car);
		}
		box(2.53, 0.52, 0, 0.04, 0.24, 1.51, black, 0.02, car);
		for (const side of [-1, 1]) {
			const lampY = 0.32 + front - 0.035,
				tilt = spec ? spec[7] * 1.35 : 0;
			if (!shark) {
				if (round) {
					mesh(
						new T.TorusGeometry(0.145, 0.034, 8, 32),
						led,
						2.56,
						lampY - 0.07,
						0.61 * side,
						car,
					).rotation.y = Math.PI / 2;
				} else {
					box(2.54, lampY, 0.56 * side, 0.08, 0.15, 0.55, black, 0.035, car).rotation.x = side * tilt;
					box(2.585, lampY + 0.03, 0.56 * side, 0.025, 0.042, 0.5, led, 0.012, car).rotation.x =
						side * tilt;
					box(
						2.585,
						lampY - 0.025,
						0.63 * side,
						0.025,
						0.024,
						split ? 0.43 : 0.31,
						led,
						0.01,
						car,
					).rotation.x = side * tilt;
					if (split || truck) box(2.58, lampY - 0.07, 0.74 * side, 0.024, 0.21, 0.042, led, 0, car);
				}
			}
			box(
				-2.48,
				0.79,
				0.54 * side,
				0.09,
				0.1,
				0.63,
				new T.MeshBasicMaterial({ color: '#ff503c' }),
				0.025,
				car,
			);
			box(0.02, 0.32, 1.02 * side, 2.39, 0.07, 0.06, neon, 0.02, car);
			box(0.68, 1.12, 0.98 * side, 0.31, 0.14, 0.24, black, 0.06, car);
			box(-0.37, 1.27, 0.876 * side, 0.085, 0.58, 0.06, black, 0, car).rotation.z = -0.1;
			box(-0.25, 0.91, 1.025 * side, 0.24, 0.04, 0.036, black, 0.015, car);
			for (const x of [-1.57, 1.58]) {
				const wheel = new T.Group();
				car.add(wheel);
				wheel.position.set(x, 0.46, side * 0.884);
				wheel.rotation.x = (side * Math.PI) / 2;
				cyl(0, 0, 0, 0.469, 0.469, 0.31, rubber, wheel);
				cyl(0, 0.16, 0, 0.357, 0.357, 0.025, steel, wheel);
				cyl(0, 0.18, 0, 0.316, 0.316, 0.02, black, wheel);
				for (let i = 0; i < 5; i++)
					box(0, 0.2, 0, 0.061, 0.018, 0.65, steel, 0.008, wheel).rotation.y = (i * Math.PI) / 5;
				cyl(0, 0.215, 0, 0.106, 0.106, 0.028, neon, wheel);
			}
		}
		const alloy = mat('#93a4ac', 0.65);

		// Bumper, glass trim, running lamps and wheel hardware
		box(2.55, 0.38, 0, 0.08, 0.12, 1.78, rubber, 0.04, car);
		for (let i = 0; i < 14; i++)
			box(2.57, 0.52, -0.63 + i * 0.097, 0.012, 0.13, 0.024, graphite, 0, car);
		if (!shark && !round && vehicle.model !== 'Seal')
			box(2.565, 0.32 + front - 0.03, 0, 0.012, 0.026, 1.68, led, 0, car);
		for (const s of [-1, 1]) {
			tube(
				[
					[truck ? -0.62 : -1.91 - back, 1.02, 0.86 * s],
					[roofStart, 1.58, 0.77 * s],
					[-0.28, 1.65, 0.73 * s],
					[roofEnd, 1.58, 0.76 * s],
					[1.32 + nose, 0.98, 0.904 * s],
				],
				0.037,
				paint,
				car,
			);
			tube(
				[
					[-1.86, 1.014, 0.87 * s],
					[-0.4, 1.005, 0.91 * s],
					[1.3, 0.973, 0.926 * s],
				],
				0.021,
				black,
				car,
			);
			tube(
				[
					[-0.34, 0.34, 1.038 * s],
					[-0.31, 0.71, 1.04 * s],
					[-0.32, 1.015, 0.97 * s],
				],
				0.011,
				graphite,
				car,
			);
			if (!shark && !round)
				tube(
					[
						[2.53, 0.32 + front, 0.8 * s],
						[2.41, front + 0.37, 0.895 * s],
						[2.17, front + 0.46, 0.92 * s],
					],
					0.023,
					led,
					car,
				);
			box(1.42, 0.88, 0.9 * s, 0.96, 0.027, 0.055, steel, 0.01, car).rotation.z = -0.12;
			for (const x of [-1.57, 1.58]) {
				box(x, 0.88, 0.95 * s, 1.12, 0.17, 0.23, paint, 0.08, car);
				const torus = (radius: number, t: number, z: number, m: T.Material) =>
					mesh(new T.TorusGeometry(radius, t, 10, 44), m, x, 0.46, (z - 0.116) * s, car);
				torus(0.405, 0.065, 1.115, rubber);
				torus(0.338, 0.017, 1.19, alloy);
				torus(0.478, 0.024, 1.053, black);
				for (let i = 0; i < 5; i++) {
					const a = i * Math.PI * 0.4;
					mesh(
						new T.SphereGeometry(0.022, 8, 6),
						alloy,
						x + 0.124 * Math.cos(a),
						0.46 + 0.124 * Math.sin(a),
						1.099 * s,
						car,
					);
				}
			}
		}
	} else {
		const extent = new T.Box3().setFromObject(actual).getSize(new T.Vector3());
		car.scale.set(extent.z / 5.08, 1, extent.x / 2.13);
		paint.dispose();
		glass.dispose();
	}
	// Bake static transforms once per material.
	room.updateMatrixWorld(true);
	const batches = new Map<T.Material, T.BufferGeometry[]>();
	const originals: T.Mesh[] = [];
	room.traverse((o) => {
		if (!(o instanceof T.Mesh) || Array.isArray(o.material) || o.material.transparent || o.material.map)
			return;
		const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
		geo.deleteAttribute('uv'); // Solid materials, including the custom body without UVs
		geo.applyMatrix4(o.matrixWorld);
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
		o.castShadow = o.material !== floor;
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
		new T.Vector3(-2.85, 2.78, -2.45),
		new T.Vector3(2.92, 2.25, -1.62),
		new T.Vector3(0, 2.16, 0.5),
		new T.Vector3(-2.55, 0.66, 1.5),
	];
	const render = () => {
		frame = 0;
		if (!width || !height) return;
		const portrait = width < height;
		const desired = Math.min(
			Math.max(window.devicePixelRatio || 1, 1.25),
			drag ? 0.72 : 1.45,
			Math.sqrt((drag ? 165000 : 1500000) / (width * height)),
		);
		if (desired !== scale) {
			scale = desired;
			renderer.setDrawingBufferSize(width, height, scale);
		}
		const radius = portrait ? 9 : 8;
		camera.position.set(radius * Math.sin(angle), portrait ? 3.02 : 2.29, radius * Math.cos(angle));
		camera.zoom = magnify;
		camera.updateProjectionMatrix();
		camera.lookAt(0, 1.35, 0);
		camera.updateMatrixWorld();
		renderer.render(scene, camera);
		const bounds = buttons.map((b) => b.offsetWidth / 2 + 8);
		spots.forEach((point, i) => {
			const v = point.clone().project(camera),
				btn = buttons[i];
			const x = Math.max(bounds[i], Math.min(width - bounds[i], ((1 + v.x) * width) / 2));
			const y =
				i === 3
					? Math.min(height - 94, Math.max(height * 0.58, ((1 - v.y) * height) / 2))
					: Math.max(width < 600 ? 154 : 115, Math.min(height - 90, ((1 - v.y) * height) / 2));
			btn.style.left = x + 'px';
			// Leave the wall logo and the roof clear of the profile shortcut on phones.
			const signTop =
				portrait && i === 2 ? ((1 - new T.Vector3(0, 3.08, -2.78).project(camera).y) * height) / 2 : 0;
			btn.style.top =
				(portrait && i === 2 ? Math.max(154, signTop - btn.offsetHeight / 2 - 10) : y) + 'px';
		});
	};
	const schedule = () => {
		if (!frame) frame = requestAnimationFrame(render);
	};
	const resize = new ResizeObserver(() => {
		width = host.clientWidth;
		height = host.clientHeight;
		if (!height || !width) return;
		const portrait = width < height;
		const half = portrait ? 3.15 : Math.max(3.86, (1.97 * width) / height);
		camera.aspect = width / height;
		camera.fov = (2 * Math.atan(half / camera.aspect / (portrait ? 9 : 8)) * 180) / Math.PI;
		camera.updateProjectionMatrix();
		scale = 0;
		schedule();
	});
	resize.observe(host);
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
	canvas.onpointermove = (e) => {
		const last = pointers.get(e.pointerId);
		if (!last) return;
		const before = pinch();
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (before) {
			zoom(pinch() / before);
			return;
		}
		angle = Math.max(-0.74, Math.min(0.74, angle - (e.clientX - last.x) * 0.004));
		move();
	};
	return {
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
