import * as T from 'three';
import { finish, gateMap, surfaceUrl } from './finishes';

// Project after transforming the geometry so adjacent slabs share a continuous grain.
export function projectSurface(geometry: T.BufferGeometry, floor: boolean) {
	const { position, normal } = geometry.attributes;
	const uv = new T.BufferAttribute(new Float32Array(position.count * 2), 2);
	for (let i = 0; i < position.count; i++) {
		const x = position.getX(i),
			y = position.getY(i),
			z = position.getZ(i);
		const side = Math.abs(normal.getX(i)) > 0.5;
		uv.setXY(i, (side ? -z : x) / 3.2, (floor ? -z : y) / 3.2);
	}
	geometry.setAttribute('uv', uv);
}

export function garageSurfaces(
	floor: T.MeshStandardMaterial,
	wall: T.MeshStandardMaterial,
	gate: T.MeshStandardMaterial,
	mobile: boolean,
	refresh: () => void,
) {
	const loader = new T.TextureLoader();
	let revision = 0;
	let active = new Map<string, T.Texture>();
	async function load(name: string, channel: string) {
		const map = await loader.loadAsync(surfaceUrl(name, channel));
		if (channel === 'base') map.colorSpace = T.SRGBColorSpace;
		map.wrapS = map.wrapT = T.RepeatWrapping;
		map.anisotropy = mobile ? 1 : 4;
		return map;
	}
	function release() {
		active.forEach((t) => t.dispose());
		active.clear();
	}
	async function apply(design: string, tint: string, door: string, coat: string) {
		const id = ++revision;
		const [ground, back] = finish(design);
		const names = [ground, back, gateMap(door)];
		const channels = mobile ? ['base', 'normal'] : ['base', 'normal', 'rough'];
		const next = new Map<string, T.Texture>();
		const fresh: T.Texture[] = [];
		const jobs = Array.from(new Set(names.filter(Boolean))).flatMap((name) =>
			channels.map(async (c) => {
				const key = name + c;
				let texture = active.get(key);
				if (!texture) {
					texture = await load(name, c);
					fresh.push(texture);
				}
				next.set(key, texture);
			}),
		);
		const results = await Promise.allSettled(jobs);
		if (id !== revision || results.some((r) => r.status === 'rejected')) {
			fresh.forEach((t) => t.dispose());
			return false;
		}
		active.forEach((t, k) => {
			if (!next.has(k)) t.dispose();
		});
		active = next;
		[floor, wall, gate].forEach((m, i) => {
			const name = names[i];
			m.map = active.get(name + 'base') ?? null;
			m.normalMap = active.get(name + 'normal') ?? null;
			m.roughnessMap = active.get(name + 'rough') ?? null;
			m.normalScale.setScalar([0.36, 0.65, 0.42][i]);
			if (name) {
				m.color.set(i === 2 ? coat : tint).multiplyScalar([0.68, 0.56, 0.9][i]);
				m.roughness = i === 0 ? (mobile ? 0.43 : 0.64) : mobile ? 0.78 : 0.92;
				m.metalness = i === 0 ? 0.09 : 0.035;
			} else {
				m.color.set(['#283135', '#243133', '#384549'][i]);
				m.roughness = [0.47, 0.72, 0.39][i];
				m.metalness = [0.23, 0.04, 0.48][i];
			}
			m.needsUpdate = true;
		});
		refresh();
		return true;
	}
	return {
		apply,
		dispose() {
			revision++;
			release();
		},
	};
}
