import * as T from 'three';
import { createBolt } from './bolt';
import { Kit, type V3 } from './kit';

/** Distance between the centres of two neighbouring boards. Their seam is the middle of the street. */
export const PITCH = 21;
const BOARD = 20.7;
const BLOCK = 15.2;
const TOP = 0.34;

const card = { white: '#fbfaf2', bone: '#eceedd', sage: '#cbd6b4', moss: '#a5b98c', kraft: '#e8d3b0', deep: '#2c4c3f' };
const wood = { light: '#dfbe8d', mid: '#c89f69', dark: '#a97f4d' };
const ink = '#17302a';
const lime = '#d4ee88';
const road = '#8b9b8c';
const panes = ['#48675b', '#5a7c6c', '#3a584c', '#6a8b79'];

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <X>(list: X[]) => list[Math.floor(rnd() * list.length)];

/** One board of the city. The pieces in `grow` rise from the ground when the bolt lands. */
export type Board = { group: T.Group; x: number; z: number; grow: T.Object3D[] };

const crown = new T.IcosahedronGeometry(1, 2);
{
	// A slightly uneven crown reads as foam foliage instead of a ball.
	const p = crown.attributes.position;
	for (let i = 0; i < p.count; i++) {
		const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
		const k = 1 + 0.05 * Math.sin(x * 7 + y * 5) + 0.04 * Math.sin(z * 8 - y * 4);
		p.setXYZ(i, x * k, y * k, z * k);
	}
	crown.computeVertexNormals();
}

function tree(kit: Kit, x: number, z: number, s = 1) {
	const c = pick(['#7fa45c', '#6d9552', '#92b36b']);
	kit.rod('#8d6f4c', 0.1 * s, 1.5 * s, [x, TOP, z], 0.07 * s, 8);
	kit.add(crown, c, [x, TOP + 2.1 * s, z], { scale: [0.98 * s, 1.12 * s, 0.98 * s], turn: rnd() * 3, foot: 0.72 });
	kit.add(crown, c, [x + 0.42 * s, TOP + 1.62 * s, z + 0.3 * s], { scale: [0.66 * s, 0.62 * s, 0.66 * s], foot: 0.72 });
}
const hedge = (kit: Kit, size: V3, at: V3) => kit.box('#84a663', size, at, 0.2, { foot: 0.7 });

function lamp(kit: Kit, x: number, z: number, turn = 0) {
	kit.rod(ink, 0.07, 3.5, [x, TOP, z], 0.045, 8);
	kit.bit(ink, [0.07, 0.07, 1], [x + Math.sin(turn) * 0.42, TOP + 3.45, z + Math.cos(turn) * 0.42], { turn });
	kit.box('#fff3cf', [0.24, 0.1, 0.5], [x + Math.sin(turn) * 0.75, TOP + 3.36, z + Math.cos(turn) * 0.75], 0.04, { turn });
}
function bench(kit: Kit, x: number, z: number, turn = 0) {
	kit.box(wood.mid, [1.7, 0.1, 0.55], [x, TOP + 0.4, z], 0.04, { turn });
	kit.bit(ink, [1.3, 0.4, 0.12], [x, TOP, z], { turn });
}
/** Turned wooden figures, like the ones on an architect's table. */
function person(kit: Kit, color: string, x: number, z: number, y = TOP) {
	kit.rod(color, 0.24, 0.86, [x, y, z], 0.13, 14, { foot: 0.8 });
	kit.add(new T.SphereGeometry(0.17, 14, 10), wood.light, [x, y + 1.03, z]);
}

type Style = 'grid' | 'ribbon' | 'balcony';
function tower(kit: Kit, w: number, d: number, floors: number, color: string, style: Style) {
	const floor = 1.12;
	const h = floors * floor;
	const base = TOP + 1.25;
	kit.box(card.deep, [w - 0.2, 1.25, d - 0.2], [0, TOP, 0], 0.04, { foot: 0.7 });
	kit.box(color, [w, h, d], [0, base, 0], 0.09, { foot: 0.86 });
	const sill = color === card.white ? card.bone : card.white;
	// Only the two walls that face the visitor get openings.
	for (const [span, face] of [
		[w, 'z'],
		[d, 'x'],
	] as const) {
		const put = (paint: string, along: number, y: number, out: number, size: V3) => {
			const [a, b, c] = size;
			if (face === 'z') kit.bit(paint, [a, b, c], [along, y, d / 2 + out]);
			else kit.bit(paint, [c, b, a], [w / 2 + out, y, -along]);
		};
		const n = Math.max(2, Math.round(span / 1.25));
		const step = (span - 0.5) / n;
		for (let f = 0; f < floors; f++) {
			const y = base + f * floor + 0.3;
			if (style === 'ribbon') {
				put(pick(panes), 0, y, 0, [span - 0.7, 0.56, 0.07]);
				put(sill, 0, y - 0.1, 0.06, [span - 0.5, 0.09, 0.2]);
				continue;
			}
			for (let i = 0; i < n; i++) {
				const along = -span / 2 + 0.25 + step * (i + 0.5);
				const open = style === 'balcony' && (i + f) % 2 === 0;
				put(rnd() > 0.88 ? '#ecca8e' : pick(panes), along, open ? y - 0.16 : y, 0, [step * 0.6, open ? 0.82 : 0.6, 0.07]);
				if (open) {
					put(card.white, along, y - 0.24, 0.24, [step * 0.86, 0.08, 0.5]);
					put(wood.mid, along, y - 0.16, 0.47, [step * 0.86, 0.3, 0.05]);
				} else put(sill, along, y - 0.07, 0.05, [step * 0.72, 0.07, 0.14]);
			}
		}
		for (let i = 0; i < n; i++) if (i % 3 !== 1) put('#86a594', -span / 2 + 0.25 + step * (i + 0.5), TOP + 0.15, -0.08, [step * 0.78, 0.86, 0.06]);
	}
	const roof = base + h;
	kit.box(card.white, [w + 0.26, 0.24, d + 0.26], [0, roof, 0], 0.06);
	kit.bit('#cfd5c0', [w - 0.35, 0.03, d - 0.35], [0, roof + 0.235, 0]);
	const top = roof + 0.25;
	if (rnd() > 0.45) {
		for (let i = 0; i < 3; i++) kit.bit('#35564b', [w * 0.26, 0.06, d * 0.3], [-w * 0.28 + i * w * 0.28, top + 0.16, d * 0.18], { tilt: 0.35 });
		kit.box(card.bone, [w * 0.34, 0.8, d * 0.28], [w * 0.1, top, -d * 0.22], 0.05, { foot: 0.8 });
	} else {
		kit.box('#8fae6d', [w * 0.62, 0.22, d * 0.5], [-w * 0.05, top, d * 0.08], 0.1);
		for (let i = 0; i < 4; i++) kit.add(crown, '#7fa45c', [-w * 0.26 + i * w * 0.15, top + 0.42, d * (i % 2 ? 0.16 : -0.02)], { scale: [0.36, 0.38, 0.36], foot: 0.7 });
		kit.rod(wood.mid, 0.5, 0.95, [w * 0.28, top, -d * 0.26], 0.5, 18);
	}
}

function house(kit: Kit, w: number, d: number, h: number, wall: string, tile: string) {
	kit.box(wall, [w, h, d], [0, TOP, 0], 0.06, { foot: 0.82 });
	const s = new T.Shape([new T.Vector2(-w / 2 - 0.3, 0), new T.Vector2(w / 2 + 0.3, 0), new T.Vector2(0, w * 0.42)]);
	kit.add(new T.ExtrudeGeometry(s, { depth: d + 0.5, bevelEnabled: false }).translate(0, 0, -d / 2 - 0.25), tile, [0, TOP + h, 0], { foot: 0.92 });
	kit.box(card.bone, [0.42, 1.1, 0.42], [-w * 0.26, TOP + h + w * 0.1, -d * 0.2], 0.04);
	kit.box(wood.dark, [0.62, 1.15, 0.08], [-w * 0.2, TOP, d / 2], 0.03);
	kit.bit(panes[0], [0.8, 0.66, 0.06], [w * 0.2, TOP + 0.55, d / 2]);
	for (const z of [-d * 0.22, d * 0.22]) {
		kit.bit(panes[1], [0.06, 0.66, 0.8], [w / 2, TOP + 0.6, z]);
		kit.bit(card.white, [0.16, 0.07, 1], [w / 2 + 0.04, TOP + 0.52, z]);
	}
}

/** An original little car, not based on any brand. */
function carGeometry(paint: string) {
	const extrude = (points: [number, number][], width: number, bevel = 0.1) => {
		const line = new T.SplineCurve(points.map(([x, y]) => new T.Vector2(x, y)));
		const g = new T.ExtrudeGeometry(new T.Shape(line.getPoints(56)), {
			depth: width - bevel * 2,
			bevelSize: bevel * 0.7,
			bevelThickness: bevel,
			bevelSegments: 4,
			steps: 2,
		}).translate(0, 0, -(width - bevel * 2) / 2);
		// Rounds the corners seen from above and leans the glass inwards.
		const p = g.attributes.position;
		for (let i = 0; i < p.count; i++) {
			const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
			const nose = Math.max(0, Math.abs(x) - 1.35) / 0.85;
			p.setZ(i, z * (1 - 0.2 * nose * nose - 0.24 * Math.max(0, y - 0.98)));
		}
		g.computeVertexNormals();
		return g;
	};
	const kit = new Kit();
	const at: V3 = [0, 0, 0];
	kit.add(
		extrude([[-2.06, 0.4], [-2.14, 0.76], [-1.96, 1.03], [-0.95, 1.1], [0.85, 1.04], [1.86, 0.88], [2.14, 0.6], [2.05, 0.36], [0, 0.3], [-2.06, 0.4]], 1.84, 0.16),
		paint,
		at,
		{ foot: 0.7 },
	);
	kit.add(extrude([[-1.74, 1], [-1.02, 1.5], [-0.1, 1.62], [0.6, 1.42], [1.34, 0.99], [0, 0.92], [-1.74, 1]], 1.56, 0.1), '#152722', at);
	kit.add(extrude([[-1.04, 1.52], [-0.5, 1.65], [0.06, 1.66], [0.5, 1.5], [0, 1.54], [-1.04, 1.52]], 1.42, 0.06), paint, at);
	const tyre = new T.CylinderGeometry(0.4, 0.4, 0.24, 26).rotateX(Math.PI / 2);
	const rim = new T.CylinderGeometry(0.25, 0.25, 0.27, 6).rotateX(Math.PI / 2);
	for (const x of [-1.3, 1.34])
		for (const z of [-0.83, 0.83]) {
			kit.add(new T.CylinderGeometry(0.49, 0.49, 0.2, 26).rotateX(Math.PI / 2), '#0f1d19', [x, 0.44, z * 0.93]);
			kit.add(tyre, '#1b2622', [x, 0.4, z]);
			kit.add(rim, '#dfe4d6', [x, 0.4, z]);
		}
	for (const z of [-0.52, 0.52]) {
		kit.box('#fff6da', [0.1, 0.1, 0.42], [2.07, 0.66, z], 0.04, { turn: z > 0 ? 0.18 : -0.18 });
		kit.box('#d9533b', [0.08, 0.1, 0.5], [-2.1, 0.8, z], 0.03);
	}
	return kit;
}

const SIDES: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function createCity(gloss: T.Material, matte: T.Material) {
	const root = new T.Group();
	const boards: Board[] = [];
	const shade = new T.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, color: '#22402f' });
	const shadePlane = new T.PlaneGeometry(BOARD + 9, BOARD + 9).rotateX(-Math.PI / 2);

	const makeCar = (paint: string) => carGeometry(paint).mesh(gloss);

	/** Builds one board: plywood edge, street, pavement and whatever `fill` puts on it. */
	function board(x: number, z: number, fill: (ground: Kit, piece: (at: [number, number], build: (kit: Kit) => void, material?: T.Material) => T.Mesh) => void): Board {
		const group = new T.Group();
		const grow: T.Object3D[] = [];
		const ground = new Kit();
		for (const [i, c] of [wood.mid, wood.light, wood.dark, wood.light].entries()) ground.box(c, [BOARD, 0.26, BOARD], [0, -1.12 + i * 0.25, 0], 0.03);
		ground.box(road, [BOARD - 0.04, 0.12, BOARD - 0.04], [0, -0.12, 0], 0.03);
		ground.plate(card.white, [BLOCK, TOP, BLOCK], [0, 0, 0], 1.7);
		ground.plate('#dfe3cf', [BLOCK - 1.5, 0.03, BLOCK - 1.5], [0, TOP, 0], 1.1);
		for (const [a, b] of SIDES)
			for (let i = 0; i < 5; i++) {
				const along = 4.4 + i * 0.52;
				const far = 9;
				ground.bit('#f4f6ea', a ? [2.1, 0.015, 0.28] : [0.28, 0.015, 2.1], a ? [a * far, 0, along] : [along, 0, b * far]);
			}
		const piece = ([px, pz]: [number, number], build: (kit: Kit) => void, material = matte) => {
			const kit = new Kit();
			build(kit);
			const m = kit.mesh(material);
			m.position.set(px, 0, pz);
			group.add(m);
			grow.push(m);
			return m;
		};
		fill(ground, piece);
		const base = ground.mesh(matte);
		base.castShadow = true;
		const under = new T.Mesh(shadePlane, shade);
		under.position.set(1.2, -1.6, 1.2);
		under.renderOrder = -1;
		group.add(base, under);
		root.add(group);
		const made = { group, x, z, grow };
		boards.push(made);
		return made;
	}

	const steps: (() => void)[] = [];
	const bolt = createBolt();
	const station = createStation(gloss, bolt.mesh);

	steps.push(() => {
		const { group } = board(0, 0, (ground, piece) => {
			ground.plate('#c5d3a8', [5.6, 0.05, 2.7], [4, TOP + 0.02, -5.4], 0.7);
			for (const x of [-7.05, -4.55, -1.75]) ground.bit(card.white, [0.1, 0.012, 5.4], [x, TOP + 0.03, 2.3]);
			ground.bit(card.white, [5.3, 0.012, 0.1], [-4.4, TOP + 0.03, -0.35]);
			for (let i = -3; i <= 3; i++) {
				ground.bit('#d2d8c0', [0.035, 0.008, 13.4], [i * 1.92, TOP + 0.03, 0]);
				ground.bit('#d2d8c0', [13.4, 0.008, 0.035], [0, TOP + 0.03, i * 1.92]);
			}
			station.furnish(ground);
			lamp(ground, 6.7, -3.2, Math.PI);
			lamp(ground, -0.9, 6.7, Math.PI);
			bench(ground, 3.4, 6.2);
			hedge(ground, [5.4, 0.6, 0.6], [4, TOP, -6.9]);
			piece([0, 0], (kit) => {
				tree(kit, 2.1, -5.4, 0.92);
				tree(kit, 4.3, -5.9, 1.16);
				tree(kit, 6.2, -5.1, 0.84);
				person(kit, '#f0b48f', -0.75, 4.9);
				person(kit, card.moss, 3.1, 5.6);
			});
			piece([0, 0], (kit) => {
				// Solar shelter over the second bay.
				for (const [x, z] of [[-7, -0.4], [-7, 4.7], [-4.75, -0.4], [-4.75, 4.7]]) kit.rod(wood.mid, 0.09, 3, [x, TOP, z], 0.09, 8);
				kit.box(card.white, [2.9, 0.16, 5.9], [-5.88, TOP + 3, 2.15], 0.06);
				for (let i = 0; i < 4; i++) for (const x of [-6.55, -5.2]) kit.bit('#2f5247', [1.22, 0.04, 1.28], [x, TOP + 3.16, 0.1 + i * 1.38]);
			});
		});
		group.add(station.group);
		station.parked = makeCar('#f6f4ea');
		station.parked.position.set(-5.8, TOP + 0.02, 2.3);
		station.parked.rotation.y = Math.PI / 2;
		group.add(station.parked);
	});

	steps.push(() =>
		// Café, the next stop of the story.
		board(-1, 0, (ground, piece) => {
			ground.plate(wood.light, [6.4, 0.06, 9.4], [3.6, TOP + 0.02, 1.8], 0.4);
			for (const [x, z] of [[2.2, 4.4], [5, 2.6], [5, 5.4]]) {
				ground.rod(card.white, 0.62, 0.08, [x, TOP + 0.72, z], 0.62, 22);
				ground.rod(ink, 0.06, 0.72, [x, TOP + 0.05, z], 0.06, 8);
				for (const s of [-0.95, 0.95]) ground.rod(card.deep, 0.24, 0.46, [x + s, TOP + 0.05, z], 0.28, 14);
			}
			lamp(ground, 6.8, -1.6, Math.PI * 1.5);
			hedge(ground, [0.6, 0.6, 6], [6.95, TOP, 2.2]);
			piece([-2.6, -1.6], (kit) => {
				kit.box(card.white, [8.2, 3.3, 7.4], [0, TOP, 0], 0.09, { foot: 0.84 });
				kit.bit('#5c7d6c', [6.6, 2, 0.06], [0.2, TOP + 0.45, 3.7]);
				kit.bit('#5c7d6c', [0.06, 2, 4.6], [4.1, TOP + 0.45, 0.4]);
				for (let i = 0; i < 6; i++) kit.bit(wood.mid, [0.12, 2.1, 0.12], [-3.1 + i * 1.32, TOP + 0.4, 3.74]);
				for (let i = 0; i < 5; i++) kit.bit(wood.mid, [0.12, 2.1, 0.12], [4.14, TOP + 0.4, -1.9 + i * 1.15]);
				for (let i = 0; i < 10; i++) kit.bit(i % 2 ? card.white : '#e07a55', [0.76, 0.07, 1.5], [-3.42 + i * 0.76, TOP + 2.5, 4.3], { tilt: 0.42 });
				kit.box(card.bone, [8.5, 0.3, 7.7], [0, TOP + 3.3, 0], 0.08);
				kit.bit('#cfd5c0', [7.7, 0.03, 6.9], [0, TOP + 3.59, 0]);
				// A giant cup says what the place is before any word does.
				kit.rod(card.white, 0.95, 1.7, [1.9, TOP + 3.7, 0.9], 1.3, 30, { foot: 0.86 });
				kit.rod('#6b4630', 1.16, 0.04, [1.9, TOP + 5.3, 0.9], 1.16, 30);
				kit.add(new T.TorusGeometry(0.5, 0.13, 10, 24), card.white, [3.2, TOP + 4.6, 0.9]);
				kit.rod(card.white, 1.9, 0.14, [1.9, TOP + 3.58, 0.9], 2, 34);
				kit.box(card.deep, [1.8, 0.7, 1.4], [-2.3, TOP + 3.6, -1.6], 0.06);
			});
			piece([0, 0], (kit) => {
				tree(kit, -6, 5.9, 1.05);
				tree(kit, -2.4, 6.2, 0.86);
				tree(kit, 3.6, -5.6, 1.1);
				tree(kit, 6, -5.2, 0.9);
				person(kit, lime, 1.15, 5.2, TOP + 0.05);
				person(kit, card.sage, 5.9, 3.5, TOP + 0.05);
			});
		}),
	);

	const block = (x: number, z: number, list: [at: [number, number], w: number, d: number, floors: number, color: string, style: Style][], trees: [number, number][]) =>
		steps.push(() =>
			board(x, z, (ground, piece) => {
				for (const [at, ...shape] of list) piece(at, (kit) => tower(kit, ...shape));
				piece([0, 0], (kit) => trees.forEach(([a, b], i) => tree(kit, a, b, 0.86 + (i % 3) * 0.14)));
				lamp(ground, 6.8, 6.2, Math.PI);
			}),
		);
	block(-1, -1, [[[-3.6, -3.4], 6.4, 6.6, 13, card.white, 'grid'], [[3.9, -3.9], 5.6, 5.4, 9, card.sage, 'balcony'], [[-3.4, 4], 6.4, 5, 6, card.kraft, 'ribbon']], [[2, 4.6], [5.6, 3.2], [4.4, 6.2]]);
	block(0, -1, [[[-3.9, -3.2], 6, 6.4, 8, card.bone, 'ribbon'], [[3.8, -3.6], 6, 5.6, 11, card.moss, 'grid'], [[-3.9, 4.4], 5.6, 4.6, 4, card.white, 'balcony']], [[1.6, 4.4], [4, 5.4], [6.2, 3.6]]);
	block(-1, 1, [[[-3.8, -3.6], 6, 6, 5, card.sage, 'balcony'], [[-3.8, 4], 6, 5.4, 3, card.white, 'grid']], [[2.4, -4.8], [5.4, -5.6], [3.4, 0], [5.8, 2.6], [2.6, 5.4]]);

	steps.push(() => {
		// Garage building: open decks, cars inside.
		const garage = board(1, -1, (ground, piece) => {
			piece([-1.6, -1.6], (kit) => {
				for (let f = 0; f < 4; f++) {
					const y = TOP + f * 1.95;
					kit.box(f ? card.white : card.bone, [10.4, 0.3, 10.4], [0, y, 0], 0.08);
					if (f === 3) break;
					for (const a of [-4.8, -1.6, 1.6, 4.8]) {
						kit.bit(card.bone, [0.36, 1.66, 0.36], [a, y + 0.3, 4.8]);
						kit.bit(card.bone, [0.36, 1.66, 0.36], [4.8, y + 0.3, a]);
					}
					kit.bit('#3a584c', [9.4, 1.66, 9.4], [-0.4, y + 0.3, -0.4]);
					for (let i = 0; i < 26; i++) {
						if (i % 7 > 3) continue;
						kit.bit(wood.mid, [0.1, 1.05, 0.05], [-4.6 + i * 0.36, y + 0.3, 5.12]);
						kit.bit(wood.mid, [0.05, 1.05, 0.1], [5.12, y + 0.3, -4.6 + i * 0.36]);
					}
				}
				kit.box(card.deep, [2.6, 1.7, 2.6], [-3.4, TOP + 6.1, -3.4], 0.08);
			});
			lamp(ground, 6.7, 6.7, Math.PI);
			piece([0, 0], (kit) => {
				tree(kit, 6.1, -5.4, 1);
				tree(kit, 6.2, 0.6, 0.86);
				tree(kit, -5.4, 6.2, 0.96);
				tree(kit, 1.8, 6.3, 0.84);
			});
		});
		for (const [i, paint] of ['#e07a55', '#cfdad2', '#3f6d86'].entries()) {
			const car = makeCar(paint);
			car.scale.setScalar(0.86);
			car.position.set(-1.6 + i * 2.5, TOP + 6.15, 0.6);
			car.rotation.y = Math.PI / 2;
			const holder = new T.Group().add(car);
			garage.group.add(holder);
			garage.grow.push(holder);
		}
	});

	const homes = (x: number, z: number, list: [at: [number, number], turn: number, w: number, d: number, h: number, wall: string, tile: string][], trees: [number, number][]) =>
		steps.push(() =>
			board(x, z, (ground, piece) => {
				ground.plate('#c5d3a8', [13, 0.05, 13], [0, TOP + 0.02, 0], 0.9);
				for (const [at, turn, ...shape] of list) piece(at, (kit) => house(kit, ...shape)).rotation.y = turn;
				piece([0, 0], (kit) => trees.forEach(([a, b], i) => tree(kit, a, b, 0.78 + (i % 3) * 0.13)));
				lamp(ground, -6.8, 6.8, 0);
			}),
		);
	homes(1, 0, [[[-3.9, -3.9], 0, 4.4, 4.8, 2.3, card.white, '#d98a63'], [[3.2, -4], 0, 4.6, 4.4, 2, card.bone, card.deep], [[-3.6, 3.4], 0, 4.2, 4.6, 2.1, card.kraft, '#87a276'], [[3.4, 3.2], 0, 4.4, 4.6, 2.2, card.white, '#d98a63']], [[-0.3, -5.6], [0, 0.2], [6.3, -0.4], [-0.3, 6], [6, 6.1]]);
	homes(0, 1, [[[-4, -3.8], 0, 4.4, 4.6, 2.1, card.white, card.deep], [[2.6, -4], 0, 4.4, 4.4, 2, card.sage, '#d98a63'], [[-3.8, 3.6], 0, 4.4, 4.6, 1.9, card.bone, '#d98a63']], [[-0.6, -5.4], [6, -5], [0.4, 1.4], [3.4, 2.4], [6, 1], [4, 5.4], [-6.2, 0]]);

	steps.push(() =>
		// Square with steps, where the ranking podium will stand.
		board(1, 1, (ground, piece) => {
			ground.plate('#c5d3a8', [13.4, 0.05, 13.4], [0, TOP + 0.02, 0], 1);
			ground.rod(card.white, 4.4, 0.12, [0, TOP + 0.02, 0], 4.4, 48);
			ground.rod(card.bone, 3.2, 0.32, [0, TOP + 0.02, 0], 3.2, 48);
			ground.rod(card.white, 2.1, 0.52, [0, TOP + 0.02, 0], 2.1, 40);
			ground.bit(card.white, [2, 0.04, 13.2], [0, TOP + 0.04, 0]);
			ground.bit(card.white, [13.2, 0.04, 2], [0, TOP + 0.04, 0]);
			for (const [a, b, t] of [[-5, 0, Math.PI / 2], [5, 0, Math.PI / 2], [0, 5, 0]]) bench(ground, a + (t ? 0 : 1.9), b + (t ? 1.9 : 0), t);
			piece([0, 0], (kit) => {
				([[-5.2, -5.2], [-2.9, -5.6], [5.2, -5.2], [5.6, -2.8], [-5.4, 5.2], [-3, 5.7], [5.2, 5.2]] as const).forEach(([a, b], i) => tree(kit, a, b, 0.84 + (i % 3) * 0.16));
				person(kit, '#e07a55', -1, 1.1, TOP + 0.5);
				person(kit, card.deep, 2.6, 2, TOP + 0.3);
				person(kit, lime, 4.2, 0.4, TOP + 0.06);
			});
		}),
	);

	/** Traffic runs over the seams, so it only shows while the boards are together. */
	const traffic = [
		{ paint: '#cfdad2', lane: 9, axis: 'x', speed: 5.4, shift: 0 },
		{ paint: '#3f6d86', lane: 12, axis: 'z', speed: -4.6, shift: 30 },
		{ paint: '#e07a55', lane: -12, axis: 'x', speed: 6, shift: 44 },
	].map((c) => ({ ...c, mesh: makeCar(c.paint) }));
	for (const { mesh } of traffic) {
		mesh.castShadow = false;
		root.add(mesh);
	}

	return { root, boards, steps, station, bolt, traffic };
}

/** Charging bay: totem with a paper slot, car, cable and the tray where one pin is one kWh. */
function createStation(gloss: T.Material, bolt: T.Mesh) {
	const group = new T.Group();
	const totem = new T.Vector3(-3.1, TOP, -2.9);
	const size: V3 = [2.5, 3.5, 1.6];
	const face = totem.z + size[2] / 2;

	const body = new Kit();
	body.box(ink, size, [totem.x, TOP, totem.z], 0.16, { foot: 0.8 });
	body.box('#24443a', [2.9, 0.22, 2], [totem.x, TOP, totem.z], 0.08);
	body.bit('#050b0a', [1.94, 0.09, 0.02], [totem.x, TOP + 3.06, face]);
	body.box('#3c6454', [2.1, 0.1, 0.1], [totem.x, TOP + 3.15, face], 0.04);
	body.box(lime, [0.06, 1.7, 0.7], [totem.x + size[0] / 2, TOP + 1.2, totem.z], 0.02);
	const plinth = body.mesh(gloss);

	bolt.scale.setScalar(1.75);
	// Leans back towards the visitor, so the mark reads from above.
	bolt.rotation.set(-0.5, Math.PI / 4, 0, 'YXZ');
	bolt.position.set(totem.x + 0.1, TOP + size[1] + 1.34, totem.z + 0.1);

	const car = carGeometry('#1f4d3d').mesh(gloss);
	car.scale.setScalar(1.06);

	const cord = new T.Mesh(
		new T.TubeGeometry(
			new T.CatmullRomCurve3([[-1.8, 2, -2.6], [-1.15, 1.3, -2.2], [-0.95, 0.5, -1.1], [-1.1, 0.42, 0], [-1.5, 0.75, 0.75], [-2.15, 1.1, 0.95]].map((p) => new T.Vector3(...(p as V3)))),
			60,
			0.075,
			8,
		),
		new T.MeshStandardMaterial({ color: lime, roughness: 0.4 }),
	);
	cord.castShadow = true;
	const cordEnd = cord.geometry.index!.count;

	const tray = { x: 3.35, z: 1.5, gap: 0.62 };
	const pinPoint = (i: number): [number, number] => [tray.x + ((i % 10) - 4.5) * tray.gap, tray.z + (4.5 - Math.floor(i / 10)) * tray.gap];
	const peg = new T.LatheGeometry([[0, 0], [0.215, 0], [0.215, 0.98], [0.19, 1.06], [0.13, 1.1], [0, 1.11]].map(([x, y]) => new T.Vector2(x, y)), 16);
	const pins = new T.InstancedMesh(peg, new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.28, clearcoat: 0.5, clearcoatRoughness: 0.3 }), 100);
	pins.castShadow = pins.receiveShadow = true;
	pins.frustumCulled = false;
	const paint = new T.Color(lime);
	for (let i = 0; i < 100; i++) pins.setColorAt(i, paint);

	group.add(plinth, bolt, car, cord, pins);
	return {
		group,
		bolt,
		car,
		pins,
		pinPoint,
		parked: null as T.Mesh | null,
		/** Top left corner of the printed paper and its width, on the face of the totem. */
		paper: { x: totem.x - 0.85, y: TOP + 3.05, z: face + 0.03, w: 1.7 },
		setCord(t: number) {
			cord.visible = t > 0.01;
			cord.geometry.setDrawRange(0, Math.floor((cordEnd * t) / 48) * 48);
		},
		furnish(ground: Kit) {
			ground.plate(card.deep, [6.9, 0.34, 6.9], [tray.x, TOP + 0.02, tray.z], 0.35);
			const hole = new T.CircleGeometry(0.2, 14).rotateX(-Math.PI / 2);
			for (let i = 0; i < 100; i++) {
				const [x, z] = pinPoint(i);
				ground.add(hole, '#1a372f', [x, TOP + 0.375, z]);
			}
		},
	};
}

function softShadow() {
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d')!;
	// Drawn off canvas: only its shadow lands inside. Safari has no canvas filter.
	g.shadowColor = '#ffffff5e';
	g.shadowBlur = 22;
	g.shadowOffsetX = 200;
	g.fillRect(-176, 24, 80, 80);
	return new T.CanvasTexture(c);
}
