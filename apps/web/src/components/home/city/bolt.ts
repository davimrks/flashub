import * as T from 'three';

/** Same outline as the flat bolt in energy-sculpture.tsx. */
function boltShape() {
	const x = (v: number) => (v - 212) / 200;
	const y = (v: number) => (197 - v) / 200;
	const s = new T.Shape();
	s.moveTo(x(258), y(20));
	s.quadraticCurveTo(x(271), y(10), x(268), y(30));
	s.lineTo(x(239), y(152));
	s.lineTo(x(357), y(146));
	s.quadraticCurveTo(x(385), y(146), x(365), y(169));
	s.lineTo(x(163), y(371));
	s.quadraticCurveTo(x(148), y(384), x(153), y(362));
	s.lineTo(x(190), y(234));
	s.lineTo(x(68), y(240));
	s.quadraticCurveTo(x(44), y(240), x(58), y(220));
	return s;
}

const depth = 0.8;
export const BOLT_HEIGHT = 1.86;

/** Layered glass that fills with the simulated charge. */
export function createBolt() {
	const uniforms = { uLevel: { value: 0 }, uClock: { value: 0 } };
	const geometry = new T.ExtrudeGeometry(boltShape(), {
		depth,
		bevelThickness: 0.035,
		bevelSize: 0.035,
		bevelSegments: 4,
		curveSegments: 10,
	}).translate(0, 0, -depth / 2);
	const material = new T.ShaderMaterial({
		uniforms,
		vertexShader: `varying vec3 vLocal, vN, vFace, vView;
			void main() {
				vLocal = position; vFace = normal; vN = normalize(normalMatrix * normal);
				vec4 mv = modelViewMatrix * vec4(position, 1.); vView = normalize(-mv.xyz);
				gl_Position = projectionMatrix * mv;
			}`,
		fragmentShader: `uniform float uLevel, uClock; varying vec3 vLocal, vN, vFace, vView;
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
				gl_FragColor = vec4(c, 1.);
			}`,
	});
	return { mesh: new T.Mesh(geometry, material), uniforms };
}
