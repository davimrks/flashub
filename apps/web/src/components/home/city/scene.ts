import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOLT_HEIGHT, createBolt } from './bolt';
import { createCity, PITCH } from './model';

/** What the page tells the scene. React writes it, the scene reads it every frame. */
export type CityState = {
	kwh: number;
	/** The visitor moved the slider, so the pins answer at once instead of charging. */
	touched: boolean;
	/** `scroll` puts the voucher back when the visitor scrolls up. `hand` keeps it. */
	torn: false | 'scroll' | 'hand';
};

type Parts = {
	root: HTMLElement;
	stage: HTMLElement;
	canvas: HTMLCanvasElement;
	wash: HTMLElement;
	tag: HTMLElement;
	/** Box of the flat bolt in the opening. The 3D bolt starts from the same place. */
	anchor: Element;
	opening: HTMLElement;
	/** One per scene, in order: arrival, station, receipt, voucher. */
	acts: HTMLElement[];
	receipt: HTMLElement;
	voucher: HTMLElement;
	onTear: (by: CityState['torn']) => void;
};

type Matrix = [number, number, number, number, number, number];
type Box = { x: number; y: number; w: number; h: number };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => {
	const t = clamp((v - a) / (b - a));
	return t * t * (3 - 2 * t);
};
const mix = T.MathUtils.lerp;
/** Rises a little past its height and settles, like a card piece snapping into place. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);
const css = (m: Matrix) => `matrix(${m.map((v) => v.toFixed(4)).join(',')})`;

/** Height of the camera over the model, as rise per unit of distance. */
const RISE = 0.74;
const TURN = 0.55;
const LAND = 0.8;

/**
 * Where the camera looks in each scene. `w` and `h` are the extents that must fit the free window the layout
 * reserves for the model, so every screen size gets its own framing from the CSS alone.
 */
const shots = [
	{ at: [0, 2.6, 0], w: 84, h: 66, focus: [0, 0], spread: 0, wash: 0 },
	{ at: [0, 1.5, 0], w: 27.5, h: 22, focus: [0, 0], spread: 1, wash: 0 },
	{ at: [-2.4, 3.2, -1.6], w: 17, h: 15, focus: [0, 0], spread: 1, wash: 0.7 },
	{ at: [-1, 2.5, 0], w: 27, h: 22, focus: [-1, 0], spread: 1.7, wash: 0.3 },
];

export async function createCityScene(parts: Parts, state: CityState) {
	const { root, stage, canvas, acts, receipt, voucher } = parts;
	const still = matchMedia('(prefers-reduced-motion: reduce)');
	// A software renderer would only stutter: those visitors get the illustrated version.
	const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
	renderer.setClearColor(0, 0);
	renderer.autoClear = false;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = T.PCFSoftShadowMap;
	renderer.shadowMap.autoUpdate = false;

	const world = new T.Scene();
	const camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 900);
	const pmrem = new T.PMREMGenerator(renderer);
	const room = new RoomEnvironment();
	const studio = pmrem.fromScene(room, 0.04);
	room.dispose();
	pmrem.dispose();
	const matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
	const gloss = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.2, envMap: studio.texture, envMapIntensity: 0.65 });

	const sun = new T.DirectionalLight('#fff3da', 2.5);
	sun.castShadow = true;
	const detail = innerWidth < 760 ? 1536 : 2048;
	sun.shadow.mapSize.set(detail, detail);
	sun.shadow.radius = 3.2;
	sun.shadow.normalBias = 0.06;
	sun.shadow.camera.near = 1;
	sun.shadow.camera.far = 260;
	world.add(sun, sun.target, new T.HemisphereLight('#f6fbff', '#c9cfa9', 1.5));

	const city = createCity(gloss, matte);
	world.add(city.root);
	// One board per task keeps the page answering while the model is built.
	for (const step of city.steps) {
		step();
		await new Promise((next) => setTimeout(next));
	}
	const { station, boards, traffic, bolt } = city;

	const flying = createBolt();
	const sky = new T.Scene();
	sky.add(flying.mesh);
	const lens = new T.PerspectiveCamera(35, 1, 0.1, 100);
	lens.position.z = 10;

	/* ---------- Layout: read once per resize, never while scrolling ---------- */
	let W = 1;
	let H = 1;
	let quality = T.MathUtils.clamp(devicePixelRatio, 1.5, 1.75);
	let tops: { top: number; hold: number }[] = [];
	let windows: Box[] = [];
	let slotA: Box = { x: 0, y: 0, w: 1, h: 1 };
	let slotB = slotA;
	let home = { x: 0, y: 0, h: 1 };
	let paper = { w: 1, h: 1 };
	let ticket = { w: 1, h: 1 };
	/** Where the words above the voucher end. Zero when the voucher stands beside them. */
	let wordsEnd = 0;
	let stale = true;
	/** Phase of the picture now on the canvas. */
	let drawn = -1;

	function measure() {
		stale = false;
		drawn = -1;
		const { width, height, left } = stage.getBoundingClientRect();
		if (width !== W || height !== H) {
			W = width;
			H = height;
			renderer.setPixelRatio(quality);
			renderer.setSize(W, H, false);
			lens.aspect = W / H;
			lens.updateProjectionMatrix();
		}
		const start = root.getBoundingClientRect().top;
		const inside = (el: Element | null, frame: DOMRect): Box => {
			const r = el!.getBoundingClientRect();
			return { x: r.left - left, y: r.top - frame.top, w: Math.max(1, r.width), h: Math.max(1, r.height) };
		};
		const copies = acts.map((act) => act.querySelector<HTMLElement>('.city-copy')!);
		tops = acts.map((act, i) => {
			// Copy taller than the screen (large text, tiny window) scrolls to its end before the scene moves on.
			copies[i].style.top = Math.min(0, H - copies[i].offsetHeight) + 'px';
			return { top: act.getBoundingClientRect().top - start, hold: Math.max(1, act.offsetHeight - copies[i].offsetHeight) };
		});
		windows = acts.map((act, i) => inside(act.querySelector('[data-window]'), copies[i].getBoundingClientRect()));
		[slotA, slotB] = [2, 3].map((i) => inside(acts[i].querySelector('[data-slot]'), copies[i].getBoundingClientRect()));
		const r = parts.anchor.getBoundingClientRect();
		home = { x: r.left + r.width / 2, y: r.top - start + r.height / 2, h: r.height };
		paper = { w: receipt.offsetWidth, h: receipt.offsetHeight };
		ticket = { w: voucher.offsetWidth, h: voucher.offsetHeight };
		const words = inside(acts[3].querySelector('.city-words'), copies[3].getBoundingClientRect());
		wordsEnd = words.x + words.w > slotB.x + 8 && words.y < slotB.y ? words.y + words.h : 0;
	}
	const watcher = new ResizeObserver(() => {
		stale = true;
		wake();
	});
	for (const el of [root, stage, receipt, voucher, ...acts]) watcher.observe(el);

	/* ---------- Input ---------- */
	let yaw = 0;
	let yawTo = 0;
	let turnedAt = 0;
	let grab: { id: number; x: number; yaw: number } | null = null;
	let pull: { id: number; x: number; y: number; t: number; dx: number; dy: number } | null = null;
	const abort = new AbortController();
	const on = <K extends keyof HTMLElementEventMap>(el: HTMLElement, type: K, fn: (e: HTMLElementEventMap[K]) => void) => el.addEventListener(type, fn, { signal: abort.signal });

	on(canvas, 'pointerdown', (e) => {
		if (grab || phase < 0.9 || phase > 2.4) return;
		grab = { id: e.pointerId, x: e.clientX, yaw: yawTo };
		canvas.setPointerCapture(e.pointerId);
	});
	on(canvas, 'pointermove', (e) => {
		if (grab?.id !== e.pointerId) return;
		const raw = grab.yaw - (e.clientX - grab.x) * 0.006;
		const over = Math.abs(raw) - TURN;
		// Past the edge it resists instead of stopping dead.
		yawTo = over <= 0 ? raw : Math.sign(raw) * (TURN + 0.18 * (1 - Math.exp(-over * 2)));
		wake();
	});
	const drop = () => {
		grab = null;
		turnedAt = phase;
		yawTo = clamp(yawTo, -TURN, TURN);
		wake();
	};
	on(canvas, 'pointerup', drop);
	on(canvas, 'pointercancel', drop);

	on(voucher, 'pointerdown', (e) => {
		if (state.torn || pull || phase < 3.6) return;
		pull = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, dy: 0 };
		voucher.setPointerCapture(e.pointerId);
	});
	on(voucher, 'pointermove', (e) => {
		if (pull?.id !== e.pointerId) return;
		pull.dx = e.clientX - pull.x;
		pull.dy = Math.max(0, e.clientY - pull.y);
		wake();
	});
	const release = (e: PointerEvent) => {
		if (pull?.id !== e.pointerId) return;
		const far = Math.hypot(pull.dx, pull.dy);
		const speed = far / Math.max(1, performance.now() - pull.t);
		const cancelled = e.type === 'pointercancel';
		pull = null;
		if (!cancelled && (far > 72 || (speed > 0.5 && far > 24))) tear('hand');
		wake();
	};
	on(voucher, 'pointerup', release);
	on(voucher, 'pointercancel', release);
	function tear(by: CityState['torn']) {
		state.torn = by;
		parts.onTear(by);
	}

	/* ---------- Drawing ---------- */
	const v = new T.Vector3();
	const look = new T.Vector3();
	const sunFrom = new T.Vector3(-30, 58, 34);
	let ppu = 1;
	/** Model point to pixels inside the stage. */
	const project = (x: number, y: number, z: number): [number, number] => {
		v.set(x, y, z).project(camera);
		return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H];
	};

	const pinNow = new Float32Array(100);
	const pinSpeed = new Float32Array(100);
	const pinMatrix = new T.Matrix4();
	let charge = 0;
	let print = 0;
	let plug = 0;
	let level = state.kwh;
	let time = 0;
	let jolt = 9;
	let phase = 0;
	let shown = -1;
	/** Voucher offset, turn and how far it has left the receipt. */
	const slip = { x: 0, y: 0, r: 0, off: 0 };
	let shadowKey = '';
	let washed = -1;

	const affine = (a: Matrix, b: Matrix, t: number) => a.map((n, i) => mix(n, b[i], t)) as Matrix;

	function drawWorld(p: number, dt: number) {
		const i = clamp(Math.floor(p) - 1, 0, 2);
		const t = smooth(0, 1, p - 1 - i);
		const a = shots[i];
		const b = shots[i + 1];
		// Upright screens let the corners bleed off the sides, so the model stays large.
		const bleed = W < H ? 0.84 : 1;
		const fit = (shot: (typeof shots)[number], box: Box) => Math.min(box.w / (shot.w * bleed), box.h / shot.h);
		ppu = Math.exp(mix(Math.log(fit(a, windows[i])), Math.log(fit(b, windows[i + 1])), t));
		const cx = mix(windows[i].x + windows[i].w / 2, windows[i + 1].x + windows[i + 1].w / 2, t);
		const cy = mix(windows[i].y + windows[i].h / 2, windows[i + 1].y + windows[i + 1].h / 2, t);
		const fx = mix(a.focus[0], b.focus[0], t);
		const fz = mix(a.focus[1], b.focus[1], t);
		// The boards come together under the falling bolt and part again to isolate one place.
		const arrive = smooth(0.12, LAND, p);
		const apart = p < 1 ? (1 - arrive) * 0.32 : mix(a.spread, b.spread, t);

		jolt += dt;
		for (const { group, x, z, grow } of boards) {
			const far = Math.hypot(x, z);
			group.position.set(x * PITCH + (x - fx) * apart * 46, 0, z * PITCH + (z - fz) * apart * 46);
			const wave = jolt - far * 0.07;
			group.position.y = (1 - arrive) * -(16 + far * 9) - (wave > 0 && wave < 1.4 ? 0.62 * Math.exp(-wave * 4.6) * Math.sin(wave * 15) : 0);
			grow.forEach((piece, n) => {
				const from = LAND - 0.1 + far * 0.05 + n * 0.008;
				piece.scale.y = Math.max(0.001, pop(clamp((p - from) / 0.17)));
			});
		}
		look.set(fx * PITCH + mix(a.at[0], b.at[0], t), mix(a.at[1], b.at[1], t), fz * PITCH + mix(a.at[2], b.at[2], t));

		camera.left = -cx / ppu;
		camera.right = (W - cx) / ppu;
		camera.top = cy / ppu;
		camera.bottom = -(H - cy) / ppu;
		const angle = Math.PI / 4 + yaw;
		camera.position.set(look.x + Math.sin(angle) * 320, look.y + 320 * RISE, look.z + Math.cos(angle) * 320);
		camera.lookAt(look);
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();

		const reach = clamp(Math.max(W, H) / ppu / 1.7, 13, 46);
		Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
		sun.shadow.camera.updateProjectionMatrix();
		sun.target.position.copy(look);
		sun.position.copy(look).add(sunFrom);

		bolt.mesh.visible = p >= LAND;
		// The car parks while the station opens, then plugs in.
		const park = still.matches ? 1 : smooth(0.98, 1.72, p);
		station.car.position.set(-3.1, 0.36, 2.35 + (1 - park) ** 1.4 * 7.4);
		station.car.position.y = mix(0.06, 0.36, smooth(0.35, 0.6, park));
		station.car.rotation.y = Math.PI / 2;
		station.car.scale.setScalar(1.06 * Math.max(0.001, smooth(0.92, 1, p)));
		station.setCord(plug);

		const drive = 1 - smooth(0, 0.12, apart) - (1 - smooth(0.9, 1, p));
		for (const { mesh, lane, axis, speed, shift } of traffic) {
			mesh.visible = drive > 0.02;
			const s = ((((time * speed + shift) % 62) + 62) % 62) - 31;
			mesh.position.set(axis === 'x' ? s : lane, 0.02, axis === 'x' ? lane : s);
			mesh.rotation.y = (axis === 'x' ? 0 : -Math.PI / 2) + (speed < 0 ? Math.PI : 0);
			mesh.scale.setScalar(Math.max(0.001, drive * smooth(31, 28, Math.abs(s))));
		}
	}

	function drawPins(dt: number) {
		let moving = false;
		for (let i = 0; i < 100; i++) {
			const goal = i < charge ? 1 : 0;
			if (still.matches) pinNow[i] = goal;
			else if (Math.abs(goal - pinNow[i]) > 0.001 || Math.abs(pinSpeed[i]) > 0.01) {
				// Two small steps keep the spring stable on slow frames.
				for (let k = 0; k < 2; k++) {
					pinSpeed[i] += ((goal - pinNow[i]) * 520 - pinSpeed[i] * 27) * (dt / 2);
					pinNow[i] += pinSpeed[i] * (dt / 2);
				}
				moving = true;
			} else pinNow[i] = goal;
			const [x, z] = station.pinPoint(i);
			const up = Math.max(0, pinNow[i]);
			pinMatrix.makeScale(1, Math.max(0.001, up), 1).setPosition(x, 0.7, z);
			station.pins.setMatrixAt(i, up < 0.02 ? pinMatrix.makeScale(0, 0, 0) : pinMatrix);
		}
		station.pins.instanceMatrix.needsUpdate = true;
		return moving;
	}

	/** The bolt of the opening, in perspective, until it meets the one standing on the totem. */
	function drawBolt(p: number, y: number) {
		bolt.uniforms.uLevel.value = flying.uniforms.uLevel.value = level / 100;
		bolt.uniforms.uClock.value = flying.uniforms.uClock.value = time;
		// Without motion, the flat bolt of the opening stays and this one is never seen in flight.
		if (p >= LAND || still.matches) return;
		const go = smooth(0.02, LAND, p) ** 1.25;
		const u = (20 * Math.tan(T.MathUtils.degToRad(17.5))) / H;
		const from = (home.h * 1.06 * u) / BOLT_HEIGHT;
		const to = bolt.mesh.scale.x * ppu * u;
		const [ex, ey] = project(bolt.mesh.position.x, bolt.mesh.position.y, bolt.mesh.position.z);
		const x = mix(home.x, ex, go);
		// It is thrown up first and then dives into the totem.
		const top = mix(home.y - y, ey, go) - Math.sin(Math.min(1, go * 1.05) * Math.PI) * H * 0.05;
		flying.mesh.position.set((x - W / 2) * u, (H / 2 - top) * u, 0);
		flying.mesh.scale.setScalar(from * (to / from) ** go);
		flying.mesh.rotation.set(mix(0.16, Math.atan(RISE) + bolt.mesh.rotation.x, go), mix(-0.72 + Math.sin(time * 0.7) * 0.07, Math.PI * 2, go), Math.sin(go * Math.PI) * -0.35);
		renderer.clearDepth();
		renderer.render(sky, lens);
	}

	/** Receipt and voucher are one strip of HTML paper, pinned first to the totem and then to the page. */
	function drawPaper(p: number, dt: number) {
		const held = slotA;
		const scaleA = Math.min(held.w / paper.w, held.h / paper.h);
		const A: Matrix = [scaleA, 0, 0, scaleA, held.x + (held.w - paper.w * scaleA) / 2, held.y + (held.h - paper.h * scaleA) / 2];
		const show = print > 0.002;
		receipt.style.visibility = show ? 'visible' : 'hidden';
		if (!show) {
			voucher.style.visibility = 'hidden';
			return;
		}
		const { x, y, z, w } = station.paper;
		const drop = (w * paper.h) / paper.w;
		const [ox, oy] = project(x, y, z);
		const [ux, uy] = project(x + w, y, z);
		const [vx, vy] = project(x, y - drop, z);
		// A flat sheet seen by this camera is exactly an affine transform, so the HTML sits on the model.
		const totem: Matrix = [(ux - ox) / paper.w, (uy - oy) / paper.w, (vx - ox) / paper.h, (vy - oy) / paper.h, ox, oy];
		const peel = still.matches ? (p > 2.5 ? 1 : 0) : smooth(2.06, 2.92, p);
		let m = affine(totem, A, peel);
		m[5] -= Math.sin(peel * Math.PI) * H * 0.03;

		const scaleB = Math.min(slotB.w / ticket.w, slotB.h / ticket.h);
		const B: Box = { w: ticket.w * scaleB, h: ticket.h * scaleB, x: slotB.x + (slotB.w - ticket.w * scaleB) / 2, y: slotB.y + (slotB.h - ticket.h * scaleB) / 2 };
		const feed = smooth(3.02, 3.94, p);

		// Voucher: a hinge while it is pulled, a loose slip after it gives way.
		const auto = state.torn || still.matches ? 0 : smooth(0.12, 0.5, holdOf(3)) * 0.7;
		const goal = state.torn ? { x: 0, y: 26, r: -2.4, off: 1 } : { x: 0, y: 0, r: auto * 5, off: 0 };
		if (pull) {
			const far = Math.hypot(pull.dx, pull.dy);
			const give = far < 60 ? 0.3 : mix(0.3, 1, smooth(60, 120, far));
			Object.assign(goal, { x: pull.dx * give * 0.6, y: pull.dy * give, r: clamp(pull.dx * 0.05 + pull.dy * 0.05, -8, 9) });
		}
		const k = still.matches ? 1 : 1 - Math.exp(-dt * (pull ? 40 : 11));
		let moving = false;
		for (const key of ['x', 'y', 'r', 'off'] as const) {
			slip[key] += (goal[key] - slip[key]) * k;
			if (Math.abs(goal[key] - slip[key]) > 0.01) moving = true;
		}

		if (feed > 0) {
			const s = B.w / paper.w;
			const bottom = mix(A[5] + paper.h * A[3], B.y + 1, feed) - slip.off * (B.y + 60);
			const scale = mix(A[0], s, feed);
			m = [scale, 0, 0, scale, mix(A[4], B.x, feed), bottom - paper.h * scale];
			// Under the words, only the end of the receipt stays in view.
			const fade = smooth(0.45, 1, feed);
			const seen = wordsEnd ? mix(paper.h, clamp((B.y - wordsEnd - 8) / scale, 28, paper.h), fade) : paper.h;
			receipt.style.clipPath = seen < paper.h ? `inset(${(paper.h - seen).toFixed(1)}px ${(-40 * (1 - fade)).toFixed(1)}px 0)` : 'none';
			receipt.style.setProperty('--cut', (paper.h - seen).toFixed(1) + 'px');
			const vs = (paper.w * scale) / ticket.w;
			const vy0 = mix(A[5] + paper.h * A[3], B.y, feed);
			voucher.style.visibility = 'visible';
			voucher.style.clipPath = feed < 0.4 ? `inset(0 -40px ${((1 - feed / 0.4) * 100).toFixed(1)}% -40px)` : 'none';
			voucher.style.transform = `translate(${(m[4] + slip.x).toFixed(2)}px,${(vy0 + slip.y).toFixed(2)}px) rotate(${slip.r.toFixed(3)}deg) scale(${vs.toFixed(4)})`;
		} else {
			voucher.style.visibility = 'hidden';
			receipt.style.setProperty('--cut', '0px');
			receipt.style.clipPath = print < 0.999 ? 'inset(0 -2px 0 -2px)' : 'none';
		}
		receipt.style.setProperty('--feed', ((print - 1) * 100).toFixed(2) + '%');
		receipt.style.setProperty('--lift', peel.toFixed(3));
		receipt.style.transform = css(m);
		return moving;
	}

	let scroll = 0;
	const holdOf = (i: number) => clamp((scroll - tops[i].top) / tops[i].hold);

	function frame(now: number) {
		queued = 0;
		if (!visible) return;
		const gap = now - last;
		last = now;
		const dt = clamp(gap / 1000, 0.001, 0.05);
		if (stale) measure();
		scroll = -root.getBoundingClientRect().top;
		const target = tops.reduce((n, { top }) => n + clamp((scroll - top + H) / H), 0);
		const calm = still.matches;
		if (calm) {
			const next = Math.round(target);
			if (next !== shown) {
				shown = next;
				stage.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 260, easing: 'ease' });
			}
			phase = next;
		} else phase += (target - phase) * (shown < 0 ? 1 : 1 - Math.exp(-dt * 11));
		if (Math.abs(target - phase) < 0.0004) phase = target;
		if (!calm) shown = 0;

		if (!calm && before < LAND && phase >= LAND && target >= phase - 0.02 && gap < 400) jolt = 0;
		before = phase;
		const frozen = phase > 2.98 && phase === target && phase === drawn && calmPaper && !pull;
		if (!calm && !frozen) time += dt;
		yaw += (yawTo - yaw) * (calm ? 1 : 1 - Math.exp(-dt * 12));
		// The angle belongs to the scene where it was chosen.
		if (!grab && Math.abs(target - turnedAt) > 0.25) yawTo = 0;

		// Charging runs on its own clock once the station is in place, so nobody waits on the scroll.
		const open = phase > 1.72;
		const toward = (value: number, to: number, up: number, down: number) => (calm ? to : value + clamp(to - value, -dt * down, dt * up));
		plug = toward(plug, open ? 1 : 0, 2.6, 3);
		const wanted = plug > 0.98 || state.touched ? (open ? state.kwh : 0) : 0;
		const pace = state.touched ? 220 : Math.max(16, state.kwh * (phase > 2.05 ? 2.4 : 0.8));
		charge = toward(charge, wanted, pace, 220);
		print = toward(print, open && charge >= state.kwh - 0.5 ? 1 : phase > 1.9 ? print : 0, phase > 2.05 ? 4 : 0.85, 3);
		level += (state.kwh - level) * (calm ? 1 : 1 - Math.exp(-dt * 8));

		if (!state.torn && !calm && phase > 3.9 && holdOf(3) > 0.56) tear('scroll');
		else if (state.torn === 'scroll' && holdOf(3) < 0.4) tear(false);

		parts.opening.style.opacity = calm ? '' : (1 - smooth(0.12, 0.5, phase)).toFixed(3);
		acts.forEach((act, i) => {
			const away = Math.max(0, (tops[i].top - scroll) / H, (scroll - tops[i].top - tops[i].hold) / H);
			act.style.setProperty('--seen', calm ? '1' : (1 - (W < H ? smooth(0.06, 0.4, away) : smooth(0.3, 0.72, away))).toFixed(3));
		});
		stage.style.setProperty('--day', smooth(0.1, 0.62, phase).toFixed(3));
		const i = clamp(Math.floor(phase) - 1, 0, 2);
		const wash = phase < 1 ? 0 : mix(shots[i].wash, shots[i + 1].wash, smooth(0.1, 0.9, phase - 1 - i));
		if (Math.abs(wash - washed) > 0.004) {
			washed = wash;
			parts.wash.style.opacity = wash.toFixed(3);
			canvas.style.filter = wash > 0.02 ? `blur(${(wash * 7).toFixed(1)}px)` : '';
		}

		const pinsMove = drawPins(dt);
		if (!frozen) {
			renderer.clear();
			drawWorld(Math.max(phase, 0.0001), calm ? 0 : dt);
			const key = [phase.toFixed(4), W, H, pinsMove && time, plug, jolt < 2 && time, station.car.position.z, yaw.toFixed(3)].join();
			if (key !== shadowKey) renderer.shadowMap.needsUpdate = true;
			shadowKey = key;
			if (phase > 0.08) renderer.render(world, camera);
			drawBolt(phase, scroll);
			drawn = phase;
		}
		const [tx, ty] = project(-3.1, 8.2, -2.9);
		parts.tag.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`;
		parts.tag.style.opacity = (smooth(0.94, 1, phase) * (1 - smooth(1.2, 1.6, phase))).toFixed(2);
		calmPaper = !drawPaper(phase, dt) && phase === target;

		// If the device cannot keep up, trade sharpness for motion once.
		slow = gap > 26 && gap < 200 ? slow + 1 : Math.max(0, slow - 1);
		if (slow > 40 && quality > 1) {
			quality = 1;
			slow = 0;
			W = 0;
			stale = true;
		}
		const resting = calm ? phase === target : frozen;
		if (!resting || pinsMove || print % 1 || plug % 1) wake();
	}
	let before = 0;
	let calmPaper = false;
	let slow = 0;
	let queued = 0;
	let visible = true;
	let last = performance.now();
	function wake() {
		if (!queued && visible) queued = requestAnimationFrame(frame);
	}
	const sight = new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		last = performance.now();
		wake();
	});
	sight.observe(stage);
	addEventListener('scroll', wake, { passive: true, signal: abort.signal });
	still.addEventListener('change', wake, { signal: abort.signal });

	// Compile and upload everything before the first visible frame, so the landing never hitches.
	measure();
	for (const p of [1, 2]) {
		drawWorld(p, 0);
		bolt.mesh.visible = true;
		station.setCord(1);
		drawPins(0.02);
		await renderer.compileAsync(world, camera);
		renderer.shadowMap.needsUpdate = true;
		renderer.render(world, camera);
	}
	await renderer.compileAsync(sky, lens);
	pinNow.fill(0);
	pinSpeed.fill(0);
	// The papers and the blur also cost a pause the first time they are painted. Pay it now, almost invisible.
	const early = [receipt, voucher, canvas];
	for (const el of early) el.style.opacity = '0.01';
	canvas.style.visibility = 'visible';
	canvas.style.filter = 'blur(2px)';
	for (const p of [2, 2.5, 3.6]) {
		print = p === 2 ? 0.4 : 1;
		drawPaper(p, 0);
		await new Promise((next) => setTimeout(next, 60));
	}
	print = 0;
	for (const el of early) Object.assign(el.style, { visibility: '', opacity: '' });
	canvas.style.filter = '';
	renderer.clear();
	last = performance.now();
	wake();

	return {
		wake,
		turn() {
			turnedAt = phase;
			yawTo = yawTo > 0.1 ? -TURN * 0.9 : yawTo < -0.1 ? 0 : TURN * 0.9;
			wake();
		},
		stop() {
			cancelAnimationFrame(queued);
			abort.abort();
			watcher.disconnect();
			sight.disconnect();
			for (const scene of [world, sky])
				scene.traverse((o) => {
					if (!(o instanceof T.Mesh)) return;
					o.geometry.dispose();
					for (const m of [o.material].flat()) m.dispose();
				});
			studio.dispose();
			renderer.dispose();
		},
	};
}
