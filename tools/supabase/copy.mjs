/**
 * Copies an installation of PocketBase to Supabase: people with their passwords, every table and the files.
 * The old database is only read, through a photograph taken at the start. Nothing goes over an installation that has people.
 *
 *   npm run db:copy -- <pb_data folder>            only counts what would go
 *   npm run db:copy -- <pb_data folder> --copiar   copies and compares
 */
import { existsSync, mkdtempSync, openAsBlob, rmSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createPool } from '../../apps/api/index.mjs';
import { SHELVES } from '../../apps/api/outside.mjs';
import { inOrder, readCatalogue, toRow } from './schema.mjs';

const q = (name) => '"' + name + '"';
const TYPES = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', glb: 'model/gltf-binary' };
/** A few at a time, so the service does not refuse. */
async function each(list, size, work) {
	const left = [...list];
	await Promise.all(Array.from({ length: size }, async () => { while (left.length) await work(left.shift()); }));
}

/** Everything that goes, read from a photograph of the old database. */
export function readInstallation(folder) {
	if (!existsSync(join(folder, 'data.db'))) throw new Error('Não há data.db em ' + folder);
	const dir = mkdtempSync(join(tmpdir(), 'fh-copy-'));
	try {
		const photo = join(dir, 'data.db');
		const source = new DatabaseSync(join(folder, 'data.db'), { readOnly: true, timeout: 20000 });
		source.prepare('vacuum into ?').run(photo);
		source.close();
		const { db, tables } = readCatalogue(photo);
		const people = [], files = [], rows = new Map(), missing = [];
		const images = tables.find((t) => t.name === '_integratedAiImages');
		const keep = (bucket, target, from) => (existsSync(from) ? files.push({ bucket, target, from }) : missing.push(target));
		for (const table of inOrder(tables)) {
			const list = [];
			for (const raw of db.prepare('select * from ' + q(table.name) + ' order by rowid').all()) {
				const row = toRow(table, raw);
				if (table.type === 'auth') {
					row.auth_id = randomUUID();
					people.push({ id: row.auth_id, email: row.email, password_hash: raw.password, email_confirm: true });
				}
				for (const f of table.fields) if (f.type === 'file' && SHELVES[table.name]) for (const name of [].concat(row[f.name] || [])) keep(SHELVES[table.name].bucket, [table.name, row.id, name].join('/'), join(folder, 'storage', table.id, row.id, name));
				// The pictures of a conversation were open addresses. Now each one is a reference to the closed shelf of the person.
				if (table.name === '_integratedAiMessages' && row.content) row.content = row.content.replace(/[^"]*\/api\/files\/[^/"]+\/([^/"]+)\/([^/?"]+)[^"]*/g, (_, id, name) => {
					keep('copilot', ['copilot', row.userId, name].join('/'), join(folder, 'storage', images.id, id, name));
					return ['copilot', row.userId, name].join('/');
				});
				// Before the unlocks were shown one by one. Whatever was unlocked until the copy is not news.
				if (table.name === 'user_achievements' && !('seen' in row)) row.seen = row.unlocked_at || row.created;
				list.push(row);
			}
			rows.set(table.name, list);
		}
		db.close();
		return { people, files, rows, missing };
	} finally { rmSync(dir, { recursive: true, force: true }); }
}

export async function copyInstallation(folder, env, { log = console.log } = {}) {
	const old = readInstallation(folder);
	const pool = createPool(env.SUPABASE_DB_URL, { size: 1, ca: env.SUPABASE_DB_CA });
	const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
	const created = [];
	const client = await pool.connect();
	try {
		const { rows: [{ n }] } = await client.query('select count(*)::int n from public.users');
		if (n) throw new Error('O Supabase já tem ' + n + ' pessoas. A cópia só entra em uma instalação sem ninguém.');
		await each(old.people, 4, async ({ password_hash, ...person }) => {
			const { error } = await supabase.auth.admin.createUser({ ...person, password_hash });
			if (error) throw new Error('Uma conta não entrou: ' + error.message);
			created.push(person.id);
		});
		log(created.length + ' contas');
		await client.query('begin');
		try {
			// The starting rows of the empty installation leave: the ones that count are in the copy.
			// An installation from before the contests has none, so it keeps the two that come with the platform.
			const { rows: cups } = old.rows.has('contest_entries') ? { rows: [] } : await client.query("select id, rules::text, published, version from public.ranking_prizes");
			const { rows: all } = await client.query("select tablename from pg_tables where schemaname = 'public'");
			await client.query('truncate ' + all.map((t) => 'public.' + q(t.tablename)).join(', '));
			for (const cup of cups) await client.query('insert into public.ranking_prizes (id, rules, published, version) values ($1, $2, $3, $4)', Object.values(cup));
			for (const [table, list] of old.rows) {
				for (let i = 0; i < list.length; i += 200) {
					const part = list.slice(i, i + 200), names = Object.keys(part[0]), values = [];
					const lines = part.map((row) => '(' + names.map((name) => '$' + values.push(row[name])).join(',') + ')');
					await client.query('insert into public.' + q(table) + ' (' + names.map(q).join(',') + ') values ' + lines.join(','), values).catch((error) => { throw new Error(table + ': ' + error.message); });
				}
				const { rows: [{ n: arrived }] } = await client.query('select count(*)::int n from public.' + q(table));
				const expected = list.length + (table === 'ranking_prizes' ? cups.length : 0);
				if (arrived !== expected) throw new Error(table + ': foram ' + list.length + ' linhas e chegaram ' + arrived);
			}
			await client.query('commit');
		} catch (error) { await client.query('rollback'); throw error; }
		log([...old.rows.values()].reduce((sum, list) => sum + list.length, 0) + ' linhas em ' + old.rows.size + ' tabelas');
	} catch (error) {
		await each(created, 4, async (id) => { await supabase.auth.admin.deleteUser(id); });
		throw error;
	} finally { client.release(); await pool.end(); }
	const lost = [];
	await each(old.files, 4, async ({ bucket, target, from }) => {
		const contentType = TYPES[basename(from).split('.').pop().toLowerCase()] || 'application/octet-stream';
		const { error } = await supabase.storage.from(bucket).upload(target, await (await openAsBlob(from)).arrayBuffer(), { contentType, cacheControl: '31536000', upsert: true });
		if (error) lost.push(target + ': ' + error.message);
	});
	log(old.files.length - lost.length + ' arquivos');
	return { ...old, lost };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const [folder] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
	try {
		if (!folder) throw new Error('Informe a pasta pb_data da instalação antiga.');
		const copy = process.argv.includes('--copiar');
		const { people, files, rows, missing, lost = [] } = copy ? await copyInstallation(folder, process.env) : readInstallation(folder);
		if (!copy) console.log('IRIAM: ' + people.length + ' contas, ' + [...rows.values()].reduce((sum, list) => sum + list.length, 0) + ' linhas em ' + rows.size + ' tabelas e ' + files.length + ' arquivos. Nada foi copiado.');
		if (missing.length) console.log(missing.length + ' arquivos já não existiam na instalação antiga: ' + missing.slice(0, 5).join(', '));
		if (lost.length) { console.error(lost.length + ' arquivos não foram: ' + lost.slice(0, 5).join('; ')); process.exitCode = 1; }
	} catch (error) { console.error('NÃO COPIADO · ' + error.message); process.exitCode = 1; }
}
