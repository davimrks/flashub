import * as T from 'three';
import { boltPath } from './bolt-path';

/** The bolt of the logo, read from its flat outline. */
function boltShape() {
	const n = (boltPath.match(/-?[\d.]+/g) ?? []).map(Number);
	const at = (i: number) => [(n[i] - 214.5) / 200, (197 - n[i + 1]) / 200] as const;
	const s = new T.Shape();
	// Each corner is a straight line to its start and an arc: x y, then rx ry 0 0 sweep x y.
	for (let i = 0; i < n.length; i += 9) {
		const [x1, y1] = at(i);
		const [x2, y2] = at(i + 7);
		const r = n[i + 2] / 200;
		const side = n[i + 6] ? 1 : -1;
		const chord = Math.hypot(x2 - x1, y2 - y1);
		const rise = Math.sqrt(Math.max(0, r * r - chord ** 2 / 4)) / chord;
		const cx = (x1 + x2) / 2 + side * rise * (y2 - y1);
		const cy = (y1 + y2) / 2 - side * rise * (x2 - x1);
		if (i) s.lineTo(x1, y1);
		else s.moveTo(x1, y1);
		s.absarc(cx, cy, r, Math.atan2(y1 - cy, x1 - cx), Math.atan2(y2 - cy, x2 - cx), side > 0);
	}
	return s;
}

/** Colour of a lit bolt: the network of the story in violet, the other one in the green of the brand. */
export const tints = { mine: [0.56, 0.4, 0.93], other: [0.831, 0.933, 0.533] } as const;
const depth = 0.8;
export const BOLT_HEIGHT = 1.86;

/** Layered glass that fills with the simulated charge. `uLit` turns it into a lamp in the colour of its network and `uGauge` keeps the charge visible in it. */
export function createBolt() {
	const uniforms = { uLevel: { value: 0 }, uClock: { value: 0 }, uLit: { value: 0 }, uGauge: { value: 0 }, uTint: { value: new T.Vector3(...tints.other) } };
	const geometry = new T.ExtrudeGeometry(boltShape(), {
		depth,
		bevelThickness: 0.035,
		bevelSize: 0.035,
		bevelOffset: -0.035,
		bevelSegments: 4,
		curveSegments: 12,
	}).translate(0, 0, -depth / 2);
	const material = new T.ShaderMaterial({
		uniforms,
		// Drawn after the halo behind it.
		transparent: true,
		vertexShader: `varying vec3 vLocal, vN, vFace, vView;
			void main() {
				vLocal = position; vFace = normal; vN = normalize(normalMatrix * normal);
				vec4 mv = modelViewMatrix * vec4(position, 1.); vView = normalize(-mv.xyz);
				gl_Position = projectionMatrix * mv;
			}`,
		fragmentShader: `uniform float uLevel, uClock, uLit, uGauge; uniform vec3 uTint; varying vec3 vLocal, vN, vFace, vView;
			void main() {
				vec3 lime = vec3(.831, .933, .533), n = normalize(vN);
				float front = smoothstep(.9, .99, abs(vFace.z)), side = 1. - smoothstep(.05, .3, abs(vFace.z));
				float key = pow(max(dot(n, normalize(vec3(-.55, .8, .5))), 0.), 1.5), rim = pow(1. - max(dot(n, vView), 0.), 2.5);
				vec3 c = mix(vec3(.045, .105, .095), vec3(.17, .33, .2), key);
				c += side * (.5 + .5 * sin(vLocal.z * 150.)) * vec3(.17, .27, .13) * (.35 + key);
				float sweep = vLocal.x * .8 + vLocal.y * .6 - 2.6 * fract(uClock * .09) + 1.3;
				c += front * vec3(.24, .36, .2) * exp(-sweep * sweep * 26.) + lime * rim * .55 + (1. - front) * (1. - side) * lime * .75;
				float y = (vLocal.y + .94) / 1.86, surface = uLevel + .012 * sin(vLocal.x * 9. + uClock * 2.2);
				float filled = smoothstep(surface + .004, surface - .004, y), line = smoothstep(.34, .46, abs(fract(y * 34. - uClock * .22) - .5));
				c = mix(c, mix(vec3(.2, .4, .16), vec3(.9, 1., .62), line * .9), filled * front * (.35 + .65 * y / max(uLevel, .01)));
				c += front * vec3(.95, 1., .75) * exp(-abs(y - surface) * 130.) * step(.015, uLevel);
				vec3 lamp = mix(uTint * .56, mix(uTint, vec3(1.), .04 + .2 * y), front);
				lamp *= mix(1., mix(.62, 1., filled), uGauge * front);
				c = mix(c, lamp, uLit);
				gl_FragColor = vec4(c, 1.);
			}`,
	});
	return { mesh: new T.Mesh(geometry, material), uniforms };
}
