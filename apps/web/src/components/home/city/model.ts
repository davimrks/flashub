import * as T from 'three';
import { createBolt, tints } from './bolt';
import { Kit, panes, type V3 } from './kit';
import { glowTexture, wireNight } from './light';
import { coins, networkStamps } from './story';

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
const coral = '#e07a55';
const blue = '#3f6d86';

/** The other charging points of the city: which board they are on and where they stand in it. */
export const spots: { name: string; board: [number, number]; at: [number, number]; car: string }[] = [
	{ name: 'Hospital', board: [0, -1], at: [2, 4], car: '#3f6d86' },
	{ name: 'Shopping', board: [-1, -1], at: [3, 4], car: card.white },
	{ name: 'Praia', board: [2, 0], at: [-5.3, 1.6], car: '#3f6d86' },
	{ name: 'Mercado', board: [-1, 1], at: [3.2, 1.2], car: coral },
	{ name: 'Parque', board: [1, 1], at: [3.6, 2.6], car: '#cfdad2' },
];

let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = <X>(list: X[]) => list[Math.floor(rnd() * list.length)];

/** One board of the city. The pieces in `grow` rise from the ground when the bolt lands. */
export type Board = { group: T.Group; x: number; z: number; grow: T.Object3D[] };

const berry = new T.IcosahedronGeometry(0.17, 1);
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

/** Bands of glass on the two walls that face the visitor. */
function ribbons(kit: Kit, [w, d]: [number, number], [x, y, z]: V3, floors: number, step: number, tall = 0.6) {
	for (let f = 0; f < floors; f++) {
		const at = y + f * step;
		kit.bit(panes[f % panes.length], [w - 0.8, tall, 0.07], [x, at, z + d / 2]);
		kit.bit(panes[(f + 1) % panes.length], [0.07, tall, d - 0.8], [x + w / 2, at, z]);
		kit.bit(card.white, [w - 0.6, 0.09, 0.2], [x, at - 0.1, z + d / 2 + 0.06]);
		kit.bit(card.white, [0.2, 0.09, d - 0.6], [x + w / 2 + 0.06, at - 0.1, z]);
	}
}

/** Light building, green panels with the cross, a landing pad and the ambulance at its own door. */
function hospital(kit: Kit) {
	kit.box(card.white, [8.6, 7.8, 6.2], [-2.7, TOP, -3.6], 0.1, { foot: 0.86 });
	ribbons(kit, [8.6, 6.2], [-2.7, TOP + 3.2, -3.6], 4, 1.14);
	kit.box(card.bone, [8.9, 0.24, 6.5], [-2.7, TOP + 7.8, -3.6], 0.06);
	kit.rod(card.deep, 2.3, 0.12, [-3.6, TOP + 8.04, -3.6], 2.3, 40);
	kit.rod('#5f8f5a', 1.9, 0.14, [-3.6, TOP + 8.04, -3.6], 1.9, 40);
	for (const x of [-0.55, 0.55]) kit.bit(card.white, [0.34, 0.03, 1.7], [-3.6 + x, TOP + 8.18, -3.6]);
	kit.bit(card.white, [1.1, 0.03, 0.34], [-3.6, TOP + 8.18, -3.6]);
	// Tower with the cross on both sides.
	kit.box(card.white, [3.2, 10.6, 3.2], [1.4, TOP, -1.9], 0.1, { foot: 0.86 });
	kit.box(card.bone, [3.4, 0.22, 3.4], [1.4, TOP + 10.6, -1.9], 0.06);
	kit.box('#4f8a4a', [2.6, 2.6, 0.12], [1.4, TOP + 7.3, -0.3], 0.05);
	kit.box('#4f8a4a', [0.12, 2.6, 2.6], [3, TOP + 7.3, -1.9], 0.05);
	kit.bit(card.white, [0.6, 1.9, 0.1], [1.4, TOP + 7.65, -0.22]);
	kit.bit(card.white, [1.9, 0.6, 0.1], [1.4, TOP + 8.3, -0.22]);
	kit.bit(card.white, [0.1, 1.9, 0.6], [3.08, TOP + 7.65, -1.9]);
	kit.bit(card.white, [0.1, 0.6, 1.9], [3.08, TOP + 8.3, -1.9]);
	for (let i = 0; i < 3; i++) {
		kit.bit(panes[i], [1.9, 0.6, 0.07], [1.4, TOP + 3.2 + i * 1.14, -0.3]);
		kit.bit(panes[i + 1], [0.07, 0.6, 1.9], [3, TOP + 3.2 + i * 1.14, -1.9]);
	}
	// Lower wing and the main door.
	kit.box(card.bone, [3.8, 3.4, 4.6], [5, TOP, -4.6], 0.08, { foot: 0.84 });
	ribbons(kit, [3.8, 4.6], [5, TOP + 0.9, -4.6], 2, 1.2, 0.7);
	kit.box('#8fae6d', [2.8, 0.2, 3.4], [5, TOP + 3.4, -4.6], 0.08);
	kit.bit('#86b39c', [2.2, 1.9, 0.08], [1.4, TOP + 0.1, -0.3]);
	// Ambulance bay.
	kit.bit('#5c7d6c', [4.6, 2, 0.08], [-4.4, TOP + 0.1, -0.5]);
	kit.box(card.white, [5, 0.24, 2.8], [-4.4, TOP + 2.5, 0.8], 0.06);
	kit.bit('#e07a55', [5.02, 0.12, 2.82], [-4.4, TOP + 2.56, 0.8]);
	for (const x of [-6.6, -2.2]) kit.rod(card.deep, 0.1, 2.5, [x, TOP, 1.9], 0.1, 10);
}
function ambulance(kit: Kit, x: number, z: number) {
	kit.box(card.white, [1.7, 1.55, 2.5], [x, TOP + 0.3, z - 0.55], 0.12);
	kit.box(card.white, [1.6, 1, 1.4], [x, TOP + 0.3, z + 1.1], 0.18);
	kit.box('#152722', [1.44, 0.5, 0.9], [x, TOP + 1.05, z + 1], 0.12);
	kit.bit('#4f8a4a', [1.74, 0.26, 2.5], [x, TOP + 0.75, z - 0.55]);
	kit.bit('#e07a55', [0.9, 0.18, 0.3], [x, TOP + 1.85, z + 0.4]);
	kit.bit('#4f8a4a', [0.06, 0.62, 0.2], [x + 0.86, TOP + 1.12, z - 0.7]);
	kit.bit('#4f8a4a', [0.06, 0.2, 0.62], [x + 0.86, TOP + 1.33, z - 0.7]);
	const wheel = new T.CylinderGeometry(0.34, 0.34, 0.24, 18).rotateZ(Math.PI / 2);
	for (const a of [-0.78, 0.78]) for (const b of [-1, 1.1]) kit.add(wheel, '#1b2622', [x + a, TOP + 0.34, z + b]);
}

/** Glass front, shops on the ground floor and a giant bag on the roof. */
function mall(kit: Kit) {
	const [w, d] = [12.8, 7.8];
	const [x, z] = [-0.4, -3];
	const right = x + w / 2;
	const front = z + d / 2;
	kit.box('#6f9a89', [w, 6.6, d], [x, TOP, z], 0.08, { foot: 0.8 });
	for (const y of [1.9, 4.2, 6.4]) kit.box(card.white, [w + 0.3, 0.3, d + 0.3], [x, TOP + y, z], 0.06);
	for (let i = 0; i <= 12; i++) kit.bit(card.white, [0.09, 4.5, 0.12], [x - w / 2 + 0.1 + (i * (w - 0.2)) / 12, TOP + 2, front]);
	for (let i = 0; i <= 7; i++) kit.bit(card.white, [0.12, 4.5, 0.09], [right, TOP + 2, z - d / 2 + 0.1 + (i * (d - 0.2)) / 7]);
	// Lit panes break the grid.
	for (const [i, y] of [[1, 2.4], [4, 4.6], [9, 2.4], [10, 4.6], [6, 2.4]]) kit.bit('#a9cdb6', [0.94, 1.5, 0.06], [x - w / 2 + 0.63 + (i * (w - 0.2)) / 12, TOP + y, front]);
	const paint = ['#d4ee88', coral, card.white, '#d4ee88', coral];
	for (let i = 0; i < 5; i++) {
		const at = x - w / 2 + 1.3 + i * 2.55;
		if (i === 2) continue;
		kit.bit('#f3dfae', [2, 1.3, 0.08], [at, TOP + 0.2, front]);
		for (let k = 0; k < 5; k++) kit.bit(k % 2 ? card.white : paint[i], [0.46, 0.07, 0.95], [at - 0.92 + k * 0.46, TOP + 1.55, front + 0.4], { tilt: 0.4 });
	}
	for (let i = 0; i < 3; i++) {
		kit.bit('#f3dfae', [0.08, 1.3, 1.8], [right, TOP + 0.2, z - 2.5 + i * 2.5]);
		kit.bit(paint[i], [0.9, 0.08, 1.9], [right + 0.4, TOP + 1.62, z - 2.5 + i * 2.5]);
	}
	// Main door, taller than the shops.
	kit.box(card.white, [2.9, 5.4, 0.9], [x, TOP, front + 0.25], 0.08);
	kit.bit('#a9cdb6', [2.2, 4.4, 0.08], [x, TOP + 0.1, front + 0.7]);
	kit.bit(card.white, [0.1, 4.4, 0.1], [x, TOP + 0.1, front + 0.72]);
	// Skylight along the gallery.
	const vault = new T.CylinderGeometry(1.15, 1.15, 8, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
	kit.add(vault, '#a9cdb6', [x - 1.8, TOP + 6.7, z - 1.4]);
	for (let i = 0; i < 6; i++) kit.add(new T.TorusGeometry(1.17, 0.05, 6, 20, Math.PI).rotateY(Math.PI / 2), card.white, [x - 5.4 + i * 1.44, TOP + 6.7, z - 1.4]);
	kit.box(lime, [3, 3.1, 1.6], [x + 3.7, TOP + 6.7, z + 1.2], 0.1, { foot: 0.86 });
	kit.bit('#a9ca44', [3.02, 0.16, 1.62], [x + 3.7, TOP + 9.3, z + 1.2]);
	for (const side of [-0.62, 0.62]) kit.add(new T.TorusGeometry(0.72, 0.1, 10, 24, Math.PI), card.deep, [x + 3.7, TOP + 9.75, z + 1.2 + side]);
}

function crate(kit: Kit, x: number, z: number, fruit: string, y = TOP) {
	kit.bit(wood.mid, [0.92, 0.34, 0.68], [x, y, z]);
	kit.bit(wood.dark, [0.94, 0.05, 0.7], [x, y + 0.14, z]);
	for (let i = 0; i < 6; i++) kit.add(berry, fruit, [x - 0.28 + (i % 3) * 0.28, y + 0.42, z - 0.16 + Math.floor(i / 3) * 0.32]);
}
/** Open stall: striped cover, crates on the counter and on the floor. */
function stall(kit: Kit, x: number, z: number, paint: string, fruit: [string, string, string]) {
	kit.box(wood.light, [2.7, 0.85, 1], [x, TOP, z], 0.05, { foot: 0.8 });
	for (const a of [-1.35, 1.35]) for (const [b, h] of [[-0.9, 2.75], [0.95, 2.1]]) kit.rod(wood.dark, 0.06, h, [x + a, TOP, z + b], 0.06, 8);
	for (let i = 0; i < 7; i++) kit.bit(i % 2 ? card.white : paint, [0.44, 0.08, 2.5], [x - 1.32 + i * 0.44, TOP + 2.36, z + 0.1], { tilt: 0.3 });
	fruit.forEach((c, i) => crate(kit, x - 0.9 + i * 0.9, z + 0.12, c, TOP + 0.85));
	crate(kit, x - 0.8, z + 1.05, fruit[1]);
	crate(kit, x + 0.5, z + 1.1, fruit[2]);
}

const leaf = new T.ConeGeometry(0.3, 1.9, 4).rotateX(Math.PI / 2).translate(0, 0, 0.9);
function palm(kit: Kit, x: number, z: number, s = 1) {
	kit.rod('#a58457', 0.16 * s, 3.5 * s, [x, TOP, z], 0.1 * s, 8);
	const c = pick(['#6d9552', '#7fa45c']);
	for (let i = 0; i < 8; i++) kit.add(leaf, c, [x, TOP + 3.5 * s, z], { turn: (i / 8) * Math.PI * 2 + s, tilt: i % 2 ? 0.55 : 0.2, scale: [s, 0.4 * s, s] });
}
function umbrella(kit: Kit, x: number, z: number, paint: string, towel: string, turn = 0) {
	const y = 0.28;
	kit.rod(card.white, 0.05, 1.7, [x, y, z], 0.05, 8);
	kit.add(new T.ConeGeometry(1.25, 0.6, 8).translate(0, 0.3, 0), paint, [x, y + 1.45, z], { turn });
	kit.add(new T.ConeGeometry(0.62, 0.32, 8).translate(0, 0.16, 0), card.white, [x, y + 1.76, z], { turn });
	kit.bit(towel, [0.75, 0.05, 1.6], [x + 1.05, y, z + 0.5], { turn: 0.4 + turn });
	kit.bit(card.white, [0.75, 0.06, 0.3], [x + 1.05, y, z + 0.5], { turn: 0.4 + turn });
}
/** A strip of ground whose two sides follow a line, from one end of the board to the other. */
function shore(kit: Kit, paint: string, height: number, from: (z: number) => number, to: (z: number) => number) {
	const half = (BOARD - 0.04) / 2;
	const along = Array.from({ length: 45 }, (_, i) => -half + (i / 44) * half * 2);
	const line = [...along.map((z) => new T.Vector2(from(z), -z)), ...along.reverse().map((z) => new T.Vector2(to(z), -z))];
	kit.add(new T.ExtrudeGeometry(new T.Shape(line), { depth: height, bevelEnabled: false }).rotateX(-Math.PI / 2), paint, [0, 0, 0]);
}
/** Where the pavement of the coast ends and the sand starts. */
const PROMENADE = 0.8;
/** Promenade, sand and sea of one board of the coast. The line of the water continues on the next one. */
function coastline(ground: Kit, row: number) {
	const edge = (z: number) => {
		const far = z + row * PITCH;
		return 5.1 + 0.7 * Math.sin(far * 0.23 + 0.8) + 0.24 * Math.sin(far * 0.9);
	};
	const end = () => (BOARD - 0.04) / 2;
	shore(ground, '#f0dcae', 0.28, () => PROMENADE, (z) => edge(z) - 0.5);
	shore(ground, '#dcc493', 0.24, (z) => edge(z) - 0.5, edge);
	shore(ground, '#fbfaf2', 0.2, edge, (z) => edge(z) + 0.45 + 0.16 * Math.sin(z * 1.9));
	shore(ground, '#86c3bd', 0.17, (z) => edge(z) + 0.3, (z) => edge(z) + 1.9 + 0.2 * Math.sin(z * 0.9));
	shore(ground, '#5ea9a8', 0.14, (z) => edge(z) + 1.6, end);
	for (let i = 0; i < 7; i++) ground.bit('#cfe8e0', [0.12, 0.02, 0.6 + (i % 3) * 0.3], [8.1 + ((i * 7) % 5) * 0.42, 0.14, -9 + i * 2.9]);
	// Waves drawn on the promenade.
	for (let i = 0; i < 28; i++) ground.bit('#9db09f', [1.1, 0.012, 0.3], [-0.2, TOP + 0.03, -9.85 + i * 0.73], { turn: i % 2 ? 0.5 : -0.5 });
}
const hull = new T.CylinderGeometry(0.62, 0.36, 0.5, 20).scale(0.8, 1, 2).translate(0, 0.25, 0);
/** A boat on the water, along the coast. */
function boat(kit: Kit, x: number, z: number, paint: string, kind: 'sail' | 'fishing' | 'motor', s = 1) {
	const y = 0.12;
	kit.add(hull, paint, [x, y, z], { scale: [s, s, s] });
	kit.add(hull, wood.light, [x, y + 0.42 * s, z], { scale: [0.8 * s, 0.2 * s, 0.86 * s] });
	if (kind === 'sail') {
		kit.rod(wood.dark, 0.05, 2.9 * s, [x, y + 0.4, z], 0.04, 8);
		const sail = new T.Shape([new T.Vector2(0, 0), new T.Vector2(1.3 * s, 0), new T.Vector2(0, 2.3 * s)]);
		kit.add(new T.ExtrudeGeometry(sail, { depth: 0.05, bevelEnabled: false }).rotateY(-Math.PI / 2), card.white, [x, y + 0.85, z + 0.05]);
	} else if (kind === 'fishing') {
		kit.box(card.white, [0.62 * s, 0.75 * s, 0.7 * s], [x, y + 0.5 * s, z - 0.3 * s], 0.05);
		kit.bit('#f3dfae', [0.64 * s, 0.26 * s, 0.5 * s], [x, y + 0.82 * s, z - 0.3 * s]);
		kit.box(coral, [0.78 * s, 0.1 * s, 0.86 * s], [x, y + 1.25 * s, z - 0.3 * s], 0.03);
		kit.rod(wood.dark, 0.04, 1.3 * s, [x, y + 1.3 * s, z - 0.3 * s], 0.03, 6);
	} else {
		kit.box('#152722', [0.6 * s, 0.24 * s, 0.1], [x, y + 0.5 * s, z + 0.3 * s], 0.04, { tilt: -0.5 });
		for (const b of [-0.1, -0.55]) kit.box(coral, [0.56 * s, 0.2 * s, 0.26 * s], [x, y + 0.5 * s, z + b * s], 0.05);
	}
}
/** Little shop: walls, a wide window on the two sides that face the visitor and a striped awning. */
function shop(kit: Kit, [w, h, d]: V3, [x, z]: [number, number], wall: string, paint: string) {
	kit.box(wall, [w, h, d], [x, TOP, z], 0.08, { foot: 0.84 });
	kit.box(card.bone, [w + 0.24, 0.22, d + 0.24], [x, TOP + h, z], 0.06);
	const [right, front] = [x + w / 2, z + d / 2];
	kit.bit('#f3dfae', [0.07, 1.35, d - 1.2], [right, TOP + 0.3, z]);
	kit.bit('#f3dfae', [w - 1.8, 1.2, 0.07], [x + 0.4, TOP + 0.4, front]);
	kit.box(wood.dark, [0.8, 1.6, 0.08], [x - w / 2 + 0.65, TOP, front], 0.03);
	const n = Math.round(d / 0.5);
	for (let i = 0; i < n; i++) kit.add(new T.BoxGeometry(1.1, 0.08, d / n).rotateZ(-0.32), i % 2 ? card.white : paint, [right + 0.5, TOP + 1.95, z - d / 2 + (i + 0.5) * (d / n)]);
}

const glyphs = { C: ['111', '100', '100', '100', '111'], I: ['1', '1', '1', '1', '1'], N: ['10001', '11001', '10101', '10011', '10001'], E: ['111', '100', '110', '100', '111'] };
/** Cinema: lit sign, bulbs around the canopy, posters and a giant bucket of popcorn on the roof. */
function cinema(kit: Kit) {
	const [w, d] = [10.6, 7.2];
	const [x, z] = [-1.2, -3];
	const front = z + d / 2;
	const right = x + w / 2;
	kit.box('#9c4a3c', [w, 5.6, d], [x, TOP, z], 0.1, { foot: 0.8 });
	kit.box(card.white, [w + 0.3, 0.28, d + 0.3], [x, TOP + 5.6, z], 0.06);
	for (let i = 0; i < 5; i++) kit.bit('#b45d4b', [0.14, 5.3, 0.4], [right, TOP + 0.1, z - 2.8 + i * 1.4]);
	// Front block with the name in lights.
	kit.box(card.white, [6.4, 7.3, 0.9], [x, TOP, front + 0.2], 0.1, { foot: 0.86 });
	kit.box('#7c2f26', [5.7, 2.1, 0.12], [x, TOP + 4.5, front + 0.68], 0.05);
	const cell = 0.29;
	let at = x - 2.4;
	for (const letter of ['C', 'I', 'N', 'E'] as const) {
		glyphs[letter].forEach((row, r) => [...row].forEach((on, c) => on === '1' && kit.bit('#fff3cf', [cell, cell, 0.12], [at + c * cell, TOP + 4.8 + (4 - r) * cell, front + 0.78])));
		at += (glyphs[letter][0].length + 0.95) * cell;
	}
	kit.box(coral, [7.2, 0.62, 2.1], [x, TOP + 2.75, front + 1.3], 0.08);
	for (let i = 0; i < 15; i++) kit.add(berry, '#fff3cf', [x - 3.36 + i * 0.48, TOP + 3.06, front + 2.38], { scale: [0.72, 0.72, 0.72] });
	for (let i = 0; i < 4; i++) kit.add(berry, '#fff3cf', [x + 3.62, TOP + 3.06, front + 0.62 + i * 0.48], { scale: [0.72, 0.72, 0.72] });
	kit.bit('#f3dfae', [3.4, 2.2, 0.08], [x, TOP + 0.1, front + 0.66]);
	for (const a of [-0.85, 0, 0.85]) kit.bit(card.white, [0.1, 2.2, 0.1], [x + a, TOP + 0.1, front + 0.7]);
	// Posters.
	for (const [a, paint] of [[-2.5, blue], [2.5, lime]] as const) {
		kit.box(ink, [0.95, 1.6, 0.1], [x + a, TOP + 0.7, front + 0.68], 0.03);
		kit.bit(paint, [0.78, 1.42, 0.06], [x + a, TOP + 0.79, front + 0.72]);
		kit.bit(card.white, [0.5, 0.16, 0.05], [x + a, TOP + 0.95, front + 0.75]);
	}
	for (const [i, paint] of [lime, coral, card.white].entries()) {
		kit.box(ink, [0.1, 2.1, 1.5], [right + 0.16, TOP + 1.2, z - 2.1 + i * 2.1], 0.03);
		kit.bit(paint, [0.06, 1.9, 1.3], [right + 0.21, TOP + 1.3, z - 2.1 + i * 2.1]);
	}
	// The bucket: stripes around a cone that opens upwards.
	const [bx, bz] = [x + 2.6, z - 0.6];
	for (let i = 0; i < 12; i++) kit.add(new T.CylinderGeometry(1.75, 1.25, 2.9, 3, 1, false, (i / 12) * Math.PI * 2, Math.PI / 6).translate(0, 1.45, 0), i % 2 ? card.white : coral, [bx, TOP + 5.86, bz], { foot: 0.86 });
	for (let i = 0; i < 26; i++) {
		const a = i * 2.4;
		const r = 1.5 * Math.sqrt((i + 0.5) / 26);
		kit.add(crown, i % 4 ? '#fbf0c8' : '#f3dc92', [bx + Math.cos(a) * r, TOP + 8.85 + (1.5 - r) * 0.55, bz + Math.sin(a) * r], { scale: [0.42, 0.36, 0.42], turn: a });
	}
}

/** Striped tower on the rocks, with the gallery and the lantern. */
function lighthouse(kit: Kit, x: number, z: number) {
	const rock = new T.IcosahedronGeometry(1, 0);
	for (const [a, b, s] of [[-3.6, 1.1, 0.6], [-2.8, 0.7, 0.8], [-1.9, 0.9, 0.95], [-1.6, -0.9, 1.05], [0, 1.6, 1.15], [1.5, 0.8, 1.05], [1.3, -1.1, 1.15], [-0.2, -1.7, 1.05], [-0.7, 2, 0.7], [2.1, -0.2, 0.75]])
		kit.add(rock, a * b > 0 ? '#93a094' : '#a9b3a4', [x + a, 0.25, z + b], { scale: [s, s * 0.75, s], turn: a * 3 + b, foot: 0.72 });
	kit.rod('#a9b3a4', 2, 0.9, [x, 0.1, z], 1.75, 9, { foot: 0.8 });
	const [foot, top, tall] = [1.15, 0.72, 7.2];
	for (let i = 0; i < 6; i++) {
		const r = (k: number) => foot + (top - foot) * (k / 6);
		kit.rod(i % 2 ? coral : card.white, r(i), tall / 6, [x, 1 + (i * tall) / 6, z], r(i + 1), 28);
	}
	kit.box(wood.dark, [0.5, 1, 0.1], [x, 1, z + 1.12], 0.03);
	for (const y of [3.7, 6]) kit.bit('#f3dfae', [0.26, 0.42, 0.1], [x, y, z + 0.94 - y * 0.02]);
	kit.rod(ink, 1.15, 0.16, [x, 1 + tall, z], 1.15, 28);
	for (let i = 0; i < 12; i++) kit.rod(ink, 0.03, 0.5, [x + Math.cos((i / 12) * Math.PI * 2) * 1.05, 1.16 + tall, z + Math.sin((i / 12) * Math.PI * 2) * 1.05], 0.03, 5);
	kit.add(new T.TorusGeometry(1.05, 0.035, 6, 28).rotateX(Math.PI / 2), ink, [x, 1.66 + tall, z]);
	kit.rod('#fff3cf', 0.52, 1, [x, 1.16 + tall, z], 0.52, 16);
	for (let i = 0; i < 6; i++) kit.bit(ink, [0.06, 1, 0.06], [x + Math.cos((i / 6) * Math.PI * 2) * 0.55, 1.16 + tall, z + Math.sin((i / 6) * Math.PI * 2) * 0.55]);
	kit.add(new T.ConeGeometry(0.85, 0.8, 20).translate(0, 0.4, 0), coral, [x, 2.16 + tall, z]);
	kit.add(berry, ink, [x, 3 + tall, z]);
}
/** Water with an uneven bank. */
function pond(kit: Kit, paint: string, [x, y, z]: V3, w: number, d: number, height: number) {
	const line = Array.from({ length: 48 }, (_, i) => {
		const a = (i / 48) * Math.PI * 2;
		const k = 1 + 0.09 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 3 + 2);
		return new T.Vector2(Math.cos(a) * w * k, Math.sin(a) * d * k);
	});
	kit.add(new T.ExtrudeGeometry(new T.Shape(line), { depth: height, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2), paint, [x, y, z]);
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
		kit.box('#fff6da', [0.1, 0.1, 0.42], [2.07, 0.66, z], 0.04, { turn: z > 0 ? 0.18 : -0.18, glow: 1 });
		kit.box('#d9533b', [0.08, 0.1, 0.5], [-2.1, 0.8, z], 0.03, { glow: 0.35 });
	}
	return kit;
}

const SIDES: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function createCity(gloss: T.MeshPhysicalMaterial, matte: T.MeshStandardMaterial) {
	const lights = wireNight(gloss, matte);
	const root = new T.Group();
	const boards: Board[] = [];
	const shade = new T.MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, color: '#22402f' });
	const shadePlane = new T.PlaneGeometry(BOARD + 9, BOARD + 9).rotateX(-Math.PI / 2);

	const makeCar = (paint: string) => carGeometry(paint).mesh(gloss);

	/** Builds one board: plywood edge, street, pavement and whatever `fill` puts on it. */
	function board(x: number, z: number, fill: (ground: Kit, piece: (at: [number, number], build: (kit: Kit) => void, material?: T.Material) => T.Mesh) => void, coast = false): Board {
		const group = new T.Group();
		const grow: T.Object3D[] = [];
		const ground = new Kit();
		for (const [i, c] of [wood.mid, wood.light, wood.dark, wood.light].entries()) ground.box(c, [BOARD, 0.26, BOARD], [0, -1.12 + i * 0.25, 0], 0.03);
		ground.box(road, [BOARD - 0.04, 0.12, BOARD - 0.04], [0, -0.12, 0], 0.03);
		// By the sea the pavement runs from one board to the next and ends in the sand.
		const [wide, deep] = coast ? [BLOCK / 2 + PROMENADE, BOARD - 0.04] : [BLOCK, BLOCK];
		ground.plate(card.white, [wide, TOP, deep], [(wide - BLOCK) / 2, 0, 0], coast ? 0.06 : 1.7);
		ground.plate('#dfe3cf', [wide - 1.5, 0.03, coast ? deep : BLOCK - 1.5], [(wide - BLOCK) / 2, TOP, 0], coast ? 0.06 : 1.1);
		for (const [a, b] of SIDES)
			for (let i = 0; i < 5 && !(coast && a >= 0); i++) {
				const along = 4.4 + i * 0.52;
				const far = 9;
				ground.bit('#f4f6ea', a ? [2.1, 0.015, 0.28] : [0.28, 0.015, 2.1], a ? [a * far, 0, along] : [along, 0, b * far]);
			}
		const piece = ([px, pz]: [number, number], build: (kit: Kit) => void, material: T.Material = matte) => {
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
			// The avenue that names the place: two rows of trees and the path between them.
			ground.plate('#c5d3a8', [13.6, 0.05, 1.5], [0, TOP + 0.02, -6.75], 0.5);
			ground.plate('#c5d3a8', [7.6, 0.05, 1.3], [3, TOP + 0.02, -3.7], 0.5);
			ground.plate(wood.light, [7.6, 0.045, 1.2], [3, TOP + 0.02, -5.2], 0.3);
			for (const x of [-7.05, -4.55, -1.75]) ground.bit(card.white, [0.1, 0.012, 5.4], [x, TOP + 0.03, 2.3]);
			ground.bit(card.white, [5.3, 0.012, 0.1], [-4.4, TOP + 0.03, -0.35]);
			for (let i = -3; i <= 3; i++) {
				ground.bit('#d2d8c0', [0.035, 0.008, 13.4], [i * 1.92, TOP + 0.03, 0]);
				ground.bit('#d2d8c0', [13.4, 0.008, 0.035], [0, TOP + 0.03, i * 1.92]);
			}
			station.furnish(ground);
			lamp(ground, 6.9, -2.5, Math.PI);
			lamp(ground, -0.9, 6.7, Math.PI);
			bench(ground, 3.4, 6.2);
			bench(ground, 3.1, -4.55);
			piece([0, 0], (kit) => {
				for (let i = 0; i < 7; i++) tree(kit, -6.3 + i * 2.12, -6.75, 0.98 + (i % 2) * 0.08);
				for (let i = 0; i < 4; i++) tree(kit, 0.2 + i * 2.05, -3.7, 0.78 + (i % 2) * 0.06);
				person(kit, coral, 4.6, -5.2);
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

	const cafe = createCafe(matte);
	steps.push(() => {
		// Café, the next stop of the story.
		const made = board(-1, 0, (ground, piece) => {
			ground.plate(wood.light, [6.4, 0.06, 9.4], [3.6, TOP + 0.02, 1.8], 0.4);
			for (const [x, z] of [[2.2, 4.4], [5, 2.6], [5, 5.4]]) {
				ground.rod(card.white, 0.62, 0.08, [x, TOP + 0.72, z], 0.62, 22);
				ground.rod(ink, 0.06, 0.72, [x, TOP + 0.05, z], 0.06, 8);
				for (const s of [-0.95, 0.95]) ground.rod(card.deep, 0.24, 0.46, [x + s, TOP + 0.05, z], 0.28, 14);
			}
			lamp(ground, 6.8, -1.6, Math.PI * 1.5);
			hedge(ground, [0.6, 0.6, 6], [6.95, TOP, 2.2]);
			piece([0, 0], (kit) => {
				tree(kit, -6, 5.9, 1.05);
				tree(kit, -2.4, 6.2, 0.86);
				tree(kit, 3.6, -5.6, 1.1);
				tree(kit, 6, -5.2, 0.9);
				person(kit, lime, 1.15, 5.2, TOP + 0.05);
				person(kit, card.sage, 5.9, 3.5, TOP + 0.05);
			});
		});
		made.group.add(cafe.group);
		made.grow.push(cafe.shell, cafe.roof);
	});

	steps.push(() =>
		// Hospital.
		board(0, -1, (ground, piece) => {
			ground.plate('#b9c4b2', [5, 0.04, 6.6], [-4.4, TOP + 0.02, 3.4], 0.3);
			for (const x of [-6.7, -2.1]) ground.bit(card.white, [0.1, 0.012, 5.6], [x, TOP + 0.06, 3.4]);
			ground.plate('#c5d3a8', [4.2, 0.05, 2.4], [5.2, TOP + 0.02, -0.7], 0.5);
			lamp(ground, 6.8, 6.6, Math.PI);
			piece([0, 0], hospital);
			piece([0, 0], (kit) => {
				ambulance(kit, -4.4, 3.4);
				tree(kit, 4.3, -0.6, 0.8);
				tree(kit, 6.3, -0.9, 0.94);
				tree(kit, -1.1, 6.2, 0.86);
				person(kit, card.white, -1.5, 1.6);
				person(kit, '#8fae6d', 0.2, 1.4);
			});
		}),
	);
	steps.push(() =>
		// Shopping centre.
		board(-1, -1, (ground, piece) => {
			ground.plate(wood.light, [12.8, 0.05, 1.5], [-0.4, TOP + 0.02, 1.9], 0.3);
			ground.plate('#c5d3a8', [5.4, 0.05, 2.8], [-4, TOP + 0.02, 5.4], 0.7);
			lamp(ground, 6.8, 6.8, Math.PI);
			bench(ground, -1.9, 3.6);
			piece([0, 0], mall);
			piece([0, 0], (kit) => {
				tree(kit, -5.9, 5.4, 1);
				tree(kit, -4, 5.8, 0.86);
				tree(kit, -2.2, 5.3, 0.95);
				person(kit, coral, -0.8, 2.5);
				person(kit, card.deep, 0.1, 2.9);
				person(kit, lime, -4.2, 2.6);
			});
		}),
	);
	steps.push(() =>
		// Street market.
		board(-1, 1, (ground, piece) => {
			ground.plate('#e6d3ab', [13.2, 0.04, 13.2], [0, TOP + 0.02, 0], 0.9);
			lamp(ground, 6.8, 6.4, Math.PI);
			const red = '#d9533b';
			const orange = '#eb9a3f';
			const green = '#7fa45c';
			const yellow = '#edc64f';
			const plum = '#7d4a6b';
			piece([0, 0], (kit) => {
				stall(kit, -5, -5.2, coral, [red, orange, yellow]);
				stall(kit, -1.2, -5.2, '#8fae6d', [green, yellow, red]);
				stall(kit, 2.6, -5.2, orange, [plum, orange, green]);
			});
			piece([0, 0], (kit) => {
				stall(kit, -5, -0.6, '#8fae6d', [orange, green, plum]);
				stall(kit, -1.2, -0.6, coral, [yellow, red, green]);
			});
			piece([0, 0], (kit) => {
				stall(kit, -5, 4, orange, [red, plum, orange]);
				stall(kit, -1.2, 4, '#8fae6d', [green, orange, yellow]);
			});
			piece([0, 0], (kit) => {
				tree(kit, 6.1, -5.6, 1.05);
				tree(kit, 6.2, -2.6, 0.84);
				tree(kit, 2.6, 6.3, 0.9);
				person(kit, lime, -3.1, -2.6);
				person(kit, card.white, -0.6, -2.7);
				person(kit, card.deep, 1.9, -2.4);
				person(kit, coral, -3.2, 2);
				person(kit, card.moss, -0.4, 1.9);
				person(kit, card.white, 1.3, 5.6);
			});
		}),
	);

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
	steps.push(() =>
		// Cinema.
		board(1, 0, (ground, piece) => {
			ground.plate('#e6d3ab', [13.2, 0.04, 4.6], [0, TOP + 0.02, 4.1], 0.7);
			ground.bit('#b8483a', [2.6, 0.03, 4.2], [-1.2, TOP + 0.05, 4.2]);
			ground.plate('#c5d3a8', [2.5, 0.05, 6.4], [5.6, TOP + 0.02, -3.2], 0.6);
			for (const x of [-3, 0.6]) for (const z of [2.8, 4.4, 6]) ground.rod(wood.dark, 0.06, 0.8, [x, TOP + 0.04, z], 0.06, 8);
			for (const x of [-3, 0.6]) ground.bit('#b8483a', [0.07, 0.07, 3.2], [x, TOP + 0.66, 4.4]);
			lamp(ground, 6.8, 6.7, Math.PI);
			lamp(ground, -6.8, 6.7, Math.PI);
			bench(ground, 4, 5.6);
			piece([0, 0], cinema);
			piece([0, 0], (kit) => {
				tree(kit, 5.7, -5.4, 0.98);
				tree(kit, 5.8, -2.6, 0.84);
				tree(kit, -5.7, 4.6, 0.9);
				person(kit, lime, -1.6, 3.4, TOP + 0.08);
				person(kit, blue, -0.8, 5.2, TOP + 0.08);
				person(kit, coral, 1.6, 4.6);
				person(kit, card.white, 2.3, 4.9);
			});
		}),
	);
	/* The last column is the coast: lighthouse, the station on the waterfront and the pier. */
	const beam = createBeam();
	steps.push(() => {
		const made = board(2, -1, (ground, piece) => {
			coastline(ground, -1);
			bench(ground, -1.6, -1, Math.PI / 2);
			lamp(ground, -1.5, 6.9, Math.PI / 2);
			piece([0, 0], (kit) => {
				// Surf shop, with the boards on the wall and a giant one on the roof.
				shop(kit, [4.4, 3, 5], [-4.7, -5.6], '#cfe0d4', blue);
				const plank = new T.CylinderGeometry(0.5, 0.5, 0.12, 24).rotateX(Math.PI / 2);
				kit.box(card.white, [3, 0.3, 0.6], [-4.7, TOP + 3.2, -5], 0.06);
				kit.add(plank, coral, [-5.4, TOP + 5, -5], { scale: [1.1, 3.7, 1.4], tilt: -0.12 });
				kit.add(plank, card.white, [-5.4, TOP + 5, -4.98], { scale: [0.3, 3.5, 1.5], tilt: -0.12 });
				kit.add(plank, lime, [-4, TOP + 4.7, -5], { scale: [1, 3.1, 1.4], tilt: -0.12 });
				kit.add(plank, card.deep, [-4, TOP + 4.7, -4.98], { scale: [0.24, 2.9, 1.5], tilt: -0.12 });
			});
			piece([0, 0], (kit) => {
				// Ice cream parlour.
				shop(kit, [4.2, 2.8, 4.4], [-4.8, 3.2], '#f6e3d6', coral);
				const [x, z] = [-4.6, 3];
				kit.rod('#dba860', 0.22, 2.1, [x, TOP + 3, z], 0.95, 20, { foot: 0.8 });
				for (let i = 0; i < 3; i++) kit.add(new T.TorusGeometry(0.46 + i * 0.2, 0.05, 6, 24).rotateX(Math.PI / 2), wood.dark, [x, TOP + 3.65 + i * 0.58, z]);
				kit.add(crown, '#f3b8a4', [x, TOP + 5.45, z], { scale: [1.12, 0.95, 1.12] });
				kit.add(crown, card.white, [x + 0.1, TOP + 6.5, z], { scale: [0.88, 0.8, 0.88] });
				kit.add(crown, coral, [x + 0.15, TOP + 7.3, z], { scale: [0.24, 0.24, 0.24] });
				for (const [a, b] of [[-1.7, 1.8], [-1.6, 4.4]]) {
					kit.rod(card.white, 0.5, 0.07, [a, TOP + 0.7, b], 0.5, 20);
					kit.rod(ink, 0.05, 0.7, [a, TOP, b], 0.05, 8);
				}
				person(kit, lime, -2.1, 2.6);
			});
			piece([0, 0], (kit) => lighthouse(kit, 7.3, -5.4));
			piece([0, 0], (kit) => {
				for (const [z, s] of [[-8.6, 1], [-3.4, 1.1], [1.2, 0.95], [5.6, 1.08], [9.4, 0.96]]) palm(kit, 1.3, z, s);
				umbrella(kit, 3, 0.2, coral, '#8fae6d', 0.2);
				umbrella(kit, 3.2, 3.6, lime, coral, 0.6);
				umbrella(kit, 2.8, 7.6, '#edc64f', card.white, 0.1);
				person(kit, coral, 4.6, 2, 0.24);
				boat(kit, 8.6, 5.6, card.white, 'sail', 1.15);
			});
		}, true);
		beam.position.set(7.3, 8.8, -5.4);
		made.group.add(beam);
	});
	steps.push(() =>
		board(2, 0, (ground, piece) => {
			coastline(ground, 0);
			ground.plate('#c5d3a8', [4, 0.05, 2.4], [-5, TOP + 0.02, 8.4], 0.6);
			lamp(ground, -1.5, -2.2, Math.PI / 2);
			bench(ground, -1.5, 7, Math.PI / 2);
			piece([0, 0], (kit) => {
				// Kiosk with coconuts.
				kit.box(wood.light, [2.6, 1.1, 2.6], [-4.6, TOP, -6], 0.06, { foot: 0.8 });
				for (const [a, b] of [[-6.1, -7.5], [-3.1, -7.5], [-6.1, -4.5], [-3.1, -4.5]]) kit.rod(wood.dark, 0.07, 2.4, [a, TOP, b], 0.07, 8);
				kit.add(new T.ConeGeometry(2.9, 1.5, 4).rotateY(Math.PI / 4).translate(0, 0.75, 0), '#c9a56a', [-4.6, TOP + 2.3, -6], { foot: 0.78 });
				kit.add(new T.ConeGeometry(1.6, 0.9, 4).rotateY(Math.PI / 4).translate(0, 0.45, 0), wood.light, [-4.6, TOP + 3.15, -6], { foot: 0.8 });
				kit.box('#fff3cf', [0.3, 0.2, 0.3], [-4.6, TOP + 1.9, -4.8], 0.05);
				for (let i = 0; i < 5; i++) kit.add(berry, '#6d9552', [-3.6, TOP + 1.28, -7 + i * 0.48], { scale: [1.3, 1.3, 1.3] });
				for (const z of [-7, -5.8, -4.8]) kit.rod(coral, 0.22, 0.6, [-2.7, TOP, z], 0.26, 14);
				person(kit, card.white, -5.2, -5.6);
				person(kit, lime, -2, -5.2);
				tree(kit, -5.6, 8.5, 0.86);
				tree(kit, -4, 8.7, 0.72);
			});
			piece([0, 0], (kit) => {
				for (const [z, s] of [[-8.2, 1.08], [-3.8, 0.96], [3.9, 1.1], [8.6, 1]]) palm(kit, 1.3, z, s);
				umbrella(kit, 3, -7.6, '#edc64f', coral, 0.3);
				umbrella(kit, 3.1, 6.2, coral, lime, 0.4);
				umbrella(kit, 2.6, 9, card.deep, '#edc64f', 0.7);
				// Volleyball net.
				for (const z of [-3.2, 0.6]) kit.rod(wood.dark, 0.06, 1.7, [3.3, 0.26, z], 0.06, 8);
				kit.bit(card.white, [0.04, 0.6, 3.8], [3.3, 1.3, -1.3]);
				kit.add(berry, '#edc64f', [3.5, 2.5, -1.8]);
				person(kit, coral, 2.4, -1.9, 0.24);
				person(kit, blue, 4.5, -0.9, 0.24);
				// Lifeguard tower.
				for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) kit.rod(wood.mid, 0.07, 1.4, [4 + a, 0.24, 3.4 + b], 0.07, 6);
				kit.box(coral, [1.4, 1, 1.4], [4, 1.6, 3.4], 0.06);
				kit.bit('#f3dfae', [0.06, 0.5, 0.9], [4.7, 1.85, 3.4]);
				kit.box(card.white, [1.8, 0.14, 1.8], [4, 2.6, 3.4], 0.05);
			});
			piece([0, 0], (kit) => boat(kit, 8.9, -5.4, coral, 'motor', 1.2));
		}, true),
	);
	steps.push(() =>
		board(2, 1, (ground, piece) => {
			coastline(ground, 1);
			ground.plate(wood.light, [2.2, 0.06, 8], [-1.9, TOP + 0.02, -4.6], 0.2);
			lamp(ground, -1.5, 8.4, Math.PI / 2);
			piece([0, 0], (kit) => {
				// Seafood restaurant with a fish on the roof and tables on the deck.
				shop(kit, [4.4, 3.2, 7], [-5, -4.6], card.white, blue);
				const fish = new T.Shape();
				fish.moveTo(-1.5, 0);
				fish.quadraticCurveTo(-0.2, 1.25, 1.3, 0.12);
				fish.lineTo(2.1, 0.75);
				fish.quadraticCurveTo(1.75, 0, 2.1, -0.75);
				fish.lineTo(1.3, -0.12);
				fish.quadraticCurveTo(-0.2, -1.25, -1.5, 0);
				const body = new T.ExtrudeGeometry(fish, { depth: 0.4, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, 0, -0.2).rotateY(Math.PI / 4);
				kit.rod(ink, 0.08, 1.2, [-5, TOP + 3.3, -4.4], 0.08, 8);
				kit.add(body, coral, [-5, TOP + 5.2, -4.4], { foot: 0.86 });
				kit.add(berry, card.white, [-5.45, TOP + 5.45, -3.5]);
				for (const z of [-7.6, -4.8, -2]) {
					kit.rod(card.white, 0.52, 0.07, [-1.7, TOP + 0.76, z], 0.52, 20);
					kit.rod(ink, 0.05, 0.72, [-1.7, TOP + 0.06, z], 0.05, 8);
					for (const s of [-0.8, 0.8]) kit.rod(card.deep, 0.2, 0.46, [-1.7, TOP + 0.06, z + s], 0.24, 14);
				}
				person(kit, coral, -2.5, -6.2, TOP + 0.06);
				person(kit, card.sage, -1, -3.3, TOP + 0.06);
			});
			piece([0, 0], (kit) => {
				// Wooden pier with a head and lamps.
				const deck = 0.62;
				kit.box(wood.mid, [7.4, 0.16, 1.5], [5.9, deck, 1.6], 0.03);
				kit.box(wood.mid, [1.7, 0.16, 5], [8.8, deck, 1.6], 0.03);
				for (let i = 0; i < 17; i++) kit.bit(wood.dark, [0.04, 0.012, 1.48], [2.5 + i * 0.36, deck + 0.16, 1.6]);
				for (let i = 0; i < 13; i++) kit.bit(wood.dark, [1.68, 0.012, 0.04], [8.8, deck + 0.17, -0.7 + i * 0.38]);
				for (const x of [4, 6]) for (const z of [0.9, 2.3]) kit.rod(wood.dark, 0.1, 1.2, [x, 0, z], 0.1, 8);
				for (const x of [8.05, 9.55]) for (const z of [-0.8, 1.6, 4]) kit.rod(wood.dark, 0.1, 1.2, [x, 0, z], 0.1, 8);
				for (const [x, z] of [[4, 0.9], [6, 2.3], [9.55, -0.8], [9.55, 4]]) {
					kit.rod(ink, 0.04, 1.3, [x, 1.1, z], 0.04, 6);
					kit.add(berry, '#fff3cf', [x, 2.5, z]);
				}
				person(kit, lime, 8.6, 3.3, deck + 0.16);
				person(kit, card.white, 5.2, 1.4, deck + 0.16);
			});
			piece([0, 0], (kit) => {
				boat(kit, 7.2, -1.4, card.white, 'fishing', 1.3);
				boat(kit, 7.1, 5, blue, 'fishing', 1.2);
				boat(kit, 8.9, -6.4, coral, 'sail', 1.2);
				boat(kit, 9, 7.6, lime, 'motor', 1.1);
			});
			piece([0, 0], (kit) => {
				shop(kit, [3.4, 2.4, 3.2], [-5.2, 4.6], '#dfe8c4', '#8fae6d');
				// Bicycles for hire.
				for (let i = 0; i < 3; i++) {
					const z = 3.4 + i * 0.9;
					const wheel = new T.TorusGeometry(0.32, 0.05, 6, 18);
					for (const x of [-2.5, -1.65]) kit.add(wheel, ink, [x, TOP + 0.36, z]);
					kit.bit([coral, lime, blue][i], [0.86, 0.07, 0.07], [-2.08, TOP + 0.55, z]);
					kit.rod(ink, 0.03, 0.5, [-1.72, TOP + 0.5, z], 0.03, 6);
				}
				for (const [z, s] of [[-9, 0.96], [-1.4, 1.06], [5.4, 1], [9.2, 1.1]]) palm(kit, 1.3, z, s);
				umbrella(kit, 3, -7.4, lime, coral, 0.2);
				umbrella(kit, 3.1, -4, coral, card.white, 0.5);
				umbrella(kit, 2.9, 7.4, '#edc64f', '#8fae6d', 0.4);
				person(kit, card.deep, 4.4, -5.6, 0.24);
			});
		}, true),
	);
	homes(0, 1, [[[-4, -3.8], 0, 4.4, 4.6, 2.1, card.white, card.deep], [[2.6, -4], 0, 4.4, 4.4, 2, card.sage, '#d98a63'], [[-3.8, 3.6], 0, 4.4, 4.6, 1.9, card.bone, '#d98a63']], [[-0.6, -5.4], [6, -5], [0.4, 1.4], [3.4, 2.4], [6, 1], [4, 5.4], [-6.2, 0]]);

	steps.push(() =>
		// Park with a lake and paths.
		board(1, 1, (ground, piece) => {
			const path = '#ecdcb6';
			ground.plate('#b9cc97', [13.8, 0.05, 13.8], [0, TOP + 0.02, 0], 1);
			for (const [x, z, w, d, turn] of [[-4.6, -3.9, 1.1, 5.6, 0.72], [2.6, -3.3, 1.1, 6.6, -0.8], [-3.3, 5.7, 1.1, 2.6, 0.2], [1.6, 0.6, 3, 1.1, 0]]) ground.bit(path, [w, 0.03, d], [x, TOP + 0.06, z], { turn });
			pond(ground, path, [-2.3, TOP + 0.04, 0.9], 4.25, 3.7, 0.05);
			pond(ground, '#8fb383', [-2.3, TOP + 0.05, 0.9], 3.35, 2.85, 0.09);
			pond(ground, '#74b8b1', [-2.3, TOP + 0.06, 0.9], 3.1, 2.6, 0.1);
			for (const [x, z, w] of [[-3.4, 0.2, 1], [-1.4, 1.9, 0.8], [-2.6, 2.4, 0.5]]) ground.bit('#cfe8e0', [w, 0.015, 0.09], [x, TOP + 0.16, z]);
			// Wooden deck over the water.
			ground.box(wood.mid, [2.1, 0.14, 1.1], [-0.2, TOP + 0.2, 0.7], 0.04);
			for (let i = 0; i < 6; i++) ground.bit(wood.dark, [0.03, 0.01, 1.08], [-1.05 + i * 0.34, TOP + 0.34, 0.7]);
			bench(ground, -5.6, 4.8, 0.7);
			bench(ground, 1.4, -1.6, -0.8);
			lamp(ground, 6.8, 6.8, Math.PI);
			lamp(ground, -6.6, -1.6, Math.PI / 2);
			piece([0, 0], (kit) => {
				([[-6.2, -6.1, 1.1], [-3.6, -6.3, 0.9], [-6.4, -3.6, 0.86], [-0.6, -5.4, 1.12], [1.6, -6.4, 0.84], [6.3, -6.2, 1], [6.4, -1.4, 0.94], [-6.3, 6.3, 1], [-0.7, 6, 1.06], [1, 4.4, 0.8], [-6.5, 2.4, 0.82]] as const).forEach(([a, b, s]) => tree(kit, a, b, s));
				person(kit, '#e07a55', -0.2, 0.7, TOP + 0.34);
				person(kit, card.deep, 1.6, 2.4);
				person(kit, lime, -4.9, -2.7);
			});
			piece([0, 0], (kit) => {
				// Bandstand.
				kit.rod(card.white, 1.75, 0.3, [4.1, TOP, -3.9], 1.75, 8);
				for (let i = 0; i < 8; i++) kit.rod(card.white, 0.07, 1.9, [4.1 + Math.cos((i / 8) * Math.PI * 2 + 0.39) * 1.5, TOP + 0.3, -3.9 + Math.sin((i / 8) * Math.PI * 2 + 0.39) * 1.5], 0.07, 8);
				kit.add(new T.ConeGeometry(2, 1.1, 8).translate(0, 0.55, 0), card.deep, [4.1, TOP + 2.15, -3.9]);
				kit.add(berry, lime, [4.1, TOP + 3.3, -3.9]);
				// Ducks.
				for (const [x, z, t] of [[-3.3, 1.4, 0.4], [-2.5, 0.2, 2], [-3.9, 0.5, 1]] as const) {
					kit.add(berry, card.white, [x, TOP + 0.24, z], { turn: t, scale: [1, 0.8, 1.6] });
					kit.add(berry, card.white, [x + Math.sin(t) * 0.24, TOP + 0.46, z + Math.cos(t) * 0.24], { scale: [0.6, 0.6, 0.6] });
				}
			});
		}),
	);

	/** The bolts over the charging points: lamps in the colour of their network. */
	const marks: Mark[] = [];
	const glow = glowTexture();
	const rim = new T.RingGeometry(2.75, 3.05, 56).rotateX(-Math.PI / 2);
	const pool = new T.PlaneGeometry(15, 15).rotateX(-Math.PI / 2);
	const lamps = [true, false].map((mine) => {
		const material = (bolt.mesh.material as T.ShaderMaterial).clone();
		material.uniforms.uLit.value = 1;
		material.uniforms.uTint.value = new T.Vector3(...(mine ? tints.mine : tints.other));
		return { mine, material };
	});
	/** `height` is the top of the totem the bolt stands on. */
	function mark(name: string, parent: T.Group, [bx, bz]: [number, number], [x, z]: [number, number], height: number, mesh: T.Mesh) {
		const mine = networkStamps.includes(name);
		const color = mine ? '#9a78f2' : '#c3e06a';
		const light = { map: glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 };
		const halo = new T.Sprite(new T.SpriteMaterial({ ...light, color, depthTest: false }));
		halo.scale.setScalar(13);
		halo.position.set(x, height + MARK * 0.77, z);
		// The halo stays behind the bolt, which keeps its own colour.
		halo.renderOrder = 2;
		mesh.renderOrder = 3;
		const floor = new T.Mesh(pool, new T.MeshBasicMaterial({ ...light, color }));
		floor.position.set(x, TOP + 0.16, z);
		const ring = new T.Mesh(rim, new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false }));
		ring.position.set(x, TOP + 0.18, z);
		parent.add(halo, floor, ring);
		marks.push({ name, mine, mesh, halo, floor, ring, foot: height, at: new T.Vector3(bx * PITCH + x, height + MARK * 0.77, bz * PITCH + z) });
	}
	bolt.uniforms.uTint.value.set(...tints.mine);
	steps.push(() => {
		mark('Alameda', boards.find((b) => !b.x && !b.z)!.group, [0, 0], [bolt.mesh.position.x, bolt.mesh.position.z], TOP + 3.5, bolt.mesh);
		for (const { name, board: [bx, bz], at: [x, z], car } of spots) {
			const kit = new Kit();
			kit.plate('#c9d6ad', [5.6, 0.06, 5], [0.9, TOP + 0.02, 1], 0.6);
			kit.box(ink, [1.7, 2.5, 1.1], [0, TOP, -0.6], 0.14);
			kit.box(lime, [1.2, 0.5, 0.06], [0, TOP + 1.5, -0.02], 0.02);
			kit.box(card.white, [2.3, 0.14, 4.6], [2.3, TOP + 2.7, 1], 0.05);
			for (const [a, b] of [[1.3, -1], [3.3, -1], [1.3, 3], [3.3, 3]]) kit.rod(wood.mid, 0.08, 2.7, [a, TOP, b], 0.08, 8);
			kit.box(car, [1.4, 0.62, 3], [2.3, TOP + 0.25, 1.1], 0.24);
			kit.box('#152722', [1.2, 0.5, 1.6], [2.3, TOP + 0.8, 1], 0.2);
			const lamp = new T.Mesh(bolt.mesh.geometry, lamps.find((l) => l.mine === networkStamps.includes(name))!.material);
			lamp.position.set(0, 0, -0.6);
			const point = new T.Group().add(kit.mesh(matte), lamp);
			point.position.set(x, 0, z);
			const home = boards.find((b) => b.x === bx && b.z === bz)!;
			home.group.add(point);
			home.grow.push(point);
			mark(name, point, [bx, bz], [0, -0.6], TOP + 2.55, lamp);
			marks.at(-1)!.at.add(new T.Vector3(x, 0, z));
		}
	});

	/** Traffic runs over the seams, so it only shows while the boards are together. */
	const traffic = [
		{ paint: '#cfdad2', lane: 12, axis: 'x', speed: 5.4, shift: 0 },
		{ paint: '#3f6d86', lane: 12, axis: 'z', speed: -4.6, shift: 30 },
		{ paint: '#e07a55', lane: -12, axis: 'x', speed: 6, shift: 44 },
		// Along the waterfront.
		{ paint: '#f6f4ea', lane: 33, axis: 'z', speed: 4.2, shift: 12 },
	].map((c) => ({ ...c, mesh: makeCar(c.paint) }));
	for (const { mesh } of traffic) {
		mesh.castShadow = false;
		root.add(mesh);
	}

	return {
		root,
		boards,
		steps,
		station,
		cafe,
		bolt,
		traffic,
		marks,
		beam,
		/**
		 * Lights of the city. `whole` is how much of it is in view, `apart` steps the other networks back, `yaw` turns the bolts to the camera
		 * `lit` says how much each one is chosen and `zoom` makes them larger on small screens.
		 */
		setNight(night: number, { whole = night, yaw = 0, time = 0, apart = 0, lit = [] as number[], zoom = 1 } = {}) {
			lights(night);
			bolt.uniforms.uLit.value = 1;
			bolt.uniforms.uGauge.value = 1 - whole;
			marks.forEach(({ mine, mesh, halo, floor, ring, foot }, i) => {
				const chosen = lit[i] ?? 0;
				const full = mine ? 1 : 1 - apart * 0.85;
				// Up close, the bolt of the station goes back to the size of its totem.
				const size = T.MathUtils.lerp(i ? 1.9 : 1.75, MARK * zoom * (mine ? 1 : 1 - apart * 0.45), whole) * (1 + chosen * 0.2);
				mesh.scale.setScalar(size);
				mesh.position.y = foot + size * 0.77;
				// Leans back towards the visitor, so the mark reads from above.
				mesh.rotation.set(-0.5, Math.PI / 4 + yaw + Math.sin(time * 0.9 + i * 1.7) * 0.16 * whole, 0, 'YXZ');
				halo.material.opacity = night * full * (0.5 + 0.07 * Math.sin(time * 1.6 + i) + chosen * 0.2);
				floor.material.opacity = night * full * (0.6 + chosen * 0.3);
				ring.material.opacity = whole * full;
				ring.scale.setScalar(1 + chosen * 0.25);
				halo.visible = floor.visible = night > 0.01;
				ring.visible = whole > 0.01;
			});
			beam.visible = night > 0.01;
			beam.rotation.y = 0.9 + time * 0.35;
			for (const { material } of beam.children as T.Mesh<T.BufferGeometry, T.ShaderMaterial>[]) material.uniforms.uNight.value = night;
		},
	};
}

/** Size of the bolts while the whole city is in view. */
const MARK = 2.9;
type Mark = {
	name: string;
	/** Station of the network of the story. */
	mine: boolean;
	mesh: T.Mesh;
	halo: T.Sprite;
	floor: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
	ring: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
	foot: number;
	/** Middle of the bolt with every board in its place. */
	at: T.Vector3;
};

/** The two rays of the lighthouse. */
function createBeam() {
	const long = 15;
	const cone = new T.CylinderGeometry(1.9, 0.25, long, 24, 1, true).rotateZ(-Math.PI / 2).translate(long / 2, 0, 0);
	const material = new T.ShaderMaterial({
		uniforms: { uNight: { value: 0 } },
		transparent: true,
		depthWrite: false,
		side: T.DoubleSide,
		blending: T.AdditiveBlending,
		vertexShader: `varying float vFar; void main() { vFar = position.x / ${long}.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
		fragmentShader: `uniform float uNight; varying float vFar; void main() { gl_FragColor = vec4(1., .92, .68, uNight * .2 * pow(1. - vFar, 1.6)); }`,
	});
	const group = new T.Group();
	for (const turn of [0, Math.PI]) {
		const ray = new T.Mesh(cone, material);
		ray.rotation.y = turn;
		group.add(ray);
	}
	return group;
}

/** The café. The roof lifts, the walls sink and the counter shows up. */
function createCafe(material: T.Material) {
	const group = new T.Group();
	group.position.set(-2.6, 0, -1.6);
	const y = TOP + 0.1;

	const walls = new Kit();
	walls.box(card.white, [8.2, 3.3, 7.4], [0, TOP, 0], 0.09, { foot: 0.84 });
	walls.bit('#5c7d6c', [6.6, 2, 0.06], [0.2, TOP + 0.45, 3.7]);
	walls.bit('#5c7d6c', [0.06, 2, 4.6], [4.1, TOP + 0.45, 0.4]);
	for (let i = 0; i < 6; i++) walls.bit(wood.mid, [0.12, 2.1, 0.12], [-3.1 + i * 1.32, TOP + 0.4, 3.74]);
	for (let i = 0; i < 5; i++) walls.bit(wood.mid, [0.12, 2.1, 0.12], [4.14, TOP + 0.4, -1.9 + i * 1.15]);
	const shell = walls.mesh(material);

	const cover = new Kit();
	for (let i = 0; i < 10; i++) cover.bit(i % 2 ? card.white : coral, [0.76, 0.07, 1.5], [-3.42 + i * 0.76, TOP + 2.5, 4.3], { tilt: 0.42 });
	cover.box(card.bone, [8.5, 0.3, 7.7], [0, TOP + 3.3, 0], 0.08);
	cover.bit('#cfd5c0', [7.7, 0.03, 6.9], [0, TOP + 3.59, 0]);
	// A giant cup says what the place is before any word does.
	cover.rod(card.white, 0.95, 1.7, [1.9, TOP + 3.7, 0.9], 1.3, 30, { foot: 0.86 });
	cover.rod('#6b4630', 1.16, 0.04, [1.9, TOP + 5.3, 0.9], 1.16, 30);
	cover.add(new T.TorusGeometry(0.5, 0.13, 10, 24), card.white, [3.2, TOP + 4.6, 0.9]);
	cover.rod(card.white, 1.9, 0.14, [1.9, TOP + 3.58, 0.9], 2, 34);
	cover.box(card.deep, [1.8, 0.7, 1.4], [-2.3, TOP + 3.6, -1.6], 0.06);
	const roof = cover.mesh(material);

	const room = new Kit();
	room.bit(wood.light, [8, 0.1, 7.2], [0, TOP, 0]);
	for (let i = 0; i < 10; i++) room.bit('#cfab77', [0.03, 0.012, 7.1], [-3.7 + i * 0.82, y, 0]);
	room.box(card.white, [8.04, 3.2, 0.22], [0, TOP, -3.54], 0.03, { foot: 0.86 });
	room.box(card.bone, [0.22, 3.2, 7.2], [-3.92, TOP, 0], 0.03, { foot: 0.86 });
	room.box(card.deep, [8, 0.5, 0.2], [0, TOP, 3.54], 0.03);
	room.box(card.deep, [0.2, 0.5, 4.2], [3.94, TOP, -1.46], 0.03);
	for (const [a, b] of [[3.94, 3.54], [3.94, 0.7]]) room.bit(ink, [0.14, 3.2, 0.14], [a, TOP, b]);
	// Counter, coffee machine and till.
	room.box(card.deep, [4.6, 1.05, 0.95], [-1.2, y, -1.6], 0.08);
	for (let i = 0; i < 11; i++) room.bit(wood.mid, [0.1, 0.85, 0.05], [-3.2 + i * 0.4, y + 0.1, -1.1]);
	room.box(card.white, [4.9, 0.13, 1.2], [-1.2, y + 1.05, -1.6], 0.05);
	room.box(ink, [1.15, 0.75, 0.65], [-2.8, y + 1.18, -1.75], 0.1);
	room.box('#cfd5c0', [0.95, 0.08, 0.5], [-2.8, y + 1.93, -1.75], 0.03);
	room.box(ink, [0.62, 0.5, 0.08], [0.72, y + 1.2, -1.55], 0.03, { tilt: -0.3 });
	room.bit(lime, [0.5, 0.34, 0.02], [0.72, y + 1.28, -1.49], { tilt: -0.3 });
	for (let r = 0; r < 2; r++) {
		room.bit(wood.mid, [3.3, 0.09, 0.42], [-2.1, y + 1.65 + r * 0.72, -3.24]);
		for (let i = 0; i < 8; i++) room.box([card.white, card.deep, lime, coral][(i * 3 + r) % 4], [0.24, 0.28 + (i % 3) * 0.09, 0.24], [-3.5 + i * 0.4, y + 1.74 + r * 0.72, -3.24], 0.03);
	}
	// The loyalty card also hangs on the wall. Its stamps are drawn below.
	room.box('#fff6e6', [3.4, 1.95, 0.1], [2, y + 0.95, -3.36], 0.08);
	room.bit(ink, [1.5, 0.14, 0.02], [1.25, y + 2.58, -3.3]);
	for (const [x, z] of [[1.5, 1.6], [-1.9, 1.9]]) {
		room.rod(card.white, 0.6, 0.08, [x, y + 0.75, z], 0.6, 24);
		room.rod(ink, 0.06, 0.75, [x, y, z], 0.06, 8);
		for (const s of [-0.95, 0.95]) room.rod(coral, 0.24, 0.5, [x + s, y, z], 0.27, 16);
	}
	person(room, ink, -0.2, -2.45, y);
	person(room, lime, 0.7, -0.5, y);
	person(room, '#8f6ae6', 2.45, 1.6, y + 0.3);
	person(room, card.white, -1.9, 2.85, y + 0.3);
	const inside = new T.Group().add(room.mesh(material));

	// What each offer puts on the counter, a little larger than life so it reads from the street.
	const bun = new T.SphereGeometry(0.24, 16, 12);
	const cup = (kit: Kit, x: number) => {
		kit.rod(card.white, 0.27, 0.04, [x, 0, 0], 0.29, 20);
		kit.rod(card.white, 0.16, 0.3, [x, 0.04, 0], 0.22, 18);
		kit.rod('#6b4630', 0.19, 0.02, [x, 0.32, 0], 0.19, 18);
	};
	const trays = [
		(kit: Kit) => {
			cup(kit, -0.45);
			kit.rod(card.white, 0.46, 0.05, [0.42, 0, 0], 0.5, 24);
			kit.add(bun, '#d59a55', [0.42, 0.13, 0], { scale: [1.3, 0.45, 1.1] });
			kit.box('#7fa45c', [0.6, 0.06, 0.5], [0.42, 0.18, 0], 0.03);
			kit.add(bun, '#d59a55', [0.42, 0.3, 0], { scale: [1.3, 0.7, 1.1] });
		},
		(kit: Kit) => {
			cup(kit, -0.4);
			cup(kit, 0.4);
		},
		(kit: Kit) => {
			kit.rod(card.white, 0.5, 0.05, [-0.4, 0, 0], 0.56, 24);
			kit.add(crown, '#7fa45c', [-0.58, 0.16, 0.05], { scale: [0.2, 0.14, 0.2] });
			kit.add(bun, '#f6e6b8', [-0.25, 0.13, -0.14], { scale: [0.8, 0.5, 0.7] });
			kit.box('#a55c3b', [0.34, 0.12, 0.24], [-0.24, 0.06, 0.2], 0.05);
			kit.rod(card.white, 0.3, 0.05, [0.55, 0, 0], 0.34, 20);
			kit.box('#f3d9c6', [0.3, 0.2, 0.3], [0.55, 0.05, 0], 0.05);
			kit.add(bun, coral, [0.55, 0.3, 0], { scale: [0.34, 0.34, 0.34] });
		},
	].map((fill) => {
		const kit = new Kit();
		fill(kit);
		const mesh = kit.mesh(material);
		mesh.position.set(-0.95, y + 1.18, -1.42);
		inside.add(mesh);
		return mesh;
	});

	const stamps = new T.InstancedMesh(new T.CylinderGeometry(0.2, 0.2, 0.05, 24).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ roughness: 0.9 }), 12);
	stamps.frustumCulled = false;
	inside.add(stamps);
	const place = new T.Matrix4();
	const paint = new T.Color();

	group.add(shell, roof, inside);
	return {
		group,
		shell,
		roof,
		trays,
		/** `open` lifts the roof and sinks the walls; `away` takes the roof out of the picture. */
		setOpen(open: number, away: number) {
			inside.visible = open > 0.001;
			shell.visible = open < 0.6;
			shell.scale.y *= Math.max(0.001, 1 - open / 0.6);
			roof.position.set(-1.2 * open, open * 5.2 + away * 26, -1.2 * open);
			roof.visible = away < 0.98;
		},
		setCard(total: number, done: number) {
			const row = Math.ceil(total / 2);
			for (let i = 0; i < 12; i++) {
				const at = i % row;
				place.makeTranslation(2 + (at - (row - 1) / 2) * 0.54, y + 2.12 - Math.floor(i / row) * 0.62, -3.29);
				stamps.setMatrixAt(i, i < total ? place : place.makeScale(0, 0, 0));
				stamps.setColorAt(i, paint.set(i === total - 1 ? (i < done ? '#a9ca44' : ink) : i < done ? coral : '#ead9c0'));
			}
			stamps.instanceMatrix.needsUpdate = true;
			stamps.instanceColor!.needsUpdate = true;
		},
	};
}

/** Charging bay: totem with a paper slot, car, cable and one column of points for each program. */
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

	bolt.position.set(totem.x + 0.1, 0, totem.z + 0.1);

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

	const peg = new T.LatheGeometry([[0, 0], [coins.radius - 0.03, 0], [coins.radius, 0.03], [coins.radius, coins.height - 0.05], [coins.radius - 0.03, coins.height - 0.015], [0, coins.height - 0.015]].map(([x, y]) => new T.Vector2(x, y)), 40);
	const total = coins.columns.reduce((n, c) => n + c.coins, 0);
	const pins = new T.InstancedMesh(peg, new T.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.32, clearcoat: 0.45, clearcoatRoughness: 0.3 }), total);
	pins.castShadow = pins.receiveShadow = true;
	pins.frustumCulled = false;
	/** Every coin of the two columns: which program it belongs to and its place in the pile. */
	const pile = coins.columns.flatMap((c) => Array.from({ length: c.coins }, (_, i) => ({ side: c.side, i, x: c.x, z: c.z })));
	const paint = new T.Color();
	pile.forEach(({ side, i }, n) => pins.setColorAt(n, paint.set(side === 'general' ? (i % 2 ? '#d3ea72' : '#b9d455') : i % 2 ? '#8a63e0' : '#7148c4')));

	group.add(plinth, bolt, car, cord, pins);
	return {
		group,
		bolt,
		car,
		pins,
		pile,
		parked: null as T.Mesh | null,
		/** Top left corner of the printed paper and its width, on the face of the totem. */
		paper: { x: totem.x - 0.85, y: TOP + 3.05, z: face + 0.03, w: 1.7 },
		setCord(t: number) {
			cord.visible = t > 0.01;
			cord.geometry.setDrawRange(0, Math.floor((cordEnd * t) / 48) * 48);
		},
		furnish(ground: Kit) {
			ground.plate(card.deep, [6.9, 0.34, 6.9], [3.35, TOP + 0.02, 1.5], 0.35);
			// The place of each program, also visible while its column is empty.
			for (const { x, z, side } of coins.columns) {
				ground.rod(side === 'general' ? '#d3ea72' : '#8a63e0', coins.radius + 0.28, 0.05, [x, TOP + 0.35, z], coins.radius + 0.28, 48);
				ground.rod('#1f3d34', coins.radius + 0.14, 0.06, [x, TOP + 0.35, z], coins.radius + 0.14, 48);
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
