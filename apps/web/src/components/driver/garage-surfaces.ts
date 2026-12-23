import * as T from 'three';
import { finish, surfaceUrl } from './finishes';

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
	mobile: boolean,
	refresh: () => void,
) {
	const loader = new T.TextureLoader();
	let revision = 0;
	let active: T.Texture[] = [];
	async function load(name: string, channel: string) {
		const map = await loader.loadAsync(surfaceUrl(name, channel));
		if (channel === 'base') map.colorSpace = T.SRGBColorSpace;
		map.wrapS = map.wrapT = T.RepeatWrapping;
		map.anisotropy = mobile ? 1 : 4;
		return map;
	}
	function release() {
		active.forEach((t) => t.dispose());
		active = [];
	}
	async function apply(design: string, tint: string) {
		const id = ++revision;
		const [ground, back] = finish(design);
		const channels = mobile ? ['base', 'normal'] : ['base', 'normal', 'rough'];
		const result = await Promise.allSettled([ground, back].flatMap((name) => channels.map((c) => load(name, c))));
		const maps = result.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
		if (id !== revision || maps.length !== result.length) {
			maps.forEach((t) => t.dispose());
			return false;
		}
		release();
		active = maps;
		[floor, wall].forEach((m, i) => {
			const start = i * channels.length;
			m.map = maps[start];
			m.normalMap = maps[start + 1];
			m.roughnessMap = mobile ? null : maps[start + 2];
			m.normalScale.setScalar(i ? 0.65 : 0.36);
			m.color.set(tint).multiplyScalar(i ? 0.56 : 0.68);
			m.roughness = i ? (mobile ? 0.78 : 0.92) : mobile ? 0.43 : 0.64;
			m.metalness = i ? 0.035 : 0.09;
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
