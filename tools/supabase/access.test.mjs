/** Everybody sees in Supabase exactly the rows they saw in PocketBase, and can write none of them. */
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { as, openPostgres } from './local.mjs';
import { columnsOf, openPocketBase, readCatalogue, toRow } from './schema.mjs';

let state = Number(process.env.SEED || 20261226);
const random = () => { state = (state * 1664525 + 1013904223) >>> 0; return state / 2 ** 32; };
const pick = (list) => list[Math.floor(random() * list.length)];
const newId = () => Array.from({ length: 15 }, () => pick([...'abcdefghijklmnopqrstuvwxyz0123456789'])).join('');
const ROWS = 60;
const SERVER_ONLY = new Set(['ocpi_connections']);

const dir = mkdtempSync(join(tmpdir(), 'fh-access-'));
const password = randomBytes(12).toString('hex');
let pocketbase, postgres;
try {
	await (await openPocketBase(dir, password)).close();
	const file = join(dir, 'data/data.db');
	const { db: catalogue, tables } = readCatalogue(file);
	catalogue.close();

	const sqlite = new DatabaseSync(file);
	const ids = new Map(tables.map((t) => [t.name, sqlite.prepare('select id from "' + t.name + '"').all().map((r) => r.id)]));
	const now = '2026-12-01 12:00:00.000Z';
	const value = (f, i) => {
		if (f.name === 'id') return newId();
		switch (f.type) {
			case 'relation': return (!f.required && random() < 0.25) || !ids.get(f.target).length ? '' : pick(ids.get(f.target));
			case 'select': return pick(f.required ? f.values : ['', ...f.values, ...f.values]);
			case 'bool': return random() < 0.5 ? 1 : 0;
			case 'number': return Math.min(f.max ?? 90, Math.max(f.min ?? 0, Math.floor(random() * 90)));
			case 'json': return '{"n":' + i + '}';
			case 'date': return f.required || random() < 0.5 ? now : '';
			case 'autodate': return now;
			case 'email': return i + newId() + '@example.invalid';
			case 'url': return 'https://example.invalid';
			case 'password': return 'x';
			case 'file': return f.maxSelect > 1 ? '[]' : f.required ? 'a.glb' : '';
			default: return f.name === 'userId' ? pick(ids.get('users')) : (f.name === 'tokenKey' ? newId() + newId() + newId() + newId() : newId().slice(0, f.max || 15));
		}
	};
	// Companies and people first: every other table points to them.
	const order = [...new Map(['companies', 'users', 'drivers', 'programs', 'wallets', 'campaigns'].map((n) => tables.find((t) => t.name === n)).concat(tables).map((t) => [t.name, t])).values()];
	sqlite.exec('begin');
	for (const t of order) for (let i = 0; i < ROWS; i++) {
		const row = Object.fromEntries(t.fields.map((f) => [f.name, value(f, i)]));
		if (t.name === 'users') Object.assign(row, { role: ['admin', 'operator', 'driver', 'merchant', ''][i % 5] });
		if (t.name === 'companies') row.status = ['active', 'active', 'suspended', 'pending', ''][i % 5];
		const names = Object.keys(row);
		const { changes } = sqlite.prepare('insert or ignore into "' + t.name + '" (' + names.map((n) => '"' + n + '"').join(',') + ') values (' + names.map(() => '?').join(',') + ')').run(...Object.values(row));
		if (changes) ids.get(t.name).push(row.id);
	}

	sqlite.exec('commit');
	const lap = (name) => console.log((performance.now() / 1000).toFixed(1) + 's ' + name);
	lap('dados sorteados');
	postgres = await openPostgres({ seed: false });
	await postgres.exec("set session_replication_role = 'replica'");
	const people = [];
	for (const t of tables) for (const raw of sqlite.prepare('select * from "' + t.name + '"').all()) {
		const row = toRow(t, raw);
		if (t.type === 'auth') {
			row.auth_id = randomUUID();
			people.push(row);
		}
		const names = Object.keys(row);
		await postgres.query('insert into public."' + t.name + '" (' + names.map((n) => '"' + n + '"').join(',') + ') values (' + names.map((_, i) => '$' + (i + 1)).join(',') + ')', Object.values(row));
	}
	await postgres.exec("set session_replication_role = 'origin'");
	sqlite.close();
	lap('dados no Postgres');

	pocketbase = await openPocketBase(dir, password);
	const call = async (path, token, body) => {
		const r = await fetch(pocketbase.api + path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(token && { authorization: token }) }, ...(body && { body: JSON.stringify(body) }) });
		return { status: r.status, body: await r.json() };
	};
	const root = (await call('/api/collections/_superusers/auth-with-password', '', { identity: 'root@example.invalid', password })).body.token;
	assert.ok(root, 'superuser signs in');

	const viewers = [null, ...people];
	let compared = 0, seen = 0;
	const matrix = {};
	for (const person of viewers) {
		const token = person ? (await call('/api/collections/users/impersonate/' + person.id, root, { duration: 600 })).body.token : '';
		if (person) assert.ok(token, 'impersonates');
		await Promise.all(tables.map(async (t) => {
			const names = columnsOf(t).filter((f) => !f.hidden).map((f) => '"' + f.name + '"').join(', ');
			const before = [];
			for (let page = 1; ; page++) {
				const r = await call('/api/collections/' + t.name + '/records?perPage=500&skipTotal=1&page=' + page, token);
				if (r.status !== 200) break;
				before.push(...r.body.items.map((x) => x.id));
				if (r.body.items.length < 500) break;
			}
			const after = await as(postgres, person?.auth_id, (tx) => tx.query('select ' + names + ' from public."' + t.name + '"')).then((r) => r.rows.map((x) => x.id), (e) => { assert.match(e.message, /permission denied/); return []; });
			if (SERVER_ONLY.has(t.name)) { assert.equal(after.length, 0, t.name + ' stays on the server'); return; }
			assert.deepEqual(after.sort(), before.sort(), t.name + ' for ' + (person ? person.role || 'no role' : 'visitor') + ' ' + (person?.id || ''));
			compared++; seen += after.length;
			const key = person ? person.role || 'sem papel' : 'visitante';
			(matrix[t.name] ??= {})[key] = (matrix[t.name][key] || 0) + after.length;
		}));
	}

	lap('leituras comparadas');
	let refused = 0;
	for (const person of [null, ...['admin', 'operator', 'driver', 'merchant'].map((role) => people.find((p) => p.role === role))]) for (const t of tables) for (const sql of ['insert into public."' + t.name + '" default values', 'update public."' + t.name + '" set id = id', 'delete from public."' + t.name + '"', 'truncate public."' + t.name + '"']) {
		await assert.rejects(as(postgres, person?.auth_id, (tx) => tx.query(sql)), /permission denied/, sql); refused++;
	}
	for (const [table, column] of tables.flatMap((t) => t.fields.filter((f) => f.hidden && t.type !== 'auth').map((f) => [t.name, f.name])).concat([['users', 'auth_id']])) {
		await assert.rejects(as(postgres, people[0].auth_id, (tx) => tx.query('select "' + column + '" from public."' + table + '"')), /permission denied/, table + '.' + column); refused++;
	}
	if (process.argv.includes('--matriz')) console.table(matrix);
	console.log('ACESSO ok: ' + compared + ' comparações entre ' + viewers.length + ' pessoas e ' + tables.length + ' tabelas, ' + seen + ' linhas iguais, ' + refused + ' escritas e colunas recusadas');
} finally {
	await pocketbase?.close();
	await postgres?.close();
	rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}
