/** Lists for the screens the columns that somebody signed in may read. Run after every new migration: `npm run db:tables` */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openPostgres } from './local.mjs';

export async function readTables() {
	const db = await openPostgres({ seed: false });
	const { rows } = await db.query(`
		select c.relname as "table", a.attname as name, format_type(a.atttypid, null) as type
		from pg_attribute a join pg_class c on c.oid = a.attrelid
		where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and a.attnum > 0 and not a.attisdropped and has_column_privilege('authenticated', c.oid, a.attnum, 'select')
		order by c.oid, a.attnum`);
	await db.close();
	const tables = {};
	for (const { table, name, type } of rows) (tables[table] ||= {})[name] = type === 'jsonb' ? 'json' : /^timestamp/.test(type) ? 'date' : 'text';
	return tables;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	const tables = await readTables();
	const lines = Object.entries(tables).map(([name, columns]) => '\t' + JSON.stringify(name) + ': ' + JSON.stringify(columns));
	writeFileSync(new URL('../../apps/web/src/lib/tables.json', import.meta.url), '{\n' + lines.join(',\n') + '\n}\n');
	console.log(lines.length + ' tabelas');
}
