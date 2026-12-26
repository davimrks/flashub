import { garageSurfaces, projectSurface } from './garage-surfaces';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export type GaragePlace = 'connections' | 'referrals' | 'data' | 'achievements' | 'gate';
/** What a tile of the shop shows: the whole garage, the gate or the bay. */
export type GarageLook = { design: string; tint: string; door: string; coat: string; light: string };
/** Where the camera stands to show each object, half of the height it shows there and the side the object takes. */
const places: Record<Exclude<GaragePlace, 'gate'>, { eye: [number, number, number]; at: [number, number, number]; reach: number; side: -1 | 1 }> = {
	connections: { eye: [-2.1, 1.35, 4.5], at: [-3.5, 1.2, 0.75], reach: 1.4, side: -1 },
	referrals: { eye: [-2, 2.1, 2.4], at: [-2.98, 2.2, -2.8], reach: 1.24, side: -1 },
	data: { eye: [2.7, 1.55, 6.4], at: [0, 0.92, 0.3], reach: 1.3, side: 1 },
	achievements: { eye: [2, 2.3, 2.3], at: [2.98, 2.17, -2.81], reach: 1.24, side: 1 },
};
const TRAVEL = 720;
/** The three stops of a phone: eye, target and half of the width shown there. */
const stops: [number[], number[], number][] = [
	[[-2.2, 2, 6.6], [-2.8, 1.6, -0.6], 1.86],
	[[0, 2.1, 8], [0, 1.55, 0], 1.81],
	[[2.7, 2, 6.6], [2.98, 1.6, -1], 1.72],
];

export function garageScene(
	host: HTMLElement,
	buttons: HTMLButtonElement[],
	initial: string,
	/** Always a real model. Without one the bay stays empty: no car is ever drawn in its place. */
	actual?: T.Group,
	/** On a phone the garage has three stops: left (-1), the car (0) and right (1). */
	onStop?: (stop: number) => void,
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
	function tube(points: number[][], r: number, m: T.Material, g = room, cuts = 38) {
		const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)));
		return mesh(new T.TubeGeometry(curve, cuts, r, cuts > 38 ? 18 : 8, false), m, 0, 0, 0, g);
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
	const rim = new T.DirectionalLight(0xcfe3ea, 0.3);
	rim.position.set(-4, 4, -6);
	scene.add(rim);
	const accent = new T.PointLight(initial, 7, 7);
	accent.position.set(0, 2.5, -1.9);
	room.add(accent);
	const wall = mat('#18242a');
	// Workshop floor and floating plinth
	box(0, -0.23, 0, 9.7, 0.44, 6.8, black, 0.12);

	for (let i = 0; i < 8; i++)
		for (let j = 0; j < 6; j++) box((i - 3.5) * 1.2, 0, (j - 2.5) * 1.12, 1.188, 0.06, 1.107, floor);
	box(0, 0.16, -3, 9.4, 0.25, 0.15, black);
	box(0, 0.3, -2.93, 9.2, 0.024, 0.03, neon);
	const signY = 2.62,
		signHeight = 1.42;
	const gunmetal = mat('#20292c', 0.55);
	/** Light on a wall, as a soft patch that adds to what is there. */
	const halo = document.createElement('canvas');
	halo.width = halo.height = 256;
	{
		const h = halo.getContext('2d')!;
		const g = h.createRadialGradient(128, 128, 0, 128, 128, 128);
		for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(1 - i / 10) ** 2.2})`);
		h.fillStyle = g;
		h.fillRect(0, 0, 256, 256);
	}
	const haloMap = new T.CanvasTexture(halo);
	const glow = (x: number, y: number, z: number, w: number, h: number, opacity: number, color: string, parent = room) =>
		mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: haloMap, color, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), x, y, z, parent);
	const tinted: T.MeshBasicMaterial[] = [];
	// The path of the header mark. The wall is always dark, so the colours are the main pair on every page.
	const mark = document.querySelector<HTMLElement>('.brand-mark');
	const path = mark?.querySelector('svg path')?.getAttribute('d');
	const lime = '#d4ee88';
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
		ctx.fillStyle = ctx.strokeStyle = '#12201d';
		ctx.lineCap = ctx.lineJoin = 'round';
		ctx.lineWidth = 1.6;
		ctx.fill(bolt);
		ctx.stroke(bolt);
		const texture = new T.CanvasTexture(sign);
		texture.colorSpace = T.SRGBColorSpace;
		// A light box: lit face, dark return and the glow it throws on the wall behind.
		const wide = (signHeight * 34) / 36;
		const back = new T.Shape(), hw = wide / 2 - 0.02, hh = signHeight / 2 - 0.02, rr = signHeight * 0.3;
		back.moveTo(-hw + rr, -hh);
		back.lineTo(hw - rr, -hh); back.absarc(hw - rr, -hh + rr, rr, -Math.PI / 2, 0);
		back.lineTo(hw, hh - rr); back.absarc(hw - rr, hh - rr, rr, 0, Math.PI / 2);
		back.lineTo(-hw + rr, hh); back.absarc(-hw + rr, hh - rr, rr, Math.PI / 2, Math.PI);
		back.lineTo(-hw, -hh + rr); back.absarc(-hw + rr, -hh + rr, rr, Math.PI, Math.PI * 1.5);
		mesh(new T.ExtrudeGeometry(back, { depth: 0.14, bevelEnabled: false, curveSegments: 24 }), mat('#5f7a24', 0.2), 0, signY, -3.01);
		mesh(new T.PlaneGeometry(wide, signHeight), new T.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }), 0, signY, -2.86);
		glow(0, signY, -3.09, 3.1, 3.1, 0.2, '#b9e65a');
	}
	const face = getComputedStyle(document.body).fontFamily;
	const limeLight = new T.MeshBasicMaterial({ color: '#d4ee88', toneMapped: false }),
		night = new T.MeshBasicMaterial({ color: '#12201d', toneMapped: false });
	const pane = new T.Group();
	pane.position.set(-2.98, 2.22, -2.98);
	room.add(pane);
	{
		// A thin wall screen. The picture is flat, so the screen never lights the room.
		const W = 2.62, H = 1.64, art = document.createElement('canvas');
		art.width = 1572; art.height = 984;
		const map = new T.CanvasTexture(art);
		map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
		box(0, 0, 0.06, W + 0.09, H + 0.09, 0.1, mat('#0d1315', 0.4), 0.025, pane);
		mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map, toneMapped: false }), 0, 0, 0.113, pane);
		const photo = new Image();
		photo.onload = () => { art.getContext('2d')!.drawImage(photo, 0, 0, 1572, 984); map.needsUpdate = true; schedule(); };
		photo.src = '/garagem-convite.webp';
	}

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
	const bronze = mat('#a8622f', 0.85);
	const cabinet = new T.Group();
	cabinet.position.set(2.98, 0, -2.9);
	room.add(cabinet);
	{
		const cw = 2.5, low = 1.22, high = 3.12, cy = (low + high) / 2, ch = high - low;
		box(0, cy, -0.12, cw, ch, 0.06, mat('#26343a', 0.05), 0.02, cabinet);
		for (const d of [-1, 1]) box((d * cw) / 2, cy, 0.09, 0.06, ch + 0.06, 0.46, gunmetal, 0.012, cabinet);
		for (const y of [low, low + 0.86, high]) box(0, y, 0.09, cw, 0.06, 0.46, gunmetal, 0.012, cabinet);
		const cup = (x: number, y: number, metal: T.Material, size: number, plinth: number) => {
			const profile = [[0.116, 0], [0.127, 0.014], [0.094, 0.029], [0.041, 0.047], [0.027, 0.107], [0.056, 0.13], [0.038, 0.151], [0.115, 0.218], [0.153, 0.303], [0.16, 0.411], [0.17, 0.425], [0.158, 0.437], [0.148, 0.421], [0.135, 0.32], [0.09, 0.24], [0, 0.205]];
			const base = y + plinth;
			mesh(new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r * size, h * size)), 48), metal, x, base, 0.09, cabinet);
			for (const d of [-1, 1]) tube([[0.142, 0.375], [0.213, 0.39], [0.192, 0.283], [0.101, 0.222]].map(([r, h]) => [x + d * r * size, base + h * size, 0.09]), 0.013, metal, cabinet);
			box(x, y + plinth / 2, 0.09, 0.32 * size, plinth, 0.27 * size, black, 0.012, cabinet);
			box(x, y + plinth / 2, 0.09 + 0.136 * size, 0.19 * size, plinth * 0.42, 0.004, metal, 0, cabinet);
		};
		const top = low + 0.89;
		cup(-0.76, top, satin, 1.12, 0.12);
		cup(0, top, brass, 1.36, 0.2);
		cup(0.76, top, bronze, 1, 0.08);
		// A coin under each cup, of the same metal: energy, charges and places.
		const coin = (x: number, metal: T.MeshStandardMaterial, draw: (s: T.Shape) => void) => {
			const y = low + 0.03, r = 0.27, at = y + 0.05 + r;
			const deep = metal.clone(); deep.color.multiplyScalar(0.62); deep.roughness = 0.5;
			box(x, y + 0.035, 0.09, 0.3, 0.07, 0.2, black, 0.014, cabinet);
			// The edge is milled, as on a real coin.
			const rim = new T.CylinderGeometry(r, r, 0.07, 120, 1, true);
			const at_ = rim.attributes.position as T.BufferAttribute;
			for (let i = 0; i < at_.count; i++) if (i % 2) { at_.setX(i, at_.getX(i) * 0.975); at_.setZ(i, at_.getZ(i) * 0.975); }
			rim.computeVertexNormals();
			mesh(rim, metal, x, at, 0.09, cabinet).rotation.x = Math.PI / 2;
			mesh(new T.CylinderGeometry(r * 0.86, r * 0.86, 0.05, 72), deep, x, at, 0.09, cabinet).rotation.x = Math.PI / 2;
			mesh(new T.TorusGeometry(r * 0.92, r * 0.075, 14, 90), metal, x, at, 0.122, cabinet);
			mesh(new T.TorusGeometry(r * 0.74, r * 0.018, 10, 90), metal, x, at, 0.117, cabinet);
			const s = new T.Shape(); draw(s);
			mesh(new T.ExtrudeGeometry(s, { depth: 0.022, bevelThickness: 0.008, bevelSize: 0.007, bevelSegments: 3 }), metal, x, at, 0.114, cabinet);
		};
		const poly = (s: T.Shape, pts: number[][]) => { pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); };
		coin(-0.76, satin, (s) => poly(s, [[-0.12, 0.062], [0.1, 0.062], [0.1, 0.03], [0.128, 0.03], [0.128, -0.03], [0.1, -0.03], [0.1, -0.062], [-0.12, -0.062]]));
		coin(0, brass, (s) => poly(s, [[0.03, 0.14], [-0.1, -0.024], [-0.01, -0.024], [-0.03, -0.14], [0.1, 0.024], [0.01, 0.024]]));
		coin(0.76, bronze, (s) => poly(s, [[0, 0.14], [0.036, 0.036], [0.14, 0], [0.036, -0.036], [0, -0.14], [-0.036, -0.036], [-0.14, 0], [-0.036, 0.036]]));
	}
	// Dual DC dispenser. Its screen is a static texture, with no per-frame canvas work.
	const kiosk = new T.Group();
	room.add(kiosk);
	kiosk.position.set(-3.5, 0, 0.75);
	kiosk.rotation.y = 0.3;

	const shell = new T.MeshPhysicalMaterial({ color: '#dfe6e2', metalness: 0.28, roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.22 });
	const glass = new T.MeshPhysicalMaterial({ color: '#070c0e', metalness: 0.2, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.55 });
	const bezel = mat('#223037', 0.72);
	const concrete = mat('#59646a', 0.05);
	concrete.roughness = 0.85;
	const rounded = (w: number, h: number, r: number) => {
		const p = new T.Shape();
		p.moveTo(-w / 2 + r, -h / 2);
		p.lineTo(w / 2 - r, -h / 2); p.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
		p.lineTo(w / 2, h / 2 - r); p.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
		p.lineTo(-w / 2 + r, h / 2); p.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
		p.lineTo(-w / 2, -h / 2 + r); p.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
		return p;
	};
	/** A slab with a real radius seen from the front, and a small bevel that catches the light. */
	const slab = (y: number, z: number, w: number, h: number, d: number, r: number, m: T.Material, bevel = 0.02) =>
		mesh(new T.ExtrudeGeometry(rounded(w - bevel * 2, h - bevel * 2, r), { depth: d - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 20 }), m, 0, y, z - d / 2 + bevel, kiosk);
	// Base, body, front glass and the light that runs around it.
	box(0, 0.07, 0, 1.08, 0.12, 0.8, concrete, 0.03, kiosk);
	box(0, 0.15, 0, 0.8, 0.06, 0.52, black, 0.01, kiosk);
	slab(1.26, 0, 0.88, 2.16, 0.54, 0.13, shell, 0.03);
	slab(1.27, 0.262, 0.76, 2.02, 0.05, 0.09, limeLight, 0.006);
	slab(1.27, 0.272, 0.736, 1.996, 0.05, 0.08, glass, 0.01);
	for (const d of [-1, 1]) {
		for (let i = 0; i < 16; i++) box(0.438 * d, 0.42 + i * 0.042, -0.03, 0.012, 0.017, 0.33, black, 0, kiosk);
		box(0.441 * d, 1.3, -0.245, 0.006, 1.9, 0.01, bezel, 0, kiosk);
	}
	const display = document.createElement('canvas');
	display.width = 720;
	display.height = 1200;
	const lcd = display.getContext('2d')!;
	const type = (size: number, weight = 700) => weight + ' ' + size + 'px ' + getComputedStyle(document.body).fontFamily;
	const sky = lcd.createLinearGradient(0, 0, 0, 1200);
	sky.addColorStop(0, '#12302a');
	sky.addColorStop(0.5, '#0b1a19');
	sky.addColorStop(1, '#070d0f');
	lcd.fillStyle = sky;
	lcd.fillRect(0, 0, 720, 1200);
	lcd.fillStyle = '#f3f9e7';
	lcd.font = type(66, 800);
	lcd.letterSpacing = '-2px';
	lcd.fillText('Flashub', 52, 98);
	lcd.textAlign = 'right';
	lcd.fillStyle = '#b3c5b9';
	lcd.font = type(56, 800);
	lcd.fillText('DC', 668, 96);
	lcd.textAlign = 'center';
	lcd.lineCap = 'round';
	// Segments of the power dial: the closer to the end, the brighter.
	for (let i = 0; i < 44; i++) {
		const t = Math.PI * (0.78 + (i / 43) * 1.44);
		lcd.strokeStyle = i < 36 ? `rgba(212,238,136,${0.35 + (i / 36) * 0.65})` : '#2b443c';
		lcd.lineWidth = 11;
		lcd.beginPath();
		lcd.moveTo(360 + Math.cos(t) * 238, 420 + Math.sin(t) * 238);
		lcd.lineTo(360 + Math.cos(t) * 276, 420 + Math.sin(t) * 276);
		lcd.stroke();
	}
	lcd.fillStyle = '#ffffff';
	lcd.font = type(206, 800);
	lcd.letterSpacing = '-12px';
	lcd.fillText('150', 354, 470);
	lcd.letterSpacing = '0px';
	lcd.fillStyle = lime;
	lcd.font = type(58, 800);
	lcd.fillText('kW', 360, 556);
	lcd.fillStyle = '#f3f9e7';
	lcd.font = type(62, 800);
	lcd.letterSpacing = '-3px';
	lcd.fillText('Pronto para usar', 360, 772);
	for (const [i, x] of [52, 370].entries()) {
		lcd.fillStyle = i ? '#17302a' : lime;
		lcd.beginPath();
		lcd.roundRect(x, 846, 298, 270, 40);
		lcd.fill();
		lcd.textAlign = 'left';
		lcd.fillStyle = i ? '#f3f9e7' : '#12201d';
		lcd.font = type(120, 800);
		lcd.fillText(String(i + 1), x + 34, 972);
		lcd.font = type(66, 800);
		lcd.fillText('CCS2', x + 34, 1062);
	}
	const panel = new T.CanvasTexture(display);
	panel.colorSpace = T.SRGBColorSpace;
	panel.anisotropy = 8;
	mesh(new T.PlaneGeometry(0.612, 1.02), new T.MeshBasicMaterial({ map: panel, toneMapped: false }), 0, 1.66, 0.299, kiosk);
	// Tap to pay, drawn on the glass, and the stop button in its own recess.
	const tap = document.createElement('canvas');
	tap.width = 512;
	tap.height = 256;
	const n = tap.getContext('2d')!;
	n.strokeStyle = '#f3f9e7';
	n.lineWidth = 10;
	n.lineCap = 'round';
	n.beginPath();
	n.roundRect(20, 30, 472, 196, 52);
	n.globalAlpha = 0.45;
	n.stroke();
	n.globalAlpha = 1;
	n.lineWidth = 13;
	for (let i = 0; i < 4; i++) {
		n.beginPath();
		n.arc(56, 128, 40 + i * 27, -0.62, 0.62);
		n.stroke();
	}
	n.fillStyle = '#f3f9e7';
	n.font = type(54, 800);
	n.fillText('Aproxime', 212, 146);
	const tapMap = new T.CanvasTexture(tap);
	tapMap.colorSpace = T.SRGBColorSpace;
	mesh(new T.PlaneGeometry(0.4, 0.2), new T.MeshBasicMaterial({ map: tapMap, transparent: true, toneMapped: false }), -0.09, 0.98, 0.3, kiosk);
	mesh(new T.CylinderGeometry(0.066, 0.066, 0.016, 40), mat('#f3b72a'), 0.225, 0.98, 0.302, kiosk).rotation.x = Math.PI / 2;
	mesh(new T.CylinderGeometry(0.04, 0.046, 0.05, 36), mat('#d3281f'), 0.225, 0.98, 0.33, kiosk).rotation.x = Math.PI / 2;
	// CCS2 plug seen in profile: nose in the dock, grip down, thick cable out of the grip.
	const rubberGrip = mat('#181e21', 0.1); rubberGrip.roughness = 0.62;
	const plug = (d: number) => {
		const g = new T.Group();
		g.position.set(d * 0.5, 1.36, 0.07);
		kiosk.add(g);
		const solid = (pts: (s: T.Shape) => void, depth: number, m: T.Material, z = 0, bevel = 0.022) => {
			const s = new T.Shape(); pts(s);
			const geo = new T.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 24 });
			return mesh(geo, m, 0, 0, z - depth / 2 + bevel, g);
		};
		// Dock: a collar on the flank that the nose goes into.
		box(-0.035, 0, 0, 0.09, 0.4, 0.3, bezel, 0.03, g);
		box(0.012, 0, 0, 0.03, 0.34, 0.25, limeLight, 0.012, g);
		solid((s) => { s.moveTo(0.03, 0.115); s.lineTo(0.13, 0.115); s.lineTo(0.13, -0.135); s.lineTo(0.03, -0.135); s.closePath(); }, 0.2, mat('#0c1113', 0.2));
		solid((s) => {
			s.moveTo(0.13, 0.1);
			s.bezierCurveTo(0.24, 0.115, 0.33, 0.07, 0.375, -0.02);
			s.bezierCurveTo(0.42, -0.12, 0.425, -0.26, 0.41, -0.42);
			s.lineTo(0.315, -0.42);
			s.bezierCurveTo(0.32, -0.3, 0.3, -0.2, 0.25, -0.15);
			s.bezierCurveTo(0.215, -0.118, 0.17, -0.118, 0.13, -0.118);
			s.closePath();
		}, 0.165, shell);
		// Dark grip over the light body, and the button under the thumb.
		solid((s) => {
			s.moveTo(0.372, -0.075); s.bezierCurveTo(0.41, -0.16, 0.42, -0.28, 0.413, -0.425);
			s.lineTo(0.312, -0.425); s.bezierCurveTo(0.318, -0.31, 0.3, -0.215, 0.262, -0.165);
			s.closePath();
		}, 0.182, rubberGrip, 0, 0.026);
		box(0.255, 0.112, 0, 0.09, 0.03, 0.06, limeLight, 0.012, g);
		mesh(new T.CylinderGeometry(0.05, 0.036, 0.11, 28), black, 0.362, -0.5, 0, g);
		// Out of the grip, a round loop, and back to the shoulder of the station.
		tube([[0.362, -0.5, 0], [0.365, -0.66, 0], [0.345, -0.86, 0.03], [0.31, -0.96, 0.05], [0.235, -1.005, 0.06], [0.155, -0.95, 0.06], [0.115, -0.76, 0.03], [0.125, -0.3, -0.13], [0.15, 0.1, -0.2], [0.13, 0.42, -0.2], [0.05, 0.56, -0.17], [-0.06, 0.58, -0.15]], 0.033, rubber, g, 120);
		mesh(new T.CylinderGeometry(0.052, 0.052, 0.1, 28), bezel, -0.02, 0.58, -0.155, g).rotation.z = Math.PI / 2;
		if (d < 0) for (const o of [...g.children] as T.Mesh[]) {
			o.updateMatrix();
			const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
			geo.applyMatrix4(o.matrix); geo.scale(-1, 1, 1);
			for (const at of Object.values(geo.attributes) as T.BufferAttribute[]) for (let k = 0; k < at.count; k += 3) for (let c = 0; c < at.itemSize; c++) { const q = at.getComponent(k, c); at.setComponent(k, c, at.getComponent(k + 1, c)); at.setComponent(k + 1, c, q); }
			o.geometry = geo; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0);
		}
	};
	plug(1); plug(-1);
	// ---- The shop: a low counter under the trophies, clear of the gate.
	const coat = new T.MeshPhysicalMaterial({ color: '#2f5647', metalness: 0.2, roughness: 0.46, clearcoat: 0.3 });
	const oak = mat('#b58a58', 0.02); oak.roughness = 0.62;
	{
		const shop = new T.Group();
		shop.position.set(2.98, 0, -2.2); room.add(shop);
		const w = 2.3, h = 0.84, dp = 0.62;
		box(0, 0.05, -0.02, w - 0.12, 0.1, dp - 0.1, black, 0.01, shop);
		box(0, 0.1 + h / 2, -dp / 2 + 0.03, w, h, 0.06, coat, 0.012, shop);
		for (const d of [-1, 1]) box((d * (w - 0.08)) / 2, 0.1 + h / 2, 0, 0.08, h, dp, coat, 0.016, shop);
		box(0, 0.13, 0, w, 0.07, dp, coat, 0.012, shop);
		box(0, 0.1 + h + 0.03, 0.02, w + 0.1, 0.07, dp + 0.1, oak, 0.018, shop);
		// Name on the front, painted, with no light of its own.
		const c = document.createElement('canvas'); c.width = 1840; c.height = 208;
		const q = c.getContext('2d')!; q.fillStyle = '#12201d'; q.fillRect(0, 0, 1840, 208);
		q.fillStyle = '#d4ee88'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '800 150px ' + face; q.letterSpacing = '-5px'; q.fillText('Loja', 920, 110);
		const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
		box(0, 0.8, dp / 2 - 0.03, w - 0.14, 0.25, 0.05, coat, 0.01, shop);
		mesh(new T.PlaneGeometry(w - 0.17, 0.241), new T.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 0.8, dp / 2 - 0.003, shop);
		// Three things for sale behind the glass: a lamp, an emblem and samples for the walls.
		mesh(new T.PlaneGeometry(w - 0.16, 0.52), new T.MeshBasicMaterial({ color: '#3b5148' }), 0, 0.42, -dp / 2 + 0.065, shop);
		for (const x of [-0.36, 0.36]) box(x, 0.42, 0, 0.03, 0.52, dp - 0.12, coat, 0, shop);
		['#d4ee88', '#9b7bff', '#ff9d4d'].forEach((hue, i) => {
			const x = -0.92 + i * 0.2, m = new T.MeshStandardMaterial({ color: hue, roughness: 0.35, emissive: hue, emissiveIntensity: 0.18 });
			box(x, 0.195, 0.08, 0.12, 0.06, 0.12, black, 0.012, shop);
			mesh(new T.CapsuleGeometry(0.045, 0.19, 8, 24), m, x, 0.365, 0.08, shop);
		});
		[brass, satin].forEach((m, i) => {
			const x = i ? 0.15 : -0.15;
			box(x, 0.19, 0.08, 0.18, 0.05, 0.12, black, 0.012, shop);
			const e = mesh(new T.CylinderGeometry(0.125, 0.125, 0.035, 6), m, x, 0.35, 0.08, shop); e.rotation.x = Math.PI / 2;
			mesh(new T.CylinderGeometry(0.066, 0.066, 0.045, i ? 32 : 4), coat, x, 0.35, 0.083, shop).rotation.x = Math.PI / 2;
		});
		['#a5674a', '#8a7a5f', '#c9ccc6'].forEach((hue, i) => {
			const m = mat(hue, 0.02); m.roughness = 0.85;
			const o = box(0.53 + i * 0.2, 0.36, 0.06, 0.17, 0.3, 0.035, m, 0.008, shop); o.rotation.x = -0.16;
		});
		// A paper bag on the counter says shop before the word is read.
		const paper = mat('#e9dfc8', 0); paper.roughness = 0.9;
		const bag = new T.Group(); bag.position.set(0.86, 1.005, 0.06); bag.rotation.y = -0.3; shop.add(bag);
		box(0, 0.12, 0, 0.23, 0.24, 0.12, paper, 0.004, bag);
		for (const z of [-0.045, 0.045]) tube([[-0.055, 0.235, z], [-0.05, 0.3, z], [0.05, 0.3, z], [0.055, 0.235, z]], 0.006, coat, bag);
		const z = new T.Shape(); [[0.03, 0.14], [-0.1, -0.024], [-0.01, -0.024], [-0.03, -0.14], [0.1, 0.024], [0.01, 0.024]].forEach(([x, y], i) => (i ? z.lineTo(x * 0.5, y * 0.5) : z.moveTo(x * 0.5, y * 0.5)));
		mesh(new T.ExtrudeGeometry(z, { depth: 0.002, bevelEnabled: false }), night, 0, 0.12, 0.061, bag);
	}
	{
		const cart = new T.Group();
		cart.position.set(-2.12, 0, -1.55); cart.rotation.y = 0.16; room.add(cart);
		const w = 1.12, dp = 0.56;
		const dark = mat('#1a2326', 0.5);
		for (const x of [-1, 1]) for (const z of [-1, 1]) {
			mesh(new T.CylinderGeometry(0.07, 0.07, 0.05, 28), black, x * (w / 2 - 0.12), 0.1, z * (dp / 2 - 0.1), cart).rotation.z = Math.PI / 2;
			box(x * (w / 2 - 0.12), 0.19, z * (dp / 2 - 0.1), 0.09, 0.05, 0.09, steel, 0.01, cart);
		}
		box(0, 0.54, 0, w, 0.66, dp, dark, 0.035, cart);
		[0.335, 0.555, 0.735].forEach((y, i) => {
			const hh = [0.21, 0.19, 0.13][i];
			box(0, y, dp / 2 + 0.006, w - 0.09, hh, 0.03, coat, 0.014, cart);
			box(0, y + hh / 2 - 0.04, dp / 2 + 0.034, w - 0.34, 0.026, 0.026, satin, 0.01, cart);
		});
		box(0, 0.885, 0, w + 0.06, 0.05, dp + 0.05, rubber, 0.02, cart);
		tube([[-w / 2 - 0.02, 0.8, -0.16], [-w / 2 - 0.13, 0.86, -0.16], [-w / 2 - 0.13, 0.86, 0.16], [-w / 2 - 0.02, 0.8, 0.16]], 0.018, satin, cart);
		// Spray cans in the colours of the shop, a fan of samples and a lamp.
		(['#d4ee88', '#6fc7b4', '#9b7bff', '#ff9d4d'] as const).forEach((hue, i) => {
			const x = -0.43 + i * 0.155, z = i % 2 ? -0.1 : 0.03, m = mat(hue, 0.3);
			mesh(new T.CylinderGeometry(0.058, 0.058, 0.25, 32), m, x, 1.035, z, cart);
			mesh(new T.CylinderGeometry(0.03, 0.058, 0.045, 32), satin, x, 1.18, z, cart);
			mesh(new T.CylinderGeometry(0.024, 0.024, 0.045, 24), black, x, 1.222, z, cart);
		});
		['#12201d', '#5f8f3a', '#a9cf63', '#d4ee88', '#f1f4df'].forEach((hue, i) => {
			const o = box(0.3, 0.918 + i * 0.006, 0.05, 0.1, 0.005, 0.32, mat(hue, 0.05), 0, cart); o.rotation.y = 0.5 - i * 0.26;
		});
	}
	// The bay is only a line of light. It is measured from the parked car, so any model sits in its middle.
	{
		const body = actual ? new T.Box3().setFromObject(actual) : new T.Box3(new T.Vector3(-1, 0, -2.3), new T.Vector3(1, 1, 2.6));
		const at = body.getCenter(new T.Vector3()), size = body.getSize(new T.Vector3());
		const wide = size.x + 0.9, long = size.z + 0.9, halo = 0.3, k = 190;
		const e = document.createElement('canvas');
		e.width = Math.round((wide + halo * 2) * k); e.height = Math.round((long + halo * 2) * k);
		const l = e.getContext('2d')!;
		l.strokeStyle = l.shadowColor = '#fff';
		for (const [blur, w, o] of [[34, 12, 0.3], [0, 11, 1]]) { l.shadowBlur = blur; l.lineWidth = w; l.globalAlpha = o; l.beginPath(); l.roundRect(halo * k, halo * k, wide * k, long * k, 0.3 * k); l.stroke(); }
		const edge = new T.MeshBasicMaterial({ map: new T.CanvasTexture(e), color: initial, transparent: true, depthWrite: false, toneMapped: false });
		edge.map!.anisotropy = 8;
		mesh(new T.PlaneGeometry(wide + halo * 2, long + halo * 2), edge, at.x, 0.04, at.z).rotation.x = -Math.PI / 2;
		tinted.push(edge);
	}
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
	for (const [x, z, width, depth] of [[-3.5, 0.75, 2.1, 1.3], [2.98, -2.1, 3, 1.3], [-2.12, -1.55, 1.7, 1.1]]) {
		mesh(new T.PlaneGeometry(width, depth), shadow, x, 0.043, z).rotation.x = -Math.PI / 2;
	}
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
	/** Where each label hangs: the point of the object, the side of it the label takes and the stop it belongs to. */
	const spots: [T.Vector3, number, number][] = [
		[new T.Vector3(-2.98, 3.09, -2.9), -1, -1],
		[new T.Vector3(2.98, 3.16, -2.7), -1, 1],
		[new T.Vector3(0, signY - signHeight / 2, -2.8), 1, 0],
		[new T.Vector3(-3.5, 0.6, 1.1), 0, -1],
		[new T.Vector3(2.98, 0.06, -1.85), 1, 1],
		[new T.Vector3(-2.12, 0.06, -1.25), 1, -1],
	];
	const projected = new T.Vector3();
	const bounds = buttons.map(() => 0);
	let below = 96;
	// The camera is one set of numbers, so any move starts from where it is.
	type Pose = { eye: T.Vector3; at: T.Vector3; tan: number; x: number; y: number; full: number };
	const pose: Pose = { eye: new T.Vector3(), at: new T.Vector3(), tan: 0.3, x: 0, y: 0, full: 0 };
	const origin: Pose = { eye: new T.Vector3(), at: new T.Vector3(), tan: 0.3, x: 0, y: 0, full: 0 };
	let place: GaragePlace | null = null,
		/** Height the picture will have at the end, while the canvas is still taller. */
		goal = 0,
		travel = 1,
		began = 0,
		bow = 0,
		pull = 0,
		visible = true,
		card: HTMLCanvasElement | null = null;
	const ease = (k: number) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
	/** Whoever holds a phone upright walks along the garage instead of turning around the car. */
	const walks = () => !!onStop && width < height && !host.closest('[data-shop]');
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	let walk = 0,
		dock = 0,
		stepped = 0,
		held = false;
	const go = (stop: number) => {
		dock = Math.max(-1, Math.min(1, stop));
		onStop?.(dock);
		schedule();
	};
	const overview = (showGate: boolean): Pose => {
		if (walks() && !showGate) {
			const from = Math.min(1, Math.max(0, Math.floor(walk + 1))), k = walk + 1 - from;
			const [a, b] = [stops[from], stops[from + 1]];
			const mix = (n: number) => new T.Vector3().fromArray(a[n] as number[]).lerp(new T.Vector3().fromArray(b[n] as number[]), k);
			const eye = mix(0), at = mix(1), half = Math.max(T.MathUtils.lerp(a[2], b[2], k), (2.9 * width) / height);
			return { eye, at, tan: (half * height) / width / eye.distanceTo(at) / (magnify / 0.84), x: 0, y: 0.035, full: height };
		}
		const portrait = width < height;
		const radius = portrait ? 9 : 8;
		// Extend the orbit into a lateral track, keeping the camera inside the left wall.
		const orbit = Math.max(-0.5, angle);
		const track = showGate ? 1 : T.MathUtils.smoothstep(-angle, 0.5, 1.4);
		const mix = (a: number, b: number) => T.MathUtils.lerp(a, b, track);
		const half = portrait ? 3.78 : Math.max(4.3, (1.9 * width) / height);
		return {
			eye: new T.Vector3(mix(radius * Math.sin(orbit), mid), mix(portrait ? 3.02 : 2.29, 2.12), mix(radius * Math.cos(orbit), 5.6)),
			at: new T.Vector3(mid * track, mix(1.36, 1.93), -3 * track),
			tan: (half * height) / width / radius / (showGate ? 1 : magnify),
			x: 0, y: 0, full: height,
		};
	};
	const closeup = (): Pose => {
		const p = places[place as Exclude<GaragePlace, 'gate'>];
		const eye = new T.Vector3(...p.eye), at = new T.Vector3(...p.at);
		// A narrow screen keeps the object above the title instead of beside it.
		const narrow = width < 700;
		return { eye, at, tan: (p.reach * (narrow ? 1.62 : 1.06)) / eye.distanceTo(at), x: narrow ? 0 : -p.side * 0.235, y: narrow ? 0.17 : 0, full: goal || height };
	};
	const blend = (a: Pose, b: Pose, k: number) => {
		pose.eye.lerpVectors(a.eye, b.eye, k);
		pose.at.lerpVectors(a.at, b.at, k);
		for (const key of ['tan', 'x', 'y', 'full'] as const) pose[key] = a[key] + (b[key] - a[key]) * k;
	};
	const shoot = (p: Pose, wide: number, tall: number) => {
		camera.position.copy(p.eye);
		camera.aspect = wide / p.full;
		camera.fov = (Math.atan(p.tan) * 360) / Math.PI;
		camera.setViewOffset(wide, p.full, p.x * wide, p.y * p.full, wide, tall);
		camera.lookAt(p.at);
		camera.updateMatrixWorld();
		renderer.render(scene, camera);
	};
	/** The whole garage, for the thumbnail that leads back to it. */
	const postcard = () => {
		if (!card) return;
		const ratio = card.width / card.height, wide = width / height;
		const tan = 4.3 / 0.88 / 8 / Math.min(ratio, wide);
		shoot({ eye: new T.Vector3(0, 2.29, 8), at: new T.Vector3(0, 1.35, 0), tan, x: 0, y: 0, full: height }, width, height);
		const source = renderer.domElement;
		const w = wide > ratio ? source.height * ratio : source.width, h = w / ratio;
		card.getContext('2d')?.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, card.width, card.height);
		card.hidden = false;
		card = null;
	};
	/** One frame of another look, copied before the browser paints the real one again. */
	const thumb = (look: GarageLook, view: 'room' | 'gate' | 'bay', target: HTMLCanvasElement) =>
		surfaces.sample(look, () => {
			if (!width || !height || !visible || !target.isConnected) return false;
			const ratio = target.width / target.height, wide = width / height;
			const light = '#' + neon.color.getHexString();
			tint(look.light);
			const pose = view === 'gate' ? overview(true) : view === 'bay'
				? { eye: new T.Vector3(0, 3.2, 8.4), at: new T.Vector3(0, 0.55, 0.6), tan: 0, x: 0, y: 0, full: height }
				: { eye: new T.Vector3(0, 2.29, 8), at: new T.Vector3(0, 1.62, 0), tan: 0, x: 0, y: 0, full: height };
			pose.tan = (view === 'gate' ? 0.44 : view === 'bay' ? 0.27 : 0.36) / Math.min(ratio, wide);
			shoot(pose, width, height);
			const source = renderer.domElement;
			const w = wide > ratio ? source.height * ratio : source.width, h = w / ratio;
			target.getContext('2d')?.drawImage(source, (source.width - w) / 2, (source.height - h) / 2, w, h, 0, 0, target.width, target.height);
			tint(light);
			return true;
		}, () => { cancelAnimationFrame(frame); render(); });
	const tint = (hex: string) => {
		neon.color.set(hex);
		accent.color.set(hex);
		tinted.forEach((m) => m.color.set(hex));
	};
	const render = () => {
		frame = 0;
		if (!width || !height || !visible) return;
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
		postcard();
		const walking = walks(), track = walking ? 0 : T.MathUtils.smoothstep(-angle, 0.5, 1.4);
		if (!held && walk !== dock) {
			const now = performance.now();
			walk += (dock - walk) * (still.matches ? 1 : 1 - Math.exp(-Math.min(50, now - stepped) / 85));
			stepped = now;
			if (Math.abs(dock - walk) < 0.002) walk = dock;
			else schedule();
		}
		if (travel < 1) travel = Math.min(1, (performance.now() - began) / TRAVEL);
		const target = place === 'gate' ? overview(true) : place ? closeup() : overview(false);
		const k = ease(travel);
		blend(origin, target, k);
		pose.eye.z += Math.sin(Math.PI * k) * bow;
		if (pull && place && place !== 'gate') {
			// Dragging the top down already shows a little of the garage behind.
			const far = overview(false);
			far.full = pose.full;
			const near = { ...pose, eye: pose.eye.clone(), at: pose.at.clone() };
			blend(near, far, pull);
		}
		shoot(pose, width, height);
		if (travel < 1) schedule();
		const top = walking ? 122 : 118, ground = height - below;
		buttons.forEach((btn, i) => {
			const [point, side, stop] = spots[i], half = btn.offsetHeight / 2 + 8;
			const v = projected.copy(point).project(camera);
			const x = Math.max(bounds[i], Math.min(width - bounds[i], ((1 + v.x) * width) / 2));
			let y = Math.max(top + half, Math.min(ground - half, ((1 - v.y) * height) / 2 + side * half));
			// Stack the labels at the edge as the driver turns toward the door.
			if (track > 0) {
				const step = Math.max(50, Math.min(60, (ground - top - half * 2) / 5));
				y = T.MathUtils.lerp(y, top + half + i * step, T.MathUtils.smoothstep(track, 0, 0.55));
			}
			btn.style.left = x + 'px';
			btn.style.top = y + 'px';
			// A label only shows at the stop of its object. The keyboard still finds it, and the garage goes there.
			btn.toggleAttribute('data-away', walking && Math.abs(walk - stop) > 0.5);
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
		width = host.clientWidth;
		height = host.clientHeight;
		if (!height || !width) return;
		// What floats over the floor: the bar, and on a phone the name of the car.
		below = parseFloat(getComputedStyle(host).getPropertyValue('--below')) || 96;
		scale = 0;
		// Drawn before the browser paints, so a new size never shows the old picture stretched.
		cancelAnimationFrame(frame);
		render();
	});
	const watch = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		if (visible) schedule();
	});
	watch.observe(host);
	resize.observe(host);
	buttons.forEach((button) => resize.observe(button));
	const canvas = renderer.domElement;
	const pointers = new Map<number, { x: number; y: number }>();
	let swipe = { x: 0, from: 0, at: 0 };
	buttons.forEach((button, i) => { button.onfocus = () => { if (walks() && !place) go(spots[i][2]); }; });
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
		if (place || e.ctrlKey || e.metaKey) return;
		e.preventDefault();
		zoom(Math.exp(-Math.sign(e.deltaY) * 0.085));
	};
	canvas.onpointerdown = (e) => {
		if (place) return;
		canvas.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (!walks()) return;
		held = true;
		swipe = { x: e.clientX, from: walk, at: e.timeStamp };
	};
	canvas.onlostpointercapture = (e) => {
		pointers.delete(e.pointerId);
		if (!held || pointers.size) return;
		held = false;
		stepped = performance.now();
		// Far enough, or a quick flick.
		const by = (swipe.x - e.clientX) / width, fast = Math.abs(by) / Math.max(1, e.timeStamp - swipe.at) > 0.0006;
		go(Math.abs(by) > 0.28 || (fast && Math.abs(by) > 0.05) ? Math.round(swipe.from) + Math.sign(by) : dock);
	};
	function rotate(delta: number) {
		if (walks()) return go(dock + Math.sign(delta));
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
		if (held) {
			const to = swipe.from + ((swipe.x - e.clientX) / width) * 1.15, over = Math.max(-1, Math.min(1, to));
			walk = over + (to - over) * 0.25;
			schedule();
			return;
		}
		rotate((last.x - e.clientX) * 0.004);
	};
	return {
		async finish(design: string, tint: string, door: string, coat: string) {
			return surfaces.apply(design, tint, door, coat);
		},
		thumb,
		go,
		rotate,
		repaint(hex: string) {
 actual?.traverse((part) => {
 if (part instanceof T.Mesh && part.material.name === 'BodyPaint') part.material.color.set(hex);
 });
 schedule();
 },
 color(hex: string) {
			tint(hex);
			schedule();
		},
		/** Moves to an object, or back to the whole garage. `height` is the one the picture ends with, when the canvas is still taller. */
		focus(next: GaragePlace | null, height_ = 0, still = false) {
			bow = place && next && place !== next ? 1.5 : 0;
			for (const key of ['tan', 'x', 'y', 'full'] as const) origin[key] = pose[key];
			origin.eye.copy(pose.eye);
			origin.at.copy(pose.at);
			place = next;
			goal = height_;
			pull = 0;
			canvas.style.touchAction = next ? 'pan-y' : 'none';
			// Without a first picture there is nowhere to come from.
			travel = still || !pose.full || !visible ? 1 : 0;
			began = performance.now();
			schedule();
		},
		pull(amount: number) {
			pull = amount;
			schedule();
		},
		/** The canvas now has the final height. */
		land() {
			goal = 0;
		},
		postcard(target: HTMLCanvasElement) {
			card = target;
			schedule();
		},
		zoom,
		reset() {
			magnify = 0.84;
			angle = 0;
			go(0);
		},
		dispose() {
			cancelAnimationFrame(frame);
			window.clearTimeout(settle);
			resize.disconnect();
			watch.disconnect();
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
