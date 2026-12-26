/**
 * Full access to a test base, to prepare and look at any table. It goes through the same rules engine as the server,
 * with extra doors that only the tests have. Never open it over the real project.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { randomInt } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createEngine } from '../../apps/api/engine/engine.mjs';
import { createPool } from '../../apps/api/index.mjs';
import { createAccounts, createFiles } from '../../apps/api/outside.mjs';

const columns = JSON.parse(readFileSync(new URL('../../apps/web/src/lib/tables.json', import.meta.url), 'utf8'));
const doors = fileURLToPath(new URL('../../apps/api/tests/doors.js', import.meta.url));

export async function openDesk(env) {
	if (!['127.0.0.1', 'localhost'].includes(new URL(env.SUPABASE_URL).hostname)) throw new Error('Esta ferramenta só abre bases de teste, neste computador.');
	const pool = createPool(env.SUPABASE_DB_URL, { size: 2 });
	const outside = { url: env.SUPABASE_URL, secret: env.SUPABASE_SECRET_KEY, log: () => {} };
	const files = createFiles(outside);
	const engine = await createEngine({ database: pool, accounts: createAccounts(outside), threads: 1, doors, env: { ...process.env, ...env } });
	const run = async (door, input) => {
		const answer = await engine.run(door, input);
		if (answer.error) throw new Error(door + ' ' + (input.table || '') + ': ' + answer.error.message);
		return answer.value;
	};
	/** A file goes to its shelf and the row keeps the name. */
	const settle = async (table, id, data) => {
		const row = { ...data };
		for (const [name, value] of Object.entries(data)) if (value instanceof Blob) [row[name]] = await files.keep(table, id, [new File([value], 'teste.png', { type: value.type })]);
		return row;
	};
	return {
		async save(table, data) {
			const id = data.id || Array.from({ length: 15 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[randomInt(36)]).join('');
			return run('test_save', { table, data: { id, ...await settle(table, id, data) } });
		},
		patch: async (table, id, data) => run('test_patch', { table, id, data: await settle(table, id, data) }),
		list: (table, filter = '') => run('test_list', { table, filter }),
		remove: (table, id) => run('test_remove', { table, id }),
		async signIn(email, password) {
			const { data, error } = await createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }).auth.signInWithPassword({ email, password });
			if (error) throw new Error('Entrar como ' + email + ': ' + error.message);
			return data.session;
		},
		/** What the browser of somebody reads. */
		async rows(table, token) {
			const select = Object.keys(columns[table]).join(',');
			const response = await fetch(env.SUPABASE_URL + '/rest/v1/' + table + '?order=created&select=' + select, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, authorization: 'Bearer ' + token } });
			const rows = await response.json();
			if (!response.ok) throw new Error(table + ': ' + response.status + ' ' + rows.message);
			return rows;
		},
		async close() { await engine.close(); await pool.end(); },
	};
}
