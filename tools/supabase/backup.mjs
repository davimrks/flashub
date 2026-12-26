/**
 * Keeps a copy of the whole Supabase project on this computer: every table, the people with their passwords and the files.
 * The project is only read, all of it at the same instant. A copy goes back only to a project that has nobody.
 *
 *   npm run db:backup                              one more copy
 *   npm run db:restore -- <copy>                   opens the copy and says what is inside
 *   npm run db:restore -- <copy> --recuperar       puts it in the empty project of the `.env`
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { createClient } from '@supabase/supabase-js';
import { createPool } from '../../apps/api/index.mjs';

/** How many days with a copy are kept. */
const DAYS = 30;
const NAME = /^flashub-(\d{4}-\d{2}-\d{2})-\d{6}\.json\.gz$/;
const q = (name) => '"' + name.replaceAll('"', '""') + '"';
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const keyOf = (env) => hash(env.FLASHUB_KEYS_SECRET || '').slice(0, 12);
const connect = (env) => ({
	pool: createPool(env.SUPABASE_DB_URL, { size: 1, ca: env.SUPABASE_DB_CA }),
	supabase: createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } }),
});
/** A few at a time, so the service does not refuse. */
async function each(list, size, work) {
	const left = [...list];
	await Promise.all(Array.from({ length: size }, async () => { while (left.length) await work(left.shift()); }));
}
const copiesOf = (folder) => readdirSync(folder).filter((f) => NAME.test(f)).sort();
/** The rows as Postgres writes them. Read by JavaScript, a long number would lose its end. */
const readTable = async (client, table, columns) => (await client.query('select count(*)::int as n, coalesce(json_agg(r order by r.id), \'[]\')::text as rows from (select ' + columns.map(q).join(', ') + ' from public.' + q(table) + ') r')).rows[0];
const steady = (client) => client.query("set local timezone = 'UTC'; set local extra_float_digits = 1");

export function openCopy(file) {
	const copy = JSON.parse(gunzipSync(readFileSync(file)));
	if (copy.format !== 1) throw new Error('Este arquivo não é uma cópia do Flashub que eu conheça.');
	const shelf = join(dirname(resolve(file)), 'arquivos');
	const broken = copy.files.filter((f) => !existsSync(join(shelf, f.hash)) || hash(readFileSync(join(shelf, f.hash))) !== f.hash).map((f) => f.bucket + '/' + f.name);
	return { ...copy, shelf, broken };
}

export async function backup(folder, env) {
	const shelf = join(folder, 'arquivos');
	mkdirSync(shelf, { recursive: true });
	const before = copiesOf(folder);
	let last;
	try { last = before.length && openCopy(join(folder, before.at(-1))); } catch { /* A broken copy only means that every file comes again. */ }
	const { pool, supabase } = connect(env);
	const copy = { format: 1, taken: new Date().toISOString(), keys: keyOf(env), tables: [] };
	try {
		const client = await pool.connect();
		try {
			await client.query('begin isolation level repeatable read read only');
			await steady(client);
			const list = async (sql) => (await client.query(sql)).rows;
			copy.migrations = (await list('select version from supabase_migrations.schema_migrations order by 1')).map((r) => r.version);
			const columns = await list("select c.relname as table, json_agg(a.attname order by a.attnum) as names from pg_class c join pg_attribute a on a.attrelid = c.oid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped group by 1 order by 1");
			const links = await list("select c.relname as table, f.relname as needs from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_class f on f.oid = k.confrelid where k.contype = 'f' and k.connamespace = 'public'::regnamespace and c.oid <> f.oid");
			// Whoever is pointed at comes first, so the copy goes back in the order it was written.
			const left = new Map(columns.map((c) => [c.table, c.names]));
			while (left.size) {
				const ready = [...left.keys()].filter((t) => !links.some((l) => l.table === t && left.has(l.needs)));
				if (!ready.length) throw new Error('Tabelas que dependem uma da outra: ' + [...left.keys()].join(', '));
				for (const table of ready) { copy.tables.push({ table, columns: left.get(table), ...await readTable(client, table, left.get(table)) }); left.delete(table); }
			}
			copy.people = await list('select id, email, encrypted_password as password_hash, raw_user_meta_data as user_metadata from auth.users where email is not null order by id');
			copy.files = await list("select o.bucket_id as bucket, o.name, to_jsonb(o) -> 'metadata' ->> 'eTag' as tag from storage.objects o order by 1, 2");
			await client.query('commit');
		} finally { client.release(); }
	} finally { await pool.end(); }
	const kept = new Map((last?.files || []).filter((f) => f.tag && !last.broken.includes(f.bucket + '/' + f.name)).map((f) => [f.bucket + '/' + f.name + f.tag, f]));
	const missing = [];
	await each(copy.files, 4, async (file) => {
		const same = file.tag && kept.get(file.bucket + '/' + file.name + file.tag);
		if (same) { Object.assign(file, same); return; }
		const { data, error } = await supabase.storage.from(file.bucket).download(file.name);
		if (error) { missing.push(file); return; }
		const bytes = Buffer.from(await data.arrayBuffer());
		file.type = data.type; file.hash = hash(bytes);
		if (!existsSync(join(shelf, file.hash))) { writeFileSync(join(shelf, file.hash + '.novo'), bytes); renameSync(join(shelf, file.hash + '.novo'), join(shelf, file.hash)); }
	});
	copy.files = copy.files.filter((f) => !missing.includes(f));
	const name = 'flashub-' + copy.taken.slice(0, 10) + '-' + copy.taken.slice(11, 19).replaceAll(':', '') + '.json.gz';
	const file = join(folder, name);
	writeFileSync(file + '.novo', gzipSync(JSON.stringify(copy)));
	const { broken } = openCopy(file + '.novo');
	if (broken.length) throw new Error('A cópia saiu com ' + broken.length + ' arquivos quebrados.');
	renameSync(file + '.novo', file);
	const rows = copy.tables.reduce((sum, t) => sum + t.n, 0);
	// A project that suddenly shrank may be the accident itself: then nothing old leaves.
	const shrank = !!last && rows < last.tables.reduce((sum, t) => sum + t.n, 0) / 2;
	const removed = shrank || missing.length ? 0 : prune(folder);
	return { file, people: copy.people.length, rows, tables: copy.tables.length, files: copy.files.length, missing: missing.map((f) => f.bucket + '/' + f.name), shrank, removed };
}

/** Only the copies of the last days stay, with the files that some of them uses. */
function prune(folder) {
	const all = copiesOf(folder);
	const days = [...new Set(all.map((f) => NAME.exec(f)[1]))].slice(-DAYS);
	const old = all.filter((f) => !days.includes(NAME.exec(f)[1]));
	if (!old.length) return 0;
	for (const f of old) rmSync(join(folder, f));
	const used = new Set(copiesOf(folder).flatMap((f) => openCopy(join(folder, f)).files.map((x) => x.hash)));
	for (const f of readdirSync(join(folder, 'arquivos'))) if (/^[0-9a-f]{64}$/.test(f) && !used.has(f)) rmSync(join(folder, 'arquivos', f));
	return old.length;
}

export async function restore(file, env) {
	const copy = openCopy(file);
	if (copy.broken.length) throw new Error(copy.broken.length + ' arquivos desta cópia estão faltando ou quebrados: ' + copy.broken.slice(0, 5).join(', '));
	const { pool, supabase } = connect(env);
	const created = [];
	const client = await pool.connect();
	try {
		const { rows: [{ n }] } = await client.query('select count(*)::int n from public.users').catch((error) => { throw new Error(error.code === '42P01' ? 'O projeto ainda não tem as tabelas. Rode npm run db antes.' : error.message); });
		if (n) throw new Error('O Supabase já tem ' + n + ' pessoas. A cópia só volta para um projeto sem ninguém.');
		const known = new Set((await client.query('select version from supabase_migrations.schema_migrations')).rows.map((r) => r.version));
		const ahead = copy.migrations.filter((v) => !known.has(v));
		if (ahead.length) throw new Error('A cópia é de uma versão mais nova do Flashub. Faltam as migrações ' + ahead.join(', ') + '.');
		await each(copy.people, 4, async ({ password_hash, ...person }) => {
			const { error } = await supabase.auth.admin.createUser({ ...person, email_confirm: true, ...(password_hash && { password_hash }) });
			if (error) throw new Error('Uma conta não entrou: ' + error.message);
			created.push(person.id);
		});
		await client.query('begin');
		try {
			await steady(client);
			// The starting rows of the empty project leave: the ones that count are in the copy.
			await client.query('truncate ' + copy.tables.map((t) => 'public.' + q(t.table)).join(', '));
			for (const { table, columns, rows } of copy.tables) {
				const names = columns.map(q).join(', '), place = 'public.' + q(table);
				await client.query('insert into ' + place + ' (' + names + ') overriding system value select ' + names + ' from json_populate_recordset(null::' + place + ', $1::json)', [rows]).catch((error) => { throw new Error(table + ': ' + error.message); });
				if (columns.includes('seq')) await client.query("select setval(pg_get_serial_sequence($1, 'seq'), max(seq)) from " + place + ' having max(seq) is not null', [place]);
				if ((await readTable(client, table, columns)).rows !== rows) throw new Error(table + ': o que chegou não é igual à cópia.');
			}
			await client.query('commit');
		} catch (error) { await client.query('rollback'); throw error; }
	} catch (error) {
		await each(created, 4, async (id) => { await supabase.auth.admin.deleteUser(id); });
		throw error;
	} finally { client.release(); await pool.end(); }
	const lost = [];
	await each(copy.files, 4, async ({ bucket, name, type, hash: id }) => {
		const { error } = await supabase.storage.from(bucket).upload(name, readFileSync(join(copy.shelf, id)), { contentType: type || 'application/octet-stream', cacheControl: '31536000', upsert: true });
		if (error) lost.push(bucket + '/' + name + ': ' + error.message);
	});
	return { ...copy, lost, otherKey: copy.keys !== keyOf(env) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
	const size = (c) => c.people.length + ' contas, ' + c.tables.reduce((sum, t) => sum + t.n, 0) + ' linhas em ' + c.tables.length + ' tabelas e ' + c.files.length + ' arquivos';
	if (process.argv.includes('--abrir')) {
		try {
			if (!file) throw new Error('Informe o arquivo da cópia, que termina em .json.gz.');
			const go = process.argv.includes('--recuperar');
			const copy = go ? await restore(file, process.env) : openCopy(file);
			console.log((go ? 'RECUPERADO: ' : 'NA CÓPIA de ' + copy.taken + ': ') + size(copy) + '.' + (go ? '' : ' Nada foi alterado.'));
			if (copy.otherKey) console.error('FLASHUB_KEYS_SECRET não é a mesma da cópia. As chaves das redes de recarga só abrem com a antiga.');
			const bad = copy.lost || copy.broken;
			if (bad.length) { console.error(bad.length + ' arquivos com problema: ' + bad.slice(0, 5).join('; ')); process.exitCode = 1; }
		} catch (error) { console.error('NÃO RECUPERADO · ' + error.message); process.exitCode = 1; }
	} else {
		const folder = resolve(process.env.FLASHUB_BACKUP_DIR || fileURLToPath(new URL('../../../copias-flashub', import.meta.url)));
		mkdirSync(folder, { recursive: true });
		let line;
		try {
			const done = await backup(folder, process.env);
			line = 'OK · ' + done.people + ' contas, ' + done.rows + ' linhas em ' + done.tables + ' tabelas e ' + done.files + ' arquivos · ' + done.file;
			if (done.shrank) line += ' · ATENÇÃO: menos da metade das linhas da cópia anterior. Nenhuma cópia antiga foi apagada.';
			if (done.missing.length) { line += ' · FALTARAM ' + done.missing.length + ' arquivos: ' + done.missing.slice(0, 5).join(', '); process.exitCode = 1; }
		} catch (error) { line = 'NÃO COPIADO · ' + error.message; process.exitCode = 1; }
		console.log(line);
		appendFileSync(join(folder, 'copias.log'), new Date().toISOString() + ' ' + line + '\n');
	}
}
