// Original Flashub miniatures. No third-party geometry or textures.
// Run node tools/build-byd.mjs from the workspace root.
import * as T from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
globalThis.FileReader = class {
	readAsArrayBuffer(blob) {
		blob.arrayBuffer().then((b) => {
			this.result = b;
			this.onloadend();
		});
	}
};
// length, width, height, wheelbase (m), tire radius, windshield ends, roof rear, beltline, nose height, spokes
const specs = {
	'ora-03': [4.235, 1.825, 1.603, 2.65, 0.343, 1.09, 0.33, -1.04, 1.02, 0.824, 5],
	'ora-5': [4.471, 1.833, 1.641, 2.72, 0.358, 1.18, 0.4, -1.16, 1.04, 0.875, 4],
	'haval-h6': [4.703, 1.886, 1.73, 2.738, 0.367, 1.19, 0.49, -1.23, 1.085, 0.99, 10],
	ex30: [4.233, 1.837, 1.555, 2.65, 0.354, 1.07, 0.38, -1.09, 1.02, 0.885, 5],
	'model-3': [4.72, 1.85, 1.441, 2.875, 0.336, 1.08, 0.16, -0.74, 0.91, 0.643, 9],
	'kwid-e-tech': [3.734, 1.579, 1.5, 2.423, 0.294, 1, 0.33, -0.98, 0.94, 0.765, 4],
	shark: [5.457, 1.971, 1.925, 3.26, 0.399, 1.24, 0.63, -0.63, 1.21, 1.15, 6],
	'dolphin-mini': [3.78, 1.715, 1.58, 2.5, 0.307, 1.21, 0.35, -1.08, 0.99, 0.76, 5],
	dolphin: [4.125, 1.77, 1.57, 2.7, 0.319, 1.26, 0.37, -1.07, 0.96, 0.78, 5],
	seal: [4.8, 1.875, 1.46, 2.92, 0.343, 1.06, 0.14, -0.73, 0.91, 0.65, 10],
	'yuan-plus': [4.455, 1.875, 1.615, 2.72, 0.352, 1.12, 0.39, -1.11, 1.01, 0.865, 5],
	'yuan-pro': [4.31, 1.83, 1.675, 2.62, 0.344, 1.16, 0.47, -1.21, 1.02, 0.88, 5],
	'song-plus': [4.705, 1.89, 1.68, 2.765, 0.361, 1.15, 0.42, -1.17, 1.03, 0.876, 10],
};
for (const [model, [L, W, H, B, r, base, roof, back, belt, nose, spokes]] of Object.entries(specs)) {
	const ora = model.startsWith('ora-'),
		haval = model === 'haval-h6',
		volvo = model === 'ex30',
		tesla = model === 'model-3',
		kwid = model === 'kwid-e-tech';
	const brand = ora || haval ? 'gwm' : volvo ? 'volvo' : tesla ? 'tesla' : kwid ? 'renault' : 'byd';
	if (brand === 'byd' && ['dolphin-mini', 'song-plus'].includes(model)) continue;
	const out = 'apps/web/public/vehicles/' + brand + '/';
	mkdirSync(out, { recursive: true });
	const truck = model === 'shark',
		mini = model === 'dolphin-mini',
		dolphin = model === 'dolphin',
		seal = tesla || model === 'seal',
		song = model === 'song-plus',
		pro = model === 'yuan-pro',
		suv = volvo || haval || model === 'ora-5' || pro || song || model === 'yuan-plus';
	const w = W / 2,
		f = L / 2 - 0.087,
		rear = -L / 2 + 0.055,
		bottom = truck ? 0.28 : seal ? 0.135 : 0.18;
	const scene = new T.Group(),
		batches = new Map();
	function material(name, color, metalness = 0.25, roughness = 0.35, glow = 0) {
		const m = new T.MeshStandardMaterial({
			color,
			metalness,
			roughness,
			side: T.DoubleSide,
			emissive: glow ? color : 0,
			emissiveIntensity: glow,
		});
		m.name = name;
		return m;
	}
	const paint = material('BodyPaint', 0xd7e2ee, 0.44, 0.24),
		glass = material('Glass', 0x0e1e2b, 0.53, 0.135),
		matte = material('Trim', 0x14191f, 0.13, 0.5),
		rubber = material('Tyres', 0x0b0d10, 0.03, 0.85),
		chrome = material('Alloy', 0xc1c9d1, 0.81, 0.21),
		led = material('LED', 0xedfdff, 0.05, 0.17, 2.4),
		red = material('Taillights', 0xc10c14, 0.27, 0.2, 0.82),
		gun = material('Gunmetal', 0x38424a, 0.62, 0.29);
	function add(g, m, x = 0, y = 0, z = 0, rot = [0, 0, 0]) {
		g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
		g.translate(x, y, z);
		if (!batches.has(m)) batches.set(m, []);
		const geo = g.index ? g.toNonIndexed() : g;
		geo.deleteAttribute('uv');
		batches.get(m).push(geo);
	}
	function box(m, x, y, z, a, b, c, rad = 0.0, rot) {
		add(rad ? new RoundedBoxGeometry(a, b, c, 1, rad) : new T.BoxGeometry(a, b, c), m, x, y, z, rot);
	}
	function line(m, arr, width) {
		const curve = new T.CatmullRomCurve3(arr.map((p) => new T.Vector3(...p)));
		add(new T.TubeGeometry(curve, arr.length * 3, width, 6, false), m);
	}
	// Longitudinal sections with rolled shoulders and a rounded hood.
	function loft(m, sections) {
		const pts = [],
			indices = [],
			steps = 64;
		for (const [i, [z, a, lo, hi, taper]] of sections.entries()) {
			const h = hi - lo;
			const side = [
				[0, hi],
				[a * 0.62 * taper, hi - 0.015],
				[a * 0.92 * taper, hi - 0.04],
				[a * taper, hi - h * 0.18],
				[a, lo + h * 0.43],
				[a * 0.996, lo + h * 0.14],
				[a * 0.93, lo + 0.014],
				[a * 0.69, lo],
				[0, lo],
			];
			const loop = [
				...side,
				...side
					.slice(1, -1)
					.reverse()
					.map(([x, y]) => [-x, y]),
			];
			const curve = new T.CatmullRomCurve3(
				loop.map(([x, y]) => new T.Vector3(x, y, z)),
				true,
			);
			for (let j = 0; j < steps; j++) {
				const v = curve.getPoint(j / steps);
				const u = Math.min(1, Math.abs(v.x / a));
				// Bow the windscreen and curve the hood into both fenders.
				if (m.name === 'Windows') {
					const front = Math.max(0, (z - roof) / (base - roof));
					v.z += front * (0.081 - 0.145 * u * u);
				} else if (z >= base) {
					const hood = (z - base) / (f - base);
					const top = Math.max(0, (v.y - lo) / h);
					v.y += top ** 4 * (ora ? 0.052 : 0.028) * Math.exp(-(((u - 0.76) / 0.18) ** 2)) * hood;
					v.z -= hood * hood * (ora ? 0.099 : 0.072) * u * u;
				}
				pts.push(v.x, v.y, v.z);
				const idx = i * steps + j,
					b = i * steps + ((j + 1) % steps);
				if (i) indices.push(idx - steps, b, b - steps, idx - steps, idx, b);
			}
		}
		// Independent cap rings avoid pulling hood normals across the bumper.
		for (const end of [0, sections.length - 1]) {
			const [z, , lo, hi] = sections[end],
				center = pts.length / 3;
			pts.push(0, (lo + hi) * 0.5, z);
			for (let j = 0; j < steps; j++) {
				const p = (end * steps + j) * 3;
				pts.push(pts[p], pts[p + 1], pts[p + 2]);
				const v = center + 1 + j,
					next = center + 1 + ((j + 1) % steps);
				indices.push(...(end ? [center, next, v] : [center, v, next]));
			}
		}
		const geo = new T.BufferGeometry();
		geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
		geo.setIndex(indices);
		geo.computeVertexNormals();
		add(geo, m);
	}
	const frontAxle = B / 2 + (truck ? 0.13 : 0),
		rearAxle = frontAxle - B;
	const trunk = truck ? -0.71 : seal ? -1.83 : rear + 0.23;
	const sill = truck ? 1.21 : belt - 0.018;
	// Roll the hood into the bumper with transverse splines. The wheel shoulders
	// rise toward the projector housings while the centre stays low.
	function oraNose() {
		const cols = 64,
			rows = 32;
		const vertices = [],
			faces = [];
		for (let j = 0; j <= cols; j++) {
			const u = (j / cols) * 2 - 1,
				v = Math.abs(u);
			const shoulder = Math.exp(-(((v - 0.744) / 0.178) ** 2));
			const edge = v ** 6;
			const path = [
				[base - 0.08, belt + 0.007, 0.94],
				[base + 0.16, belt + 0.001, 0.96],
				[f - 0.49, nose + 0.122, 0.982],
				[f - 0.245, nose + 0.082, 0.975],
				[f - 0.091, nose + 0.045, 0.965],
				[f + 0.006, nose - 0.016, 0.96],
				[f + 0.041, nose - 0.116, 0.96],
				[f + 0.063, nose - 0.208, 0.954],
				[f + 0.071, 0.548, 0.94],
				[f + 0.049, 0.445, 0.93],
				[f + 0.022, bottom + 0.145, 0.915],
				[f - 0.044, bottom + 0.082, 0.89],
			].map(([z, h, scale], i) => {
				const crest = [0.014, 0.036, 0.076, 0.093, 0.068, 0.039, 0.012, 0, 0, 0, 0, 0][i];
				const roll = [0.082, 0.087, 0.102, 0.104, 0.084, 0.074, 0.05, 0.038, 0.02, 0.01, 0, 0][i];
				const bow = Math.min(1, i / 4) * (0.078 * v * v + 0.184 * edge);
				return new T.Vector3(w * scale * u, h + crest * shoulder - roll * edge - 0.023 * v * v, z - bow);
			});
			const spline = new T.CatmullRomCurve3(path);
			for (let k = 0; k <= rows; k++) {
				vertices.push(...spline.getPoint(k / rows).toArray());
				const a = j * (rows + 1) + k,
					b = a - rows - 1;
				if (j && k) faces.push(b - 1, b, a, a, a - 1, b - 1);
			}
		}
		const surface = new T.BufferGeometry();
		surface.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
		surface.setIndex(faces);
		surface.computeVertexNormals();
		add(surface, paint);
		for (const d of [-1, 1]) {
			line(
				gun,
				[
					[0.038, nose - 0.059, f + 0.032],
					[0.31, nose - 0.062, f + 0.023],
					[0.476, nose - 0.036, f - 0.002],
					[0.486, nose + 0.031, f - 0.088],
					[0.498, nose + 0.077, f - 0.254],
					[0.449, belt + 0.01, base + 0.12],
				].map(([x, y, z]) => [x * d, y, z]),
				0.003,
			);
			line(
				matte,
				[
					[0.586, 0.302, f + 0.054],
					[0.723, 0.341, f + 0.005],
					[0.783, 0.416, f - 0.049],
					[0.802, 0.566, f - 0.087],
				].map(([x, y, z]) => [x * d, y, z]),
				0.014,
			);
			for (const x of [0.35, 0.74])
				add(
					new T.CylinderGeometry(0.009, 0.009, 0.009, 18),
					paint,
					d * x,
					0.58,
					f + 0.072 - 0.11 * x * x,
					[Math.PI / 2, 0, 0],
				);
		}
	}
	if (ora) oraNose();
	loft(paint, [
		[rear, w * 0.81, bottom + 0.092, belt - 0.05, 0.96],
		[rear + 0.16, w * 0.965, bottom + 0.02, belt + 0.032, 0.98],
		[rearAxle, w * 0.99, bottom, belt + 0.056, 0.98],
		[0, w * 0.972, bottom, belt + 0.012, 0.965],
		[base, w * 0.978, bottom, belt, 0.972],
		[frontAxle, w * 0.99, bottom, belt - 0.026, 0.958],
		...(ora
			? [
					[f - 0.29, w * 0.966, bottom + 0.032, nose + 0.029, 0.943],
					[f - 0.146, w * 0.915, bottom + 0.059, nose - 0.076, 0.905],
					[f - 0.058, w * 0.785, bottom + 0.094, nose - 0.16, 0.96],
				]
			: [
					[f - 0.24, w * 0.972, bottom + 0.032, nose + 0.094, 0.945],
					[f - 0.08, w * 0.92, bottom + 0.059, nose + 0.038, 0.955],
					[f, w * 0.78, bottom + 0.094, nose, 0.96],
				]),
	]);
	// Laminated glazing encloses the interior. Keep lamp lenses opaque.
	const windows = material('Windows', 0x102232, 0.35, 0.09);
	windows.transparent = true;
	windows.opacity = 0.71;
	windows.side = T.FrontSide;
	const leather = material('Upholstery', 0x36393c, 0.06, 0.79);
	const insert = material('SeatInset', ora ? 0x695644 : volvo ? 0x888c8b : 0x595e62, 0.03, 0.7);
	const seatY = belt + (H - belt) * 0.39;
	const seatZ = roof - 0.29;
	for (const d of [-1, 1]) {
		const x = d * w * 0.425;
		box(leather, x, seatY - 0.13, seatZ, 0.458, 0.55, 0.164, 0.079, [-0.15, 0, 0]);
		box(insert, x, seatY - 0.104, seatZ + 0.065, 0.304, 0.435, 0.07, 0.034, [-0.15, 0, 0]);
		for (const s of [-1, 1]) {
			box(leather, x + 0.188 * s, seatY - 0.14, seatZ + 0.078, 0.083, 0.457, 0.131, 0.04, [-0.15, 0, 0]);
			box(chrome, x + 0.069 * s, seatY + 0.154, seatZ - 0.04, 0.014, 0.101, 0.014);
		}
		box(insert, x, seatY + 0.234, seatZ - 0.06, 0.259, 0.179, 0.125, 0.061, [-0.1, 0, 0]);
		box(leather, x, seatY + 0.12, back + 0.18, 0.25, 0.174, 0.141, 0.063);
	}
	box(matte, 0, belt + 0.038, base - 0.3, w * 1.69, 0.13, 0.4, 0.055);
	box(glass, 0, belt + 0.174, base - 0.431, 0.334, 0.164, 0.029, 0.014, [-0.12, 0, 0]);
	box(matte, 0, H - 0.135, roof + 0.038, 0.212, 0.069, 0.063, 0.019);
	box(matte, 0, H - 0.08, roof + 0.013, 0.026, 0.075, 0.03);
	add(
		new T.TorusGeometry(0.161, 0.019, 9, 40),
		matte,
		w * 0.41,
		belt + 0.12,
		base - 0.604,
		[0.36, 0, 0],
	);
	box(leather, w * 0.41, belt + 0.12, base - 0.598, 0.26, 0.062, 0.057, 0.025);
	loft(windows, [
		[trunk, w * 0.858, sill - 0.024, sill + 0.067, 0.94],
		[back - 0.16, w * 0.904, sill - 0.028, H - 0.145, 0.864],
		[back, w * 0.91, sill - 0.028, H - 0.047, 0.838],
		[(back + roof) * 0.5, w * 0.916, sill - 0.028, H - 0.019, 0.84],
		[roof, w * 0.908, sill - 0.028, H - 0.074, 0.834],
		[(base + roof) / 2, w * 0.908, sill - 0.029, (H + sill) / 2 + 0.045, 0.9],
		[base - 0.15, w * 0.896, sill - 0.031, sill + 0.162, 0.93],
		[base, w * 0.87, sill - 0.042, sill + 0.052, 0.962],
	]);
	const roofMid = (roof + back) / 2;
	loft(paint, [
		[back - 0.065, w * 0.735, H - 0.097, H - 0.045, 0.944],
		[back + 0.085, w * 0.754, H - 0.072, H - 0.018, 0.975],
		[roofMid, w * 0.773, H - 0.062, H, 0.95],
		[roof - 0.088, w * 0.769, H - 0.069, H - 0.02, 0.944],
		[roof + 0.071, w * 0.741, H - 0.097, H - 0.048, 0.946],
	]);
	if (!mini && !truck && !ora)
		box(glass, 0, H - 0.017, roofMid, w * 1.22, 0.029, roof - back - 0.183, 0.014);
	box(matte, 0, bottom + 0.033, 0, W * 0.89, 0.081, L - 0.62, 0.035);
	if (truck) {
		box(matte, 0, belt + 0.069, (rear + trunk) / 2, W * 0.855, 0.038, trunk - rear - 0.09);
		for (let j = -6; j <= 6; j++)
			box(rubber, j * 0.12, belt + 0.094, (rear + trunk) / 2, 0.01, 0.016, trunk - rear - 0.12);
	}
	box(red, 0, belt - 0.127, rear - 0.02, W * 0.819, 0.04, 0.045, 0.014);
	box(matte, 0, bottom + 0.101, rear - 0.019, W * 0.85, 0.168, 0.055, 0.025);
	if (!ora) box(matte, 0, bottom + 0.129, f + 0.02, W * 0.82, 0.177, 0.084, 0.034);
	for (const s of [-1, 1]) {
		const points = (a) => a.map(([x, y, z]) => [x * s, y, z]);
		line(
			paint,
			points([
				[0.855 * w, sill, base],
				[0.806 * w, (H + belt) * 0.5, (base + roof) / 2],
				[0.734 * w, H - 0.047, roof],
				[0.73 * w, H - 0.018, roofMid],
				[0.731 * w, H - 0.04, back],
				[0.865 * w, sill, trunk],
			]),
			truck ? 0.045 : 0.025,
		);
		line(
			matte,
			points([
				[w * 0.918, sill, -0.2],
				[w * 0.901, sill + 0.22, -0.23],
				[w * 0.742, H - 0.044, -0.32],
			]),
			0.048,
		);
		line(
			chrome,
			points([
				[0.881 * w, sill + 0.02, trunk],
				[0.913 * w, sill + 0.01, -0.39],
				[0.907 * w, sill, base],
			]),
			0.011,
		);
		if ((suv || truck) && !ora)
			box(gun, s * 0.672 * w, H - 0.004, roofMid, 0.047, 0.039, roof - back + 0.15, 0.018);
		if (truck)
			box(paint, s * w * 0.918, belt + 0.066, (rear + trunk) / 2, 0.128, 0.102, trunk - rear, 0.032);
		else if (!seal && s === 1) box(paint, 0, H - 0.105, back - 0.222, 1.41, 0.04, 0.24, 0.019);
		for (const z of [-0.79, 0.049])
			box(seal ? paint : chrome, s * w * 0.976, belt - 0.148, z, 0.038, 0.042, 0.174, 0.018);
		for (const z of [-0.16, base - 0.2, trunk + 0.1])
			line(
				gun,
				points([
					[0.973 * w, bottom + 0.12, z],
					[0.984 * w, 0.54, z],
					[0.97 * w, belt - 0.07, z - 0.045],
				]),
				0.005,
			);
		if (!ora)
			line(
				paint,
				points([
					[w * 0.752, nose - 0.022, f],
					[w * 0.724, nose + 0.09, f - 0.26],
					[w * 0.624, belt - 0.016, base + 0.035],
				]),
				0.012,
			);
		box(matte, s * w * 0.994, bottom + 0.045, 0, 0.081, 0.104, B - 2 * r, 0.028);
		box(matte, s * w * 0.949, belt + 0.093, base - 0.26, 0.212, 0.056, 0.09, 0.027);
		box(paint, s * w * 1.079, belt + 0.142, base - 0.26, 0.244, 0.131, 0.176, 0.055);
		box(led, s * w * 1.089, belt + 0.129, base - 0.168, 0.14, 0.015, 0.009);
		box(red, s * w * 0.714, belt - 0.15, rear - 0.022, 0.26, 0.073, 0.046, 0.018);
		for (const z of [frontAxle, rearAxle]) {
			const cx = w - 0.063,
				cy = r;
			const disc = (mat, x, R, d) =>
				add(new T.CylinderGeometry(R, R, d, 32), mat, s * x, cy, z, [0, 0, Math.PI / 2]);
			disc(rubber, cx, r, 0.21);
			disc(gun, w + 0.047, r * 0.698, 0.018);
			disc(matte, w + 0.063, r * 0.612, 0.015);
			disc(chrome, w + 0.076, r * 0.183, 0.024);
			add(new T.TorusGeometry(r * 0.675, 0.009, 6, 36), chrome, s * (w + 0.079), cy, z, [
				0,
				Math.PI / 2,
				0,
			]);
			disc(gun, w + 0.071, r * 0.491, 0.008);
			disc(matte, w + 0.091, r * 0.111, 0.009);
			box(red, s * (w + 0.075), cy, z + 0.38 * r, 0.014, 0.153, 0.043);
			for (let j = 0; j < spokes; j++) {
				const angle = (j * 2 * Math.PI) / spokes;
				box(
					gun,
					s * (w + 0.082),
					cy + Math.cos(angle) * r * 0.471,
					z + Math.sin(angle) * r * 0.471,
					0.016,
					r * 0.392,
					r * 0.072,
					0,
					[angle - 0.27, 0, 0],
				);
				box(
					chrome,
					s * (w + 0.08),
					cy + Math.cos(angle) * r * 0.397,
					z + Math.sin(angle) * r * 0.397,
					0.018,
					r * 0.536,
					r * (spokes <= 5 ? 0.17 : 0.087),
					0,
					[angle + 0.145, 0, 0],
				);
			}
			const arch = Array.from({ length: 15 }, (_, i) => {
				const a = ((i / 14) * 1.24 - 0.12) * Math.PI;
				return [w + 0.016, r + Math.sin(a) * (r + 0.048), z + Math.cos(a) * (r + 0.05)];
			});
			line(truck || suv ? matte : paint, points(arch), truck ? 0.065 : 0.042);
		}
	}
	// Fascia and lamps in the local coordinates of each body.
	const y = nose - 0.104;
	if (ora) {
		box(matte, 0, 0.376, f + 0.038, 1.263, 0.19, 0.078, 0.038);
		line(
			matte,
			[
				[-0.728, 0.398, f - 0.036],
				[-0.63, 0.309, f + 0.036],
				[0, 0.228, f + 0.055],
				[0.63, 0.309, f + 0.036],
				[0.728, 0.398, f - 0.036],
			],
			0.032,
		);
		box(gun, 0, 0.26, f + 0.041, 1.38, 0.032, 0.057, 0.014);
		for (let k = 0; k < 4; k++) box(rubber, 0, 0.31 + k * 0.035, f + 0.081, 1.165, 0.011, 0.011);
		line(
			chrome,
			[
				[-0.728, 0.374, f - 0.011],
				[-0.607, 0.272, f + 0.071],
				[0, 0.253, f + 0.079],
				[0.607, 0.272, f + 0.071],
				[0.728, 0.374, f - 0.011],
			],
			0.008,
		);
		for (let j = -8; j <= 8; j++) box(gun, j * 0.064, 0.38, f + 0.079, 0.014, 0.127, 0.01);
		add(new T.CylinderGeometry(0.036, 0.036, 0.008, 40), glass, 0, y + 0.054, f + 0.036, [
			Math.PI / 2,
			0,
			0,
		]);
		add(new T.TorusGeometry(0.035, 0.004, 6, 32), chrome, 0, y + 0.054, f + 0.041);
		box(chrome, 0, y + 0.067, f + 0.044, 0.007, 0.038, 0.004);
	} else if (haval) {
		box(matte, 0, 0.637, f + 0.018, 1.38, 0.531, 0.085, 0.04);
		for (let i = 0; i < 7; i++)
			for (let j = -7; j <= 7; j++) {
				box(
					chrome,
					j * 0.081 + (i % 2) * 0.035,
					0.429 + i * 0.064,
					f + 0.069,
					0.042,
					0.024,
					0.012,
					0,
					[0, 0, 0.47],
				);
			}
		box(gun, 0, 0.734, f + 0.08, 0.313, 0.073, 0.02, 0.009);
	} else if (volvo) {
		add(new T.TorusGeometry(0.067, 0.01, 6, 32), chrome, 0, y, f + 0.02);
		box(chrome, 0, y, f + 0.03, 0.475, 0.009, 0.012, 0, [0, 0, 0.55]);
		box(matte, 0, 0.38, f + 0.036, W * 0.8, 0.186, 0.085, 0.041);
	} else if (kwid) {
		box(glass, 0, y, f + 0.024, 1.16, 0.108, 0.052, 0.015);
		box(chrome, 0, y, f + 0.065, 0.125, 0.125, 0.019, 0, [0, 0, 0.785]);
		box(glass, 0, y, f + 0.078, 0.085, 0.085, 0.016, 0, [0, 0, 0.785]);
	} else if (tesla) {
		line(
			gun,
			[
				[-0.68, 0.318, f + 0.045],
				[0, 0.29, f + 0.071],
				[0.68, 0.318, f + 0.045],
			],
			0.018,
		);
		box(chrome, 0, y + 0.056, f + 0.01, 0.089, 0.009, 0.015);
		box(chrome, 0, y + 0.029, f + 0.01, 0.009, 0.052, 0.015);
	} else if (truck) {
		box(matte, 0, 0.788, f + 0.015, W * 0.94, 0.65, 0.113, 0.055);
		for (let j = -11; j <= 11; j++) box(gun, j * 0.053, 0.793, f + 0.078, 0.021, 0.504, 0.012);
		box(led, 0, nose - 0.04, f + 0.081, W * 0.91, 0.041, 0.009);
		box(gun, 0, 0.423, f + 0.019, W * 0.98, 0.184, 0.13, 0.045);
		box(chrome, 0, 0.301, f + 0.016, 1.19, 0.088, 0.121, 0.028);
	} else if (song) {
		for (let j = 0; j < 6; j++)
			box(j % 2 ? gun : matte, 0, 0.311 + j * 0.046, f + 0.047, 1.41 - j * 0.073, 0.032, 0.029, 0.012);
	} else if (!seal) {
		box(
			pro || mini ? matte : dolphin ? glass : chrome,
			0,
			y,
			f + 0.017,
			1.51,
			mini ? 0.043 : 0.097,
			0.051,
			0.021,
		);
	}
	for (const s of [-1, 1]) {
		const strip = (m, arr, d) =>
			line(
				m,
				arr.map(([x, b, z]) => [s * x * w, y + b, f + z]),
				d,
			);
		if (ora) {
			const x = s * w * 0.691,
				h = y + 0.112;
			const dome = new T.SphereGeometry(0.18, 32, 18);
			dome.scale(1.16, 1.09, 2.76);
			add(dome, paint, x, h - 0.057, f - 0.487);
			const surround = new T.LatheGeometry(
				[
					[0.15, -0.015],
					[0.168, -0.014],
					[0.175, -0.034],
					[0.186, -0.084],
					[0.203, -0.18],
					[0.21, -0.235],
				].map(([a, b]) => new T.Vector2(a, b)),
				48,
			);
			add(surround, paint, x, h, f, [Math.PI / 2 - 0.24, 0, 0]);
			add(new T.SphereGeometry(0.039, 16, 10), glass, x, h, f - 0.066 + 0.067);
			box(led, x + 0.014 * s, h + 0.012, f + 0.038, 0.019, 0.007, 0.005);
			add(new T.TorusGeometry(0.154, 0.006, 8, 40), chrome, x, h, f - 0.066 + 0.054, [-0.21, 0, 0]);
			for (const [radius, depth, color] of [
				[0.164, 0.011, matte],
				[0.151, 0.031, glass],
				[0.07, 0.042, gun],
			]) {
				add(new T.CylinderGeometry(radius, radius, 0.032, 32), color, x, h, f - 0.066 + depth, [
					Math.PI / 2 - 0.21,
					0,
					0,
				]);
			}
			add(new T.TorusGeometry(0.135, 0.007, 8, 40), led, x, h, f - 0.066 + 0.056, [-0.21, 0, 0]);
			add(new T.TorusGeometry(0.064, 0.008, 6, 24), chrome, x, h, f - 0.066 + 0.065, [-0.21, 0, 0]);
			for (let n = 0; n < 6; n++) {
				const a = (n - 2.5) * 0.19;
				box(
					chrome,
					x + 0.106 * Math.sin(a),
					h + 0.104 * Math.cos(a),
					f - 0.066 + 0.084,
					0.016,
					0.011,
					0.007,
					0.002,
					[0, 0, -a],
				);
			}
			add(new T.TorusGeometry(0.111, 0.003, 6, 40), chrome, x, h, f - 0.066 + 0.062, [-0.21, 0, 0]);
		} else if (volvo) {
			box(glass, s * 0.605, y, f + 0.016, 0.436, 0.139, 0.068, 0.03);
			for (const h of [-0.043, 0.043])
				for (let j = 0; j < 6; j++)
					box(led, s * (0.453 + j * 0.059), y + h, f + 0.053, 0.048, 0.021, 0.011);
			box(led, s * 0.706, y, f + 0.056, 0.038, 0.102, 0.012);
			strip(
				led,
				[
					[0.77, 0, 0.055],
					[0.91, 0, -0.024],
					[0.978, 0.01, -0.187],
				],
				0.012,
			);
		} else if (kwid) {
			box(matte, s * 0.586, y - 0.203, f + 0.012, 0.248, 0.192, 0.088, 0.042);
			box(chrome, s * 0.586, y - 0.203, f + 0.058, 0.155, 0.102, 0.019, 0.009);
			strip(
				led,
				[
					[0.42, 0, 0.057],
					[0.76, 0.009, 0.055],
					[0.9, 0.069, -0.079],
				],
				0.018,
			);
		} else if (haval) {
			box(glass, s * 0.7, y, f + 0.026, 0.32, 0.092, 0.087, 0.027);
			strip(
				led,
				[
					[0.57, 0.024, 0.079],
					[0.83, 0.029, 0.071],
					[0.94, 0.031, -0.082],
				],
				0.014,
			);
			box(matte, s * 0.779, 0.48, f + 0.023, 0.128, 0.224, 0.059, 0.023);
		} else if (tesla) {
			const blade = [
				[0.447, -0.061, 0.029],
				[0.72, -0.019, 0.032],
				[0.904, 0.073, -0.093],
				[0.951, 0.138, -0.29],
			];
			strip(glass, blade, 0.033);
			strip(
				led,
				blade.map(([x, b, z]) => [x, b + 0.022, z + 0.029]),
				0.008,
			);
		} else if (truck) {
			box(rubber, s * 0.768, 0.821, f + 0.064, 0.298, 0.48, 0.039, 0.018);
			for (const h of [0.72, 0.913]) box(chrome, s * 0.763, h, f + 0.085, 0.158, 0.128, 0.018, 0.007);
			box(led, s * 0.902, 0.852, f + 0.08, 0.039, 0.53, 0.01);
			box(led, s * 0.804, 0.596, f + 0.082, 0.231, 0.04, 0.01);
			box(matte, s * 0.759, 0.433, f + 0.082, 0.239, 0.082, 0.01);
			box(led, s * 0.759, 0.433, f + 0.087, 0.16, 0.026, 0.006);
		} else {
			const eye = seal
				? [
						[0.41, -0.045, 0.041],
						[0.735, 0.014, 0.024],
						[0.911, 0.099, -0.104],
						[0.943, 0.157, -0.235],
					]
				: mini
					? [
							[0.409, -0.05, 0.022],
							[0.715, 0.018, 0.021],
							[0.916, 0.1, -0.145],
						]
					: pro
						? [
								[0.363, 0, 0.036],
								[0.702, -0.022, 0.023],
								[0.924, 0.067, -0.163],
							]
						: dolphin
							? [
									[0.352, 0.011, 0.048],
									[0.721, 0.012, 0.021],
									[0.942, 0.07, -0.182],
								]
							: [
									[0.38, 0, 0.04],
									[0.763, 0.022, 0.021],
									[0.944, 0.086, -0.165],
								];
			strip(glass, eye, mini ? 0.059 : 0.048);
			strip(
				led,
				eye.map(([x, b, z]) => [x, b + 0.026, z + 0.046]),
				0.012,
			);
			for (let j = 0; j < (pro ? 3 : 2); j++)
				box(chrome, s * w * (0.556 + j * 0.102), y - 0.015, f + 0.073, 0.064, 0.031, 0.013, 0.005);
			if (seal) {
				for (let j = 0; j < 4; j++)
					strip(
						led,
						[
							[0.556 + j * 0.042, -0.202 - j * 0.019, 0.078],
							[0.752, -0.164 - j * 0.035, 0.062],
							[0.877, -0.12 - j * 0.033, -0.029],
						],
						0.008,
					);
			} else {
				box(
					matte,
					s * w * 0.794,
					y - 0.235,
					f + 0.018,
					mini ? 0.149 : 0.18,
					pro ? 0.296 : 0.227,
					0.092,
					0.043,
					[0, 0, s * (mini ? -0.215 : 0.23)],
				);
				if (pro || mini)
					box(led, s * w * 0.794, y - 0.216, f + 0.066, 0.019, 0.139, 0.009, 0, [
						0,
						0,
						s * (mini ? -0.215 : 0.23),
					]);
				if (dolphin)
					strip(
						chrome,
						[
							[0.31, -0.188, 0.043],
							[0.681, -0.287, 0.045],
							[0.836, -0.132, 0.048],
						],
						0.011,
					);
			}
		}
	}
	// Raised lettering. No logo texture is fetched at runtime.
	// Recessed plate and satin bumper lips
	box(matte, 0, bottom + 0.166, f + 0.077, 0.477, 0.133, 0.018, 0.008);
	box(chrome, 0, bottom + 0.166, f + 0.089, 0.439, 0.103, 0.009);
	for (const d of [-1, 1]) {
		box(gun, d * 0.19, bottom + 0.177, f + 0.095, 0.013, 0.013, 0.005);
		line(
			gun,
			[
				[d * 0.063, bottom + 0.065, f + 0.062],
				[d * 0.57, bottom + 0.065, f + 0.063],
				[d * w * 0.87, bottom + 0.078, f - 0.023],
			],
			0.011,
		);
		box(glass, d * w * 1.079, belt + 0.142, base - 0.346, 0.189, 0.088, 0.018, 0.008);
		line(
			matte,
			[
				[d * w * 0.11, sill + 0.054, base + 0.003],
				[d * w * 0.43, sill + 0.077, base - 0.026],
				[d * w * 0.74, sill + 0.09, base - 0.05],
			],
			0.008,
		);
	}
	if (brand === 'byd') {
		const badgeY = truck ? 0.801 : seal ? y + 0.039 : y,
			unit = truck ? 0.161 : 0.043;
		box(matte, 0, badgeY, f + 0.078, unit * 5.12, unit * 1.39, 0.014, 0.006);
		const strokes = [
			[
				[-2.22, -0.5],
				[-2.22, 0.5],
				[-1.35, 0.5],
				[-1.13, 0.27],
				[-1.35, 0],
				[-2.22, 0],
			],
			[
				[-1.35, 0],
				[-1.12, -0.28],
				[-1.35, -0.5],
				[-2.22, -0.5],
			],
			[
				[-0.59, 0.5],
				[0, 0.02],
				[0.59, 0.5],
			],
			[
				[0, 0.02],
				[0, -0.5],
			],
			[
				[1, -0.5],
				[1, 0.5],
				[1.86, 0.5],
				[2.21, 0.24],
				[2.21, -0.24],
				[1.86, -0.5],
				[1, -0.5],
			],
		];
		for (const seq of strokes)
			for (let i = 1; i < seq.length; i++) {
				const [x1, y1] = seq[i - 1],
					[x2, y2] = seq[i];
				box(
					chrome,
					(unit * (x1 + x2)) / 2,
					badgeY + (unit * (y1 + y2)) / 2,
					f + 0.089,
					unit * (Math.hypot(x2 - x1, y2 - y1) + 0.09),
					unit * 0.165,
					0.009,
					0,
					[0, 0, Math.atan2(y2 - y1, x2 - x1)],
				);
			}
	}
	for (const [m, geos] of batches) {
		const geometry = mergeVertices(mergeGeometries(geos));
		assert(geometry.attributes.position.array.every(Number.isFinite));
		scene.add(new T.Mesh(geometry, m));
	}
	scene.name = 'Flashub ' + model;
	scene.userData = { type: 'Original approximation', dimensions: [L, W, H], wheelbase: B };
	const data = await new GLTFExporter().parseAsync(scene, { binary: true });
	assert(data.byteLength < 12000000);
	writeFileSync(out + model + '.glb', new Uint8Array(data));
	console.log(model, data.byteLength, 'bytes');
}
