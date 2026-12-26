/** Cars drawn from models that may go to the public site. */
const shipped = ['BYD Dolphin Mini', 'BYD Song Pro', 'BYD Song Plus', 'GWM Ora 03', 'GWM Haval H6'];
/** Cars whose models forbid commercial use: only a server on this computer has their pictures. */
const local = ['BYD Song Plus', 'BYD Seal', 'BYD Dolphin', 'BYD King', 'BYD Atto 2'];

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const far = (a: string, b: string) => rgb(a).reduce((sum, v, i) => sum + (v - rgb(b)[i]) ** 2, 0);

/** Pictures of a car made by tools/car-art, the best first. An older paint uses the closest one of today. */
export function artOf(name: string, color: string, colors: Record<string, string> | undefined, here: boolean): string[] {
	const options = Object.values(colors ?? {});
	if (!options.length) return [];
	const paint = /^#[0-9a-f]{6}$/i.test(color) ? options.reduce((best, c) => (far(c, color) < far(best, color) ? c : best)) : options[0];
	const file = '/' + name.toLowerCase().replaceAll(' ', '-') + '-' + paint.slice(1) + '.webp';
	return [here && local.includes(name) && '/local-previews/art' + file, shipped.includes(name) && '/vehicles/art' + file].filter((url) => typeof url === 'string');
}
