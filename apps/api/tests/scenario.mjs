/** Runs a scenario beside the rules, over a disposable Postgres in memory. */
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createEngine } from '../engine/engine.mjs';
import { openPostgres } from '../../../tools/supabase/local.mjs';

/** The one connection of the memory database, lent to one at a time. */
export function shareDatabase(db) {
	let last = Promise.resolve();
	const count = { queries: 0 };
	return { count, connect: async () => {
		const before = last;
		let release;
		last = new Promise((resolve) => { release = resolve; });
		await before;
		return { query: (sql, values) => { count.queries++; return db.query(sql, values); }, release: () => release() };
	} };
}
export const memoryAccounts = () => ({
	create: async () => ({ uid: randomUUID(), undo: async () => {} }),
	change: async () => {},
});

export async function runScenario(scenario, { env } = {}) {
	const dir = mkdtempSync(join(tmpdir(), 'fh-rules-'));
	const doors = join(dir, 'doors.js');
	writeFileSync(doors, 'module.exports = { scenario: ($app) => $app.runInTransaction((app) => { (' + scenario + ')(app); return "ok"; }) };');
	const db = await openPostgres();
	const database = shareDatabase(db);
	const engine = await createEngine({ database, accounts: memoryAccounts(db), threads: 1, doors, env: { ...process.env, ...env } });
	try {
		const answer = await engine.run('scenario');
		if (answer.error) throw new Error(answer.error.detail || answer.error.message);
		return { queries: database.count.queries };
	} finally {
		await engine.close();
		await db.close();
		rmSync(dir, { recursive: true, force: true });
	}
}
