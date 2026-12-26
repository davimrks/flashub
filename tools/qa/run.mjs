import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { startSupabase } from '../supabase/stand-in.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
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
	mkdirSync(evidence, { recursive: true });
	const minimalEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
		/^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(key),
	));
	const supabase = await startSupabase();
	try {
		const webPort = await freePort();
		const mailPort = await freePort();
		const web = 'http://' + host + ':' + webPort;
		const app = start(process.execPath, ['server.ts'], {
			cwd: join(root, 'apps', 'web'), stdio: 'inherit',
			env: { ...minimalEnv, ...supabase.env, NODE_ENV: 'production', HOST: host, PORT: String(webPort), FLASHUB_APP_URL: web, FLASHUB_KEYS_SECRET: randomBytes(16).toString('hex'), FLASHUB_OCPI_LOCAL: '1', FLASHUB_OCPI_URL: web,
				BUILDER_MAILER_API_URL: 'http://' + host + ':' + mailPort, BUILDER_MAILER_API_KEY: 'qa', BUILDER_MAILER_SENDER_ADDRESS: 'qa@example.invalid' },
		});
		await waitFor(web + '/api/health', app);
		console.log('PREPARAÇÃO OK · base descartável e build conectados');

		const scenarios = start(process.execPath, [join(root, 'tools', 'qa', 'scenarios.mjs')], {
			cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
			env: { ...minimalEnv, ...supabase.env, QA_EVIDENCE_DIR: evidence, QA_WEB: web, QA_NETWORK_PORT: String(await freePort()), QA_MAIL_PORT: String(mailPort), QA_ONLY: process.env.QA_ONLY || '',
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
		await supabase.close();
	}
}

try {
	await run();
} catch (error) {
	console.error('FALHA NA PREPARAÇÃO · ' + error.message);
	process.exitCode = 1;
}
