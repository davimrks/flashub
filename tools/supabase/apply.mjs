/**
 * Puts the tables, rules of reading and starting rows in the Supabase project of the `.env`. Only what is missing runs.
 * The history is kept where the Supabase command line keeps it, so both can be used.
 *
 *   npm run db
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from '../../apps/api/index.mjs';

const folder = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));

export async function applyMigrations(url, { ca, log = console.log } = {}) {
	const pool = createPool(url, { size: 1, ca });
	const client = await pool.connect();
	try {
		await client.query('create schema if not exists supabase_migrations');
		await client.query('create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)');
		const done = new Set((await client.query('select version from supabase_migrations.schema_migrations')).rows.map((r) => r.version));
		const files = readdirSync(folder).filter((f) => f.endsWith('.sql')).sort().filter((f) => !done.has(f.split('_')[0]));
		// A project with other things inside is not ours to change.
		if (!done.size) {
			const { rows } = await client.query("select tablename from pg_tables where schemaname = 'public' order by 1");
			if (rows.length) throw new Error('Este projeto já tem tabelas (' + rows.slice(0, 5).map((r) => r.tablename).join(', ') + (rows.length > 5 ? '…' : '') + '). Use um projeto vazio para o Flashub.');
		}
		for (const file of files) {
			const sql = readFileSync(join(folder, file), 'utf8');
			const [version, ...name] = basename(file, '.sql').split('_');
			await client.query('begin');
			try {
				await client.query(sql);
				await client.query('insert into supabase_migrations.schema_migrations (version, statements, name) values ($1, $2, $3)', [version, [sql], name.join('_')]);
				await client.query('commit');
			} catch (error) { await client.query('rollback'); throw new Error(file + ': ' + error.message, { cause: error }); }
			log('aplicado: ' + file);
		}
		if (!files.length) log('nada novo para aplicar');
		return files.length;
	} finally { client.release(); await pool.end(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	if (!process.env.SUPABASE_DB_URL) { console.error('Falta SUPABASE_DB_URL em apps/web/.env. Veja docs/supabase.md.'); process.exit(1); }
	await applyMigrations(process.env.SUPABASE_DB_URL, { ca: process.env.SUPABASE_DB_CA }).catch((error) => { console.error('NÃO APLICADO · ' + error.message); process.exitCode = 1; });
}
