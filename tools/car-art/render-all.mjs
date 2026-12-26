/**
 * Renders the ranking art of every car with a real model, in every factory colour.
 *   node tools/car-art/render-all.mjs [part of the name]
 * Needs Blender (BLENDER_EXE). Models that forbid commercial use stay in local-previews, out of git and of the site.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { paints } from '../../apps/web/src/lib/vehicle-colors.ts';

const web = fileURLToPath(new URL('../../apps/web/', import.meta.url));
const script = fileURLToPath(new URL('./render.py', import.meta.url));
const blender = process.env.BLENDER_EXE || 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const shipped = join(web, 'public/vehicles/art');
const local = join(web, 'local-previews/art');
const jobs = [
	['', '', '', shipped],
	['BYD Dolphin Mini', 'public/vehicles/byd/dolphin-mini.glb', 'BodyPaint', shipped],
	['BYD Song Pro', 'public/vehicles/byd/song-pro.glb', 'BodyPaint', shipped],
	['BYD Song Plus', 'public/vehicles/byd/song-plus.glb', 'BodyPaint', shipped],
	['GWM Ora 03', 'public/vehicles/gwm/ora-03.glb', 'BodyPaint', shipped],
	['GWM Haval H6', 'public/vehicles/gwm/haval-h6.glb', 'BodyPaint', shipped],
	['BYD Dolphin', 'local-previews/dolphin.glb', 'CarPaint_1|PCrPaint_2', local],
	['BYD Seal', 'local-previews/seal.glb', 'Car_Paint', local],
	['BYD King', 'local-previews/king.glb', 'CarPaint', local],
	['BYD Atto 2', 'local-previews/atto-2.glb', 'Atto2phong1SG1', local],
	['BYD Song Plus', 'local-previews/song-plus.glb', 'CarPaint', local],
];
for (const [car, file, paint, out] of jobs) {
	if (!car.includes(process.argv[2] ?? '') || (file && !existsSync(join(web, file)))) continue;
	mkdirSync(out, { recursive: true });
	const colors = Object.values(paints[car]?.colors ?? {}).map((c) => c.slice(1));
	const args = ['--out', out, '--name', car ? car.toLowerCase().replaceAll(' ', '-') : 'garagem', '--samples', '96', '--scale', '80'];
	if (file) args.push('--glb', join(web, file), '--paint', paint, '--colors', colors.join(','));
	const run = spawnSync(blender, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', script, '--', ...args], { encoding: 'utf8' });
	console.log(car || 'Garagem vazia', colors.length || 1, run.status === 0 ? 'ok' : 'FALHOU ' + (run.stdout + run.stderr).slice(-600));
	if (run.status) process.exitCode = 1;
}
