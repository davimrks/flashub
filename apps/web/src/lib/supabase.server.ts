/** What the pages read and do on the server. The rules live in `apps/api`, which `server.ts` opens in this same process. */
import { createClient } from '@supabase/supabase-js';
import { publicConfig } from './public-config';
import { cleanRow, columnsOf, type Row } from './rows';

type Who = { uid: string; email: string; name: string; proof: string };
type RulesServer = {
	run<T>(door: string, input?: Record<string, unknown>): Promise<T>;
	accounts: { read(token: string): Promise<Who | null> };
	files: { keep(table: string, id: string, files: File[]): Promise<string[]>; link(table: string, path: string): Promise<string> };
};

export function rulesServer(): RulesServer {
	const { flashubApi } = globalThis as { flashubApi?: RulesServer };
	if (!flashubApi) throw new Error('O servidor das regras não está aberto.');
	return flashubApi;
}

/** Tables as a visitor sees them or, with a token, as that person does. */
export const tables = (token?: string) => {
	const { url, key } = publicConfig();
	const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, ...(token && { global: { headers: { Authorization: 'Bearer ' + token } } }) });
	return (table: string) => client.from(table).select(columnsOf(table));
};

/** Answer of a query with the values as the screens expect them. */
export async function rowsOf<T extends Row = Row>(table: string, query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
	const { data, error } = await query;
	if (error) throw new Error('Leitura de ' + table + ': ' + error.message);
	return (data as Record<string, unknown>[]).map((row) => cleanRow<T>(table, row));
}

/** The person whose token the browser sent, or null. */
export async function personOf(request: Request): Promise<{ user: Row; token: string } | null> {
	const token = (request.headers.get('authorization') || '').replace(/^Bearer /i, '').trim();
	const who = token && await rulesServer().accounts.read(token);
	if (!who) return null;
	const { user } = await rulesServer().run<{ user: Row }>('session', { ...who, proof: '' });
	return { user, token };
}
