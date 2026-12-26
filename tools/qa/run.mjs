import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pocketBase = join(root, 'apps', 'pocketbase');
const binary = resolve(process.env.POCKETBASE_BIN || join(pocketBase, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase'));
const evidence = join(root, '.cache', 'qa-results');
const host = '127.0.0.1';
const children = [];

function freePort() {
	return new Promise((resolvePort, reject) => {
		const probe = createServer();
		probe.once('error', reject);
		probe.listen(0, host, () => {
			const { port } = probe.address();
			probe.close((error) => error ? reject(error) : resolvePort(port));
		});
	});
}

function start(command, args, options) {
	const child = spawn(command, args, { windowsHide: true, ...options });
	const result = new Promise((finish) => {
		child.once('error', (error) => finish({ error }));
		child.once('close', (code, signal) => finish({ code, signal }));
	});
	children.push({ child, result });
	return { child, result };
}

async function waitFor(url, service) {
	const deadline = Date.now() + 30_000;
	while (Date.now() < deadline && service.child.exitCode === null) {
		try {
			if ((await fetch(url, { signal: AbortSignal.timeout(800) })).ok) return;
		} catch { /* Service may still be starting. */ }
		await delay(200);
	}
	throw Error('Serviço de homologação indisponível em ' + url);
}

async function run() {
	if (!existsSync(binary)) throw Error('Instale o PocketBase da homologação ou defina POCKETBASE_BIN.');
	if (!existsSync(join(root, 'dist', 'apps', 'web', 'server', 'index.js'))) throw Error('Compile a aplicação com npm run build.');

	const data = mkdtempSync(join(tmpdir(), 'flashub-qa-'));
	mkdirSync(evidence, { recursive: true });
	const migrations = join(data, 'pb_migrations');
	for (const source of ['pb_migrations', 'pb_migrations_pending']) if (existsSync(join(pocketBase, source))) cpSync(join(pocketBase, source), migrations, { recursive: true });
	const bootstrap = {
		PB_SUPERUSER_EMAIL: 'qa-root@example.invalid',
		PB_SUPERUSER_PASSWORD: randomBytes(24).toString('hex'),
	};
	const minimalEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
		/^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(key),
	));
	try {
		const apiPort = await freePort();
		const api = 'http://' + host + ':' + apiPort;
		const database = start(binary, [
			'serve', '--http=' + host + ':' + apiPort, '--dir=' + data,
			'--migrationsDir=' + migrations,
			'--hooksDir=' + join(pocketBase, 'pb_hooks'), '--hooksWatch=false', '--automigrate=false',
		], { cwd: data, env: { ...minimalEnv, ...bootstrap, FLASHUB_LOG_TARGET: 'database', FLASHUB_KEYS_SECRET: randomBytes(16).toString('hex'), FLASHUB_OCPI_LOCAL: '1', FLASHUB_OCPI_URL: api }, stdio: 'inherit' });
		await waitFor(api + '/api/health', database);

		const webPort = await freePort();
		const web = 'http://' + host + ':' + webPort;
		const app = start(process.execPath, ['server.ts'], {
			cwd: join(root, 'apps', 'web'), stdio: 'inherit',
			env: { ...minimalEnv, NODE_ENV: 'production', HOST: host, PORT: String(webPort), POCKETBASE_URL: api },
		});
		await waitFor(web + '/hcgi/platform/api/health', app);
		console.log('PREPARAÇÃO OK · banco descartável e build conectados');

		const scenarios = start(process.execPath, [join(root, 'tools', 'qa', 'scenarios.mjs')], {
			cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
			env: { ...minimalEnv, ...bootstrap, QA_EVIDENCE_DIR: evidence, QA_WEB: web, QA_NETWORK_PORT: String(await freePort()),
				QA_CHROME_CHANNEL: process.env.QA_CHROME_CHANNEL, PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH },
		});
		let log = '';
		for (const [source, destination] of [[scenarios.child.stdout, process.stdout], [scenarios.child.stderr, process.stderr]]) {
			source.on('data', (chunk) => { destination.write(chunk); log += chunk.toString(); });
		}
		const result = await scenarios.result;
		writeFileSync(join(evidence, 'cenarios.log'), log);
		if (result.code !== 0) {
			console.error('CENÁRIOS INTERROMPIDOS OU COM FALHAS');
			process.exitCode = 1;
		}
	} finally {
		for (const { child } of children) if (child.exitCode === null && child.signalCode === null) child.kill();
		await Promise.all(children.map(({ result }) => result));
		rmSync(data, { recursive: true, force: true, maxRetries: 4, retryDelay: 100 });
	}
}

try {
	await run();
} catch (error) {
	console.error('FALHA NA PREPARAÇÃO · ' + error.message);
	process.exitCode = 1;
}
