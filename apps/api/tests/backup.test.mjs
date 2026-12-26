/** A project is copied, and the copy goes back to another, empty one. Both only exist during the test. */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes, scryptSync } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { applyMigrations } from '../../../tools/supabase/apply.mjs';
import { backup, openCopy, restore } from '../../../tools/supabase/backup.mjs';
import { startSupabase } from '../../../tools/supabase/stand-in.mjs';

const quiet = { log: () => {} };
const folder = mkdtempSync(join(tmpdir(), 'fh-copias-'));
const open = [];
const start = async () => { const s = await startSupabase({ empty: true }); open.push(s); await applyMigrations(s.env.SUPABASE_DB_URL, quiet); return s; };
const key = { FLASHUB_KEYS_SECRET: randomBytes(16).toString('hex') };
try {
	const from = await start(), to = await start();
	const master = (s, k = s.env.SUPABASE_SECRET_KEY) => createClient(s.url, k, { auth: { persistSession: false, autoRefreshToken: false } });
	const password = randomBytes(12).toString('hex'), salt = randomBytes(12).toString('hex');
	const password_hash = salt + ':' + scryptSync(password, salt, 32, { N: 1024 }).toString('hex');
	const { data: { user } } = await master(from).auth.admin.createUser({ email: 'ana@example.test', password_hash, email_confirm: true });
	// The accounts of the stand-in live outside the database. In the real project they are here.
	await from.query('create table auth.users (id uuid, email text, encrypted_password text, raw_user_meta_data jsonb)');
	await from.query('insert into auth.users values ($1, $2, $3, $4)', [user.id, 'ana@example.test', password_hash, { full_name: 'Ana' }]);
	await from.query("insert into public.users (id, name, email, role, auth_id, avatar) values ('aaaaaaaaaaaaaaa', 'Ana \"Ção\" 🚗', 'ana@example.test', 'driver', $1, 'a.png')", [user.id]);
	// Numbers that JavaScript rounds, and an instant shorter than it can keep.
	await from.query("update public.map_stations set latitude = 0.1::float8 + 0.2, last_updated = '2026-01-02 03:04:05.678901Z', photos = '{\"a, b.png\",c.png}'");
	await from.query("update public.ranking_prizes set rules = rules || '{\"longo\": 12345678901234567890}'");
	const picture = randomBytes(900);
	assert.equal((await master(from).storage.from('fotos').upload('users/aaaaaaaaaaaaaaa/a.png', picture, { contentType: 'image/png' })).error, null);

	const env = { ...from.env, ...key };
	const first = await backup(folder, env);
	assert.deepEqual([first.people, first.files, first.missing], [1, 1, []]);
	const copy = openCopy(first.file);
	assert.equal(copy.tables.length, (await from.query("select 1 from pg_tables where schemaname = 'public'")).length, 'every table');
	assert(!readFileSync(first.file).includes(from.env.SUPABASE_SECRET_KEY));

	const back = await restore(first.file, { ...to.env, ...key });
	assert.deepEqual([back.lost, back.otherKey], [[], false]);
	for (const { table } of copy.tables) {
		const sql = 'select md5(coalesce(string_agg(t::text, chr(10) order by t.id), \'\')) as m, count(*)::int as n from public."' + table + '" t';
		assert.deepEqual(await to.query(sql), await from.query(sql), table);
	}
	const visitor = master(to, to.env.SUPABASE_PUBLISHABLE_KEY);
	const { data, error } = await visitor.auth.signInWithPassword({ email: 'ana@example.test', password });
	assert.equal(error, null, 'the same password opens');
	assert.equal(data.user.id, user.id);
	const photo = await master(to).storage.from('fotos').download('users/aaaaaaaaaaaaaaa/a.png');
	assert(Buffer.from(await photo.data.arrayBuffer()).equals(picture));
	assert.equal(photo.data.type, 'image/png');
	// Whoever arrives after the return comes after the ones of the copy.
	await to.query("insert into public.users (id, name, email, role) values ('bbbbbbbbbbbbbbb', 'Bia', 'bia@example.test', 'driver')");
	const [{ ok }] = await to.query("select (select seq from public.users where id = 'bbbbbbbbbbbbbbb') > (select seq from public.users where id = 'aaaaaaaaaaaaaaa') as ok");
	assert(ok);

	await assert.rejects(restore(first.file, { ...to.env, ...key }), /já tem 2 pessoas/, 'never over people');

	// Thirty days stay. The old ones leave, but not when the project shrank.
	for (let day = 1; day <= 31; day++) writeFileSync(join(folder, 'flashub-2020-01-' + String(day).padStart(2, '0') + '-120000.json.gz'), readFileSync(first.file));
	writeFileSync(join(folder, 'minhas-notas.txt'), 'fica');
	await new Promise((go) => setTimeout(go, 1100));
	const second = await backup(folder, env);
	const names = readdirSync(folder);
	assert.equal(new Set(names.filter((f) => f.startsWith('flashub-')).map((f) => f.slice(8, 18))).size, 30);
	assert(second.removed >= 1 && names.includes('minhas-notas.txt'));
	assert.deepEqual(openCopy(second.file).broken, []);
	writeFileSync(join(folder, 'flashub-2019-01-01-120000.json.gz'), readFileSync(first.file));
	await new Promise((go) => setTimeout(go, 1100));
	await from.query('truncate public.map_stations, public.station_operators, public.users, public.achievements cascade');
	const third = await backup(folder, env);
	assert.deepEqual([third.shrank, third.removed], [true, 0]);
	assert(readdirSync(folder).includes('flashub-2019-01-01-120000.json.gz'));

	// A file changed by somebody or by the disk is noticed before anything goes back.
	const [{ hash }] = copy.files;
	writeFileSync(join(folder, 'arquivos', hash), 'outro');
	assert.equal(openCopy(first.file).broken.length, 1);
	const empty = await start();
	await assert.rejects(restore(first.file, { ...empty.env, ...key }), /quebrados/);
	assert.equal((await empty.query('select count(*)::int n from public.users'))[0].n, 0);
	console.log('CÓPIA DE SEGURANÇA OK · ' + copy.tables.length + ' tabelas iguais');
} finally {
	for (const s of open) await s.close();
	rmSync(folder, { recursive: true, force: true });
}
