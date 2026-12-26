/** The whole server over the local stand-in of Supabase, in this same process. */
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { createApi } from '../index.mjs';
import { fileURLToPath } from 'node:url';
import { startSupabase } from '../../../tools/supabase/stand-in.mjs';

/** Asking for everything is refused: some columns never leave the server. */
const tables = JSON.parse(readFileSync(new URL('../../web/src/lib/tables.json', import.meta.url), 'utf8'));

export async function startServer(extra = {}) {
	const supabase = await startSupabase();
	const app = express();
	const http = createServer(app);
	await new Promise((done) => http.listen(0, '127.0.0.1', done));
	const web = 'http://127.0.0.1:' + http.address().port;
	const env = { ...process.env, ...supabase.env, FLASHUB_JOBS: 'off', FLASHUB_KEYS_SECRET: randomBytes(16).toString('hex'), FLASHUB_OCPI_LOCAL: '1', FLASHUB_OCPI_URL: web, FLASHUB_APP_URL: web, ...extra };
	const logs = [];
	const api = await createApi({ env, doors: fileURLToPath(new URL('./doors.js', import.meta.url)), log: (...line) => logs.push(line) });
	app.use(api.router);
	const browser = () => createClient(supabase.url, supabase.env.SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
	const password = randomBytes(12).toString('hex');
	const signIn = async (email, pass = password) => {
		const { data, error } = await browser().auth.signInWithPassword({ email, password: pass });
		if (error) throw error;
		return data.session.access_token;
	};
	const save = (table, data) => api.run('test_save', { table, data });
	return {
		supabase, api, web, browser, logs, password, signIn, save,
		patch: (table, id, data) => api.run('test_patch', { table, id, data }),
		list: (table, filter = '') => api.run('test_list', { table, filter }),
		/** What the browser of somebody reads straight from the tables. */
		async rows(table, token) {
			const r = await fetch(supabase.url + '/rest/v1/' + table + '?select=' + Object.keys(tables[table] || { id: 1 }).join(','), { headers: { apikey: supabase.env.SUPABASE_PUBLISHABLE_KEY, ...(token && { authorization: 'Bearer ' + token }) } });
			return { status: r.status, items: r.ok ? await r.json() : [] };
		},
		async person(key, role = 'driver', extra = {}) {
			const user = await save('users', { name: key + ' Teste', email: key + '@example.test', role, verified: true, password, ...(role === 'driver' && { avatar: 'a.png' }), ...extra });
			return { ...user, key, token: await signIn(key + '@example.test') };
		},
		async close() { http.closeAllConnections(); http.close(); await api.close(); await supabase.close(); },
	};
}
