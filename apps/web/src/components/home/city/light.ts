import * as T from 'three';

const mix = T.MathUtils.lerp;
const between = (light: T.Light, day: string, night: string, n: number) => light.color.set(day).lerp(new T.Color(night), n);

/** Sun and sky of the model. `night` goes from 0 to 1. */
export function createLight() {
	const sun = new T.DirectionalLight('#fff3da', 2.5);
	sun.castShadow = true;
	const sky = new T.HemisphereLight('#f6fbff', '#c9cfa9', 1.5);
	const ground = new T.Color();
	return {
		sun,
		all: [sun, sun.target, sky],
		night(n: number) {
			between(sun, '#fff3da', '#9cc4e6', n);
			sun.intensity = mix(2.5, 0.95, n);
			between(sky, '#f6fbff', '#7fb0c4', n);
			sky.groundColor.set('#c9cfa9').lerp(ground.set('#27463c'), n);
			sky.intensity = mix(1.5, 0.78, n);
		},
	};
}

/** Lets the painted pieces give their own light at night. Returns the switch. */
export function wireNight(gloss: T.MeshPhysicalMaterial, matte: T.MeshStandardMaterial) {
	const uNight = { value: 0 };
	const shine = gloss.envMapIntensity;
	for (const material of [gloss, matte])
		material.onBeforeCompile = (shader) => {
			shader.uniforms.uNight = uNight;
			shader.vertexShader = shader.vertexShader
				.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;')
				.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
			shader.fragmentShader = shader.fragmentShader
				.replace('#include <common>', '#include <common>\nuniform float uNight; varying float vGlow;')
				.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow * uNight * vec3(1., .66, .26);');
		};
	return (n: number) => {
		uNight.value = n;
		gloss.envMapIntensity = mix(shine, 0.1, n);
	};
}

/** Soft round light, for the halo behind a bolt and the pool under it. */
export function glowTexture() {
	const c = document.createElement('canvas');
	c.width = c.height = 128;
	const g = c.getContext('2d')!;
	const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	for (const [at, a] of [[0, 1], [0.18, 0.62], [0.42, 0.22], [0.7, 0.06], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
	g.fillStyle = fade;
	g.fillRect(0, 0, 128, 128);
	return new T.CanvasTexture(c);
}
