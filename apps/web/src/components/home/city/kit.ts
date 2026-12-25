import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];
type Fit = {
	/** Rotation around the vertical axis. */
	turn?: number;
	tilt?: number;
	scale?: V3;
	/** Brightness at the foot of the piece. Fakes the soft occlusion of a real model. */
	foot?: number;
	/** Light the piece gives at night, from 0 to 1. */
	glow?: number;
};

const unit = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
const tone = new T.Color();

/** Lamps, shop windows and part of the glass panes are lit at night. */
const lamps: Record<string, number> = { '#fff3cf': 1, '#f3dfae': 0.85, '#a9cdb6': 0.4, '#5c7d6c': 0.6 };
export const panes = ['#48675b', '#5a7c6c', '#3a584c', '#6a8b79'];
const lights = (color: string, x: number, y: number, z: number) =>
	lamps[color] ?? (panes.includes(color) && Math.abs(Math.sin(x * 12.9 + y * 78.2 + z * 37.7) * 437.5) % 1 > 0.42 ? 0.7 : 0);

/** Glues many painted pieces into one mesh, so a detailed city costs a few draw calls. */
export class Kit {
	private parts: T.BufferGeometry[] = [];

	add(source: T.BufferGeometry, color: string, [x, y, z]: V3, { turn = 0, tilt = 0, scale = [1, 1, 1], foot = 1, glow = lights(color, x, y, z) }: Fit = {}) {
		const g = source.index ? source.toNonIndexed() : source.clone();
		g.deleteAttribute('uv');
		g.applyMatrix4(
			new T.Matrix4().compose(
				new T.Vector3(x, y, z),
				new T.Quaternion().setFromEuler(new T.Euler(tilt, turn, 0, 'YXZ')),
				new T.Vector3(...scale),
			),
		);
		g.computeBoundingBox();
		const { min, max } = g.boundingBox!;
		const { array, count } = g.attributes.position;
		const paint = new Float32Array(count * 3);
		tone.set(color);
		for (let i = 0; i < count; i++) {
			const up = (array[i * 3 + 1] - min.y) / (max.y - min.y || 1);
			const light = foot + (1 - foot) * Math.min(1, up * 1.6);
			paint.set([tone.r * light, tone.g * light, tone.b * light], i * 3);
		}
		g.setAttribute('color', new T.BufferAttribute(paint, 3));
		g.setAttribute('glow', new T.BufferAttribute(new Float32Array(count).fill(glow), 1));
		this.parts.push(g);
		return this;
	}

	/** Sharp little pieces: windows, slats, stripes. `at` is the centre of the base. */
	bit(color: string, size: V3, at: V3, fit?: Fit) {
		return this.add(unit, color, at, { ...fit, scale: size });
	}

	/** Pieces with a softened edge that catches the light. */
	box(color: string, [w, h, d]: V3, at: V3, radius = 0.08, fit?: Fit) {
		return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, h / 2.01)).translate(0, h / 2, 0), color, at, fit);
	}

	rod(color: string, radius: number, height: number, at: V3, top = radius, sides = 14, fit?: Fit) {
		return this.add(new T.CylinderGeometry(top, radius, height, sides).translate(0, height / 2, 0), color, at, fit);
	}

	/** Flat plate with rounded corners: blocks, lawns, trays. */
	plate(color: string, [w, h, d]: V3, [x, y, z]: V3, radius = 1) {
		const s = new T.Shape();
		const a = w / 2;
		const b = d / 2;
		s.moveTo(-a + radius, -b);
		s.lineTo(a - radius, -b);
		s.absarc(a - radius, -b + radius, radius, -Math.PI / 2, 0, false);
		s.lineTo(a, b - radius);
		s.absarc(a - radius, b - radius, radius, 0, Math.PI / 2, false);
		s.lineTo(-a + radius, b);
		s.absarc(-a + radius, b - radius, radius, Math.PI / 2, Math.PI, false);
		s.lineTo(-a, -b + radius);
		s.absarc(-a + radius, -b + radius, radius, Math.PI, Math.PI * 1.5, false);
		const edge = Math.min(0.05, h / 3);
		const g = new T.ExtrudeGeometry(s, {
			depth: h - edge,
			bevelThickness: edge,
			bevelSize: edge,
			bevelOffset: -edge,
			bevelSegments: 2,
			curveSegments: 6,
		}).rotateX(-Math.PI / 2);
		return this.add(g, color, [x, y, z]);
	}

	mesh(material: T.Material, cast = true) {
		const merged = mergeGeometries(this.parts);
		for (const g of this.parts) g.dispose();
		this.parts = [];
		const mesh = new T.Mesh(merged, material);
		mesh.castShadow = cast;
		mesh.receiveShadow = true;
		return mesh;
	}
}
