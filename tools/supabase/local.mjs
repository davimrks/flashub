/** The Supabase database without Supabase: the same Postgres, in memory, with the few pieces the migrations expect to find. */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const migrations = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));
const cache = fileURLToPath(new URL('../../.cache/postgres/', import.meta.url));

const FOUNDATION = `
	create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
	create schema auth;
	create schema storage;
	create table storage.buckets (id text primary key, name text not null, public boolean, file_size_limit bigint, allowed_mime_types text[]);
	create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
	alter table storage.objects enable row level security;
	grant usage on schema storage to anon, authenticated;
	grant select on storage.objects to anon, authenticated;
	create publication supabase_realtime;
	create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
	grant usage on schema auth, public to anon, authenticated, service_role;
	grant execute on function auth.uid() to anon, authenticated, service_role;
	alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`;

/** Opens a new database with every migration applied. The result is kept as a photograph, because applying them takes a while. */
export async function openPostgres({ seed = true, empty = false, dir } = {}) {
	const files = readdirSync(migrations).filter((f) => !empty && f.endsWith('.sql') && (seed || !f.endsWith('_inicio.sql'))).sort().map((name) => [name, readFileSync(join(migrations, name), 'utf8')]);
	const photo = join(cache, createHash('sha256').update(FOUNDATION + JSON.stringify(files)).digest('hex').slice(0, 24) + '.tar');
	if (existsSync(photo)) return PGlite.create(dir, { loadDataDir: new Blob([readFileSync(photo)]) });
	const db = await PGlite.create();
	await db.exec(FOUNDATION);
	for (const [name, sql] of files) try { await db.exec(sql); } catch (e) { throw new Error(name + ': ' + e.message + (e.where ? '\n' + e.where : ''), { cause: e.detail }); }
	mkdirSync(cache, { recursive: true });
	const draft = photo + '.' + process.pid;
	writeFileSync(draft, Buffer.from(await (await db.dumpDataDir('none')).arrayBuffer()));
	// Another test may have finished the same photograph first.
	try { renameSync(draft, photo); } catch (error) { rmSync(draft, { force: true }); if (!existsSync(photo)) throw error; }
	if (!dir) return db;
	await db.close();
	return PGlite.create(dir, { loadDataDir: new Blob([readFileSync(photo)]) });
}

/** Runs as the browser of somebody would: with the role and the identity that Supabase puts in the connection. */
export const as = (db, authId, work) => db.transaction(async (tx) => {
	await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [authId || '']);
	await tx.exec('set local role ' + (authId ? 'authenticated' : 'anon'));
	return work(tx);
});
