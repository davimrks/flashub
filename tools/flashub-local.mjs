import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const host = '127.0.0.1';
const folder = join(root, '.cache');
mkdirSync(folder, { recursive: true });
function log(message) {
  appendFileSync(join(folder, 'flashub-health.log'), new Date().toISOString() + ' ' + message + '\n');
}

// Only relaunch when the port is free. Never terminate an unrelated listener.
async function available(port) {
  return new Promise(resolve => {
    const server = createServer();
    server.once('error', () => resolve(false));
    server.listen(port, host, () => server.close(() => resolve(true)));
  });
}

const web = { dir: 'web', port: 13001, path: '/login', exe: process.execPath,
  args: ['--conditions=development', '--env-file-if-exists=.env', 'server.ts'] };

async function check(service) {
  const { port, dir, exe, args, path } = service;
  try {
    const response = await fetch('http://' + host + ':' + port + path, { signal: AbortSignal.timeout(8000) });
    await response.body?.cancel();
    if (response.ok) {
      if (!service.ready) log(dir + ' ready');
      service.ready = true;
      return true;
    }
  } catch { /* Offline or starting. */ }
  if (service.ready) log(dir + ' unavailable');
  service.ready = false;
  if (service.child || !(await available(port))) return false;
  if (!existsSync(join(root, 'apps/web/.env'))) {
    throw new Error('apps/web/.env missing');
  }
  log(dir + ' starting');
  service.child = spawn(exe, args, {
    cwd: join(root, 'apps', dir), windowsHide: true, stdio: 'ignore',
    env: { ...process.env, NODE_ENV: 'development', HOST: host, PORT: '13001' },
  });
  service.child.once('error', e => log(dir + ' ' + e.code));
  service.child.once('close', code => {
    service.child = null;
    log(dir + ' exit ' + code);
  });
  return false;
}

for (;;) {
  try {
    await delay(await check(web) ? 20000 : 4000);
  } catch (e) {
    log(e.code || e.name);
    await delay(30000);
  }
}
