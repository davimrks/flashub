/** The tables go to an empty project and an old installation goes over them, whole. Run with the pb_data folder to use. */
import assert from 'node:assert/strict';
import { createPool } from '../../apps/api/index.mjs';
import { applyMigrations } from './apply.mjs';
import { copyInstallation, readInstallation } from './copy.mjs';
import { startSupabase } from './stand-in.mjs';

const [folder] = process.argv.slice(2);
const quiet = { log: () => {} };
const supabase = await startSupabase({ empty: true });
try {
	assert.equal(await applyMigrations(supabase.env.SUPABASE_DB_URL, quiet), 2);
	assert.equal(await applyMigrations(supabase.env.SUPABASE_DB_URL, quiet), 0, 'a second time changes nothing');
	if (folder) {
		const before = readInstallation(folder);
		const { lost, missing } = await copyInstallation(folder, supabase.env, quiet);
		assert.deepEqual(lost, []);
		const pool = createPool(supabase.env.SUPABASE_DB_URL, { size: 1 });
		const plain = (v) => v instanceof Date ? v.toISOString() : v && typeof v === 'object' ? JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort()) : x)) : v;
		let cells = 0;
		for (const [table, list] of before.rows) {
			const now = new Map((await pool.query('select * from public."' + table + '"')).rows.map((r) => [r.id, r]));
			// Older than the contests: the two that come with the platform stay.
			assert.equal(now.size, list.length + (table === 'ranking_prizes' && !before.rows.has('contest_entries') ? 2 : 0), table);
			if (table === 'user_achievements' && !before.rows.has('contest_entries')) for (const row of now.values()) assert(row.seen, 'an old unlock shown as news');
			for (const row of list) for (const [name, value] of Object.entries(row)) if (name !== 'auth_id') {
				const got = now.get(row.id)[name];
				const asked = got instanceof Date ? new Date(value) : got && typeof got === 'object' && typeof value === 'string' ? JSON.parse(value) : value;
				if (typeof got === 'string' && typeof value === 'string' && got !== value) assert.equal(JSON.stringify(got), value, table + '.' + name); else assert.deepEqual(plain(got), plain(asked), table + '.' + name);
				cells++;
			}
		}
		const { rows: [{ alone }] } = await pool.query('select count(*)::int alone from public.users where auth_id is null');
		assert.equal(alone, 0, 'everybody has an account');
		await pool.end();
		await assert.rejects(copyInstallation(folder, supabase.env, quiet), /já tem/, 'never over people');
		console.log('CÓPIA CONFERIDA · ' + before.people.length + ' contas, ' + cells + ' valores iguais, ' + before.files.length + ' arquivos, ' + missing.length + ' já ausentes');
	}
	console.log('OK');
} finally { await supabase.close(); }
