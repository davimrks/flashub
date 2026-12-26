/**
 * Writes the Supabase schema out of the PocketBase migrations, so that both databases have the same tables.
 * A disposable PocketBase runs every migration; its catalogue becomes tables, keys, indexes and row level security.
 *
 *   node tools/supabase/schema.mjs
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const pocketbase = join(root, 'apps/pocketbase');
const freePort = () => new Promise((resolve) => { const s = createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });

/** Starts PocketBase over a folder of its own. `binary` may live outside of a fresh checkout. */
export async function openPocketBase(dir, password = randomBytes(12).toString('hex')) {
	const migrations = join(dir, 'pb_migrations');
	for (const source of ['pb_migrations', 'pb_migrations_pending']) cpSync(join(pocketbase, source), migrations, { recursive: true });
	const port = await freePort();
	const api = 'http://127.0.0.1:' + port;
	const own = join(pocketbase, process.platform === 'win32' ? 'pocketbase.exe' : 'pocketbase');
	const binary = process.env.POCKETBASE_BIN || own;
	if (!existsSync(binary)) throw new Error('PocketBase não encontrado. Informe o caminho em POCKETBASE_BIN.');
	const env = {
		...Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|SYSTEMROOT|WINDIR|TMP|TEMP|TMPDIR|HOME|USERPROFILE)$/i.test(k))),
		PB_SUPERUSER_EMAIL: 'root@example.invalid', PB_SUPERUSER_PASSWORD: password, FLASHUB_LOG_TARGET: 'database', FLASHUB_KEYS_SECRET: randomBytes(16).toString('hex'),
	};
	const server = spawn(binary, ['serve', '--http=127.0.0.1:' + port, '--dir=' + join(dir, 'data'), '--migrationsDir=' + migrations, '--hooksDir=' + join(pocketbase, 'pb_hooks'), '--hooksWatch=false', '--automigrate=false'], { cwd: dir, env, windowsHide: true });
	let output = '';
	for (const stream of [server.stdout, server.stderr]) stream.on('data', (c) => { output += c; });
	for (let i = 0; i < 150 && !(await fetch(api + '/api/health').then((r) => r.ok, () => false)); i++) await delay(100);
	if (server.exitCode !== null) throw new Error('O PocketBase não abriu: ' + output.slice(-600));
	return { api, password, close: async () => { const gone = new Promise((resolve) => server.once('exit', resolve)); server.kill(); await gone; } };
}

export const readCatalogue = (file) => {
	const db = new DatabaseSync(file, { readOnly: true });
	const names = new Map();
	const tables = db.prepare('select * from _collections order by created, rowid').all().map((row) => {
		names.set(row.id, row.name);
		return { ...row, fields: JSON.parse(row.fields), indexes: JSON.parse(row.indexes) };
	}).filter((t) => !t.system);
	for (const t of tables) for (const f of t.fields) if (f.type === 'relation') f.target = names.get(f.collectionId);
	return { db, tables };
};

/** The columns that never leave the server. PocketBase keeps passwords; here they live in Supabase Auth. */
const AUTH = new Set(['password', 'tokenKey', 'emailVisibility']);
export const columnsOf = (table) => table.fields.filter((f) => !(table.type === 'auth' && AUTH.has(f.name)));
const many = (f) => ['file', 'select', 'relation'].includes(f.type) && f.maxSelect > 1;
const q = (name) => '"' + name + '"';
const s = (value) => "'" + String(value).replaceAll("'", "''") + "'";

/** One row of PocketBase in the shape of Postgres: an empty relation or date is null, not ''. */
export const toRow = (table, row) => Object.fromEntries(columnsOf(table).map((f) => {
	const v = row[f.name];
	if (many(f)) return [f.name, JSON.parse(v || '[]')];
	if (f.type === 'bool') return [f.name, !!v];
	if (f.type === 'json') return [f.name, v === '' || v == null ? null : v];
	if (['relation', 'date', 'autodate'].includes(f.type)) return [f.name, v || null];
	return [f.name, v ?? (f.type === 'number' ? 0 : '')];
}));

function column(f) {
	const name = q(f.name);
	if (f.name === 'id') return name + ' text primary key default private.new_id()';
	if (many(f)) return name + " text[] not null default '{}'";
	const rules = [];
	if (f.type === 'number') {
		if (f.min != null) rules.push(name + ' >= ' + f.min);
		if (f.max != null) rules.push(name + ' <= ' + f.max);
		if (f.onlyInt) rules.push(name + ' = trunc(' + name + ')');
	}
	if (f.type === 'select') rules.push(name + ' in (' + (f.required ? [] : ['']).concat(f.values).map(s).join(', ') + ')');
	if (f.type === 'text' && f.max) rules.push('char_length(' + name + ') <= ' + f.max);
	if (f.required && ['text', 'email', 'url', 'file', 'json'].includes(f.type) && f.type !== 'json') rules.push(name + " <> ''");
	const check = rules.length ? ' check (' + rules.join(' and ') + ')' : '';
	switch (f.type) {
		case 'relation': return name + ' text' + (f.required ? ' not null' : '');
		case 'bool': return name + ' boolean not null default false';
		case 'number': return name + ' double precision not null default 0' + check;
		case 'json': return name + ' jsonb';
		case 'date': return name + ' timestamptz' + (f.required ? ' not null' : '');
		case 'autodate': return name + ' timestamptz not null default clock_timestamp()';
		default: return name + " text not null default ''" + check;
	}
}

function index(sql, table) {
	const relation = new Map(table.fields.map((f) => [f.name, f.type === 'relation']));
	const m = sql.replaceAll('`', '').match(/^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF NOT EXISTS\s+)?(\S+)\s+ON\s+(\w+)\s*\((.+?)\)(?:\s+WHERE\s+(.+))?$/is);
	if (!m) throw new Error('Índice que não entendi: ' + sql);
	const [, unique, name,, columns, where] = m;
	if (/tokenKey/.test(columns)) return '';
	const list = columns.split(',').map((c) => {
		const [, field, rest] = c.trim().match(/^(\w+)\s*(.*)$/);
		return /NOCASE/i.test(rest) ? 'lower(' + q(field) + ')' : q(field) + (/desc/i.test(rest) ? ' desc' : '');
	});
	const filter = where && where.replace(/(\w+)\s*(!=|=)\s*''/g, (_, field, op) => relation.get(field) ? q(field) + (op === '=' ? ' is null' : ' is not null') : q(field) + (op === '=' ? " = ''" : " <> ''")).replace(/^(\w+)\s*=\s*'/, (_, field) => q(field) + " = '");
	// SQLite saw '' twice as a repetition. Here the empty relation is null, so null has to repeat too.
	const same = unique && !where && list.some((c) => relation.get(c.replaceAll('"', ''))) ? ' nulls not distinct' : '';
	return 'create ' + (unique ? 'unique ' : '') + 'index ' + q(name) + ' on public.' + q(table.name) + ' (' + list.join(', ') + ')' + same + (filter ? ' where ' + filter : '') + ';';
}

/** Turns a PocketBase rule into SQL. A path such as `wallet.driver.user` becomes a function, because the reader may not see the table in between. */
function compiler(tables) {
	const byName = new Map(tables.map((t) => [t.name, t]));
	const lookups = new Map();
	const path = (table, parts) => {
		if (parts.length === 1) return q(parts[0]);
		const name = table.name + '_' + parts.join('_');
		if (!lookups.has(name)) {
			let from = byName.get(table.fields.find((f) => f.name === parts[0]).target);
			const chain = ['public.' + q(from.name) + ' t1'];
			parts.slice(1, -1).forEach((part, i) => {
				from = byName.get(from.fields.find((f) => f.name === part).target);
				chain.push('join public.' + q(from.name) + ' t' + (i + 2) + ' on t' + (i + 2) + '.id = t' + (i + 1) + '.' + q(part));
			});
			lookups.set(name, 'create function private.' + name + '(target text) returns text language sql stable security definer set search_path = \'\' as $$ select t' + (parts.length - 1) + '.' + q(parts.at(-1)) + ' from ' + chain.join(' ') + ' where t1.id = target $$;');
		}
		return 'private.' + name + '(' + q(parts[0]) + ')';
	};
	const compile = (rule, table) => rule === '' ? 'true' : rule
		.replaceAll('&&', ' and ').replaceAll('||', ' or ').replaceAll('"', "'")
		.replace(/@request\.auth\.id\s*!=\s*''/g, '(select private.me()) is not null')
		.replace(/@request\.auth\.id/g, '(select private.me())')
		.replace(/@request\.auth\.(role|company)/g, (_, k) => '(select private.my_' + k + '())')
		.replace(/(?<![\w@.'(]|private\.)\b([a-zA-Z]\w*(?:\.\w+)*)\b(?=\s*=)|(?<=\()([a-zA-Z]\w*(?:\.\w+)*)\b(?=\s*=)/g, (m) => path(table, m.split('.')))
		.replace(/\s+/g, ' ').trim();
	return { compile, lookups };
}

/** Kept out of the browser even for those who may read the row. */
const LIVE = ['network_live', 'sessions', 'notifications', 'user_achievements'];
const SECRET_TABLES = new Set(['ocpi_connections']);

/** What the browser may ask for, by name: asking for everything would be refused, because some columns are never granted. */
export function writeColumns(tables) {
	const open = tables.filter((t) => t.listRule !== null && !SECRET_TABLES.has(t.name));
	const kind = (f) => (f.type === 'json' ? 'json' : ['date', 'autodate'].includes(f.type) ? 'date' : 'text');
	return '{\n' + open.map((t) => '\t' + JSON.stringify(t.name) + ': ' + JSON.stringify(Object.fromEntries(columnsOf(t).filter((f) => !f.hidden).map((f) => [f.name, kind(f)])))).join(',\n') + '\n}\n';
}

export function writeSchema(tables) {
	const { compile, lookups } = compiler(tables);
	const out = [];
	const policies = [];
	// `auth_id` has no foreign key: the account is created by another service in the middle of the transaction, which could not see it.
	for (const t of tables) {
		out.push('create table public.' + q(t.name) + ' (\n  ' + columnsOf(t).map(column).concat('"seq" bigint generated always as identity').concat(t.type === 'auth' ? ['"auth_id" uuid unique'] : []).join(',\n  ') + '\n);');
		if (t.fields.some((f) => f.type === 'autodate' && f.onUpdate)) out.push('create trigger touch before update on public.' + q(t.name) + ' for each row execute function private.touch();');
	}
	for (const t of tables) for (const f of t.fields.filter((x) => x.type === 'relation' && !many(x))) {
		out.push('alter table public.' + q(t.name) + ' add foreign key (' + q(f.name) + ') references public.' + q(f.target) + ' (id)' + (f.cascadeDelete ? ' on delete cascade' : f.required ? '' : ' on delete set null') + ';');
	}
	for (const t of tables) for (const i of t.indexes) out.push(index(i, t));
	// Postgres does not index the side that points; every one of these is walked by the rules or by a delete.
	for (const t of tables) for (const f of t.fields.filter((x) => x.type === 'relation' && !many(x))) {
		if (!t.indexes.some((i) => new RegExp('\\(\\s*`?' + f.name + '\\b').test(i) && !/WHERE/i.test(i))) out.push('create index ' + q('fk_' + t.name + '_' + f.name) + ' on public.' + q(t.name) + ' (' + q(f.name) + ');');
	}
	for (const t of tables) {
		policies.push('alter table public.' + q(t.name) + ' enable row level security;');
		if (t.listRule === null || SECRET_TABLES.has(t.name)) continue;
		const open = t.listRule === '';
		const columns = columnsOf(t).filter((f) => !f.hidden).map((f) => q(f.name)).join(', ');
		policies.push('grant select (' + columns + ') on public.' + q(t.name) + ' to ' + (open ? 'anon, authenticated' : 'authenticated') + ';');
		policies.push('create policy "read" on public.' + q(t.name) + ' for select to ' + (open ? 'anon, authenticated' : 'authenticated') + ' using (' + compile(t.listRule, t) + ');');
	}
	return `-- Written by tools/supabase/schema.mjs from the PocketBase migrations. Do not edit by hand.
-- The browser only reads, and only what row level security allows. Everything that writes goes through the server.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, anon, service_role;

create function private.new_id() returns text language sql volatile set search_path = '' as $$
  select string_agg(substr('abcdefghijklmnopqrstuvwxyz0123456789', 1 + floor(random() * 36)::int, 1), '') from generate_series(1, 15)
$$;
create function private.touch() returns trigger language plpgsql set search_path = '' as $$ begin new.updated = clock_timestamp(); return new; end $$;

${out.filter(Boolean).join('\n\n')}

-- Who is asking.
create function private.me() returns text language sql stable security definer set search_path = '' as $$ select id from public.users where auth_id = (select auth.uid()) $$;
create function private.my_role() returns text language sql stable security definer set search_path = '' as $$ select role from public.users where auth_id = (select auth.uid()) $$;
create function private.my_company() returns text language sql stable security definer set search_path = '' as $$ select company from public.users where auth_id = (select auth.uid()) $$;

${[...lookups.values()].join('\n')}

revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

${policies.join('\n')}

-- Files. Photos open by their address; the car models only for who is signed in. Only the server writes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('fotos', 'fotos', true, 8000000, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml']),
  ('modelos', 'modelos', false, 12000000, null),
  ('copilot', 'copilot', false, 20971520, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "signed in people open the car models" on storage.objects for select to authenticated using (bucket_id = 'modelos');

create policy "people open what they sent to the assistant" on storage.objects for select to authenticated using (bucket_id = 'copilot' and split_part(name, '/', 2) = (select private.me()));

-- What the screens follow while it happens. Each person only receives the rows they may read.
alter publication supabase_realtime add table ${LIVE.map((t) => 'public.' + q(t)).join(', ')};
`;
}

/** Each table after the ones it points to, so that the rows can go in without holding the keys. */
export function inOrder(tables) {
	const done = new Map();
	const visit = (t) => {
		if (done.has(t.name)) return;
		for (const f of t.fields) if (f.type === 'relation' && f.target !== t.name) visit(tables.find((x) => x.name === f.target));
		done.set(t.name, t);
	};
	tables.forEach(visit);
	return [...done.values()];
}

/** What the migrations leave behind in an empty installation: medals, shop, networks and the general programme. */
export function writeSeed({ db, tables }) {
	const value = (v) => v === null ? 'null' : Array.isArray(v) ? "'{}'" : typeof v === 'number' || typeof v === 'boolean' ? String(v) : s(v);
	const lines = inOrder(tables).filter((t) => t.type !== 'auth').flatMap((t) => {
		const rows = db.prepare('select * from "' + t.name + '" order by rowid').all().map((r) => toRow(t, r));
		if (!rows.length) return [];
		const names = Object.keys(rows[0]);
		return ['insert into public.' + q(t.name) + ' (' + names.map(q).join(', ') + ') values\n  ' + rows.map((r) => '(' + names.map((n) => value(r[n])).join(', ') + ')').join(',\n  ') + '\non conflict (id) do nothing;'];
	});
	return '-- Written by tools/supabase/schema.mjs. The starting rows of an empty installation.\n\n' + lines.join('\n\n') + '\n';
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const dir = mkdtempSync(join(tmpdir(), 'fh-schema-'));
	const server = await openPocketBase(dir);
	await server.close();
	const catalogue = readCatalogue(join(dir, 'data/data.db'));
	writeFileSync(join(root, 'supabase/migrations/20261226000000_flashub.sql'), writeSchema(catalogue.tables));
	writeFileSync(join(root, 'supabase/migrations/20261226000100_inicio.sql'), writeSeed(catalogue));
	writeFileSync(join(root, 'apps/web/src/lib/tables.json'), writeColumns(catalogue.tables));
	catalogue.db.close();
	rmSync(dir, { recursive: true, force: true });
	console.log(catalogue.tables.length + ' tabelas escritas em supabase/migrations');
}
