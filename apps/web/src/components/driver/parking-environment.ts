import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js';
import * as T from 'three';

const AISLE_ROTATION = 1.89;
const PROBE_HEIGHT = 1.65;
const PROBE_DISTANCE = 7.9;

// Project the photographed concrete floor onto the parking bay. Rotating the
// reflection probe with the background keeps ceiling strips aligned on the paint.
export function loadParkingEnvironment(scene: T.Scene, fallbackFloor: T.Mesh, schedule: () => void) {
	let disposed = false;
	let panorama: GroundedSkybox | undefined;
	let lightProbe: T.Texture | undefined;
	// The CC0 panorama is bundled locally. A failed load leaves the studio lights available.
	new HDRLoader().load(
		'/garage/parking_garage_2k.hdr',
		(texture) => {
			if (disposed) {
				texture.dispose();
				return;
			}
			texture.mapping = T.EquirectangularReflectionMapping;
			lightProbe = texture;
			scene.environment = texture;
			scene.environmentIntensity = 1.25;
			panorama = new GroundedSkybox(texture, PROBE_HEIGHT, 35, 96);
			panorama.position.set(0, PROBE_HEIGHT, PROBE_DISTANCE);
			panorama.rotation.y = AISLE_ROTATION;
			scene.environmentRotation.y = AISLE_ROTATION;
			scene.add(panorama);
			fallbackFloor.visible = false;
			schedule();
		},
		undefined,
		() => {
			if (!disposed) console.warn('Panorama indisponível. Mantida a iluminação de estúdio.');
		},
	);

	return () => {
		disposed = true;
		if (panorama) {
			scene.remove(panorama);
			panorama.geometry.dispose();
			(panorama.material as T.Material).dispose();
		}
		lightProbe?.dispose();
	};
}
