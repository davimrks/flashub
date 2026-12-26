/**
 * How the screens talk to Flashub. Reading goes straight to Supabase, which only shows each person what is theirs;
 * everything that changes something goes through the server, where the rules are.
 *
 * The session stays in this browser. Pages leave the server equal for everybody, so none of this may run in a server `loader`.
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { publicConfig } from './public-config';
import { cleanRow, columnsOf, type Row } from './rows';

const SESSION = 'flashub:sessao';
const PERSON = 'flashub:pessoa';
const PAGE = 1000;

/** Same shape for every failure. `status` is 0 when the server was not reached. */
export class RequestFailure extends Error {
	status: number;
	response: { message?: string; data?: Record<string, { message?: string }> };
	constructor(status: number, response: RequestFailure['response']) {
		super(response.message || 'Não foi possível concluir a operação.');
		this.status = status;
		this.response = response;
	}
}
type Failed = { message: string; status?: number; code?: string } | null;
const failure = (error: NonNullable<Failed>, status = error.status) => new RequestFailure(status ?? 0, { message: error.message });

let opened: SupabaseClient | undefined;
function supabase() {
	if (opened) return opened;
	const { url, key } = publicConfig();
	opened = createClient(url, key, { auth: { storageKey: SESSION, flowType: 'pkce', detectSessionInUrl: false } });
	opened.auth.onAuthStateChange((event) => { if (event === 'SIGNED_OUT') remember(null); });
	return opened;
}

// ---------- Who is signed in
const listeners = new Set<(user: Row | null) => void>();
const stored = () => {
	try { return localStorage.getItem(SESSION) ? JSON.parse(localStorage.getItem(PERSON) || 'null') as Row | null : null; } catch { return null; }
};
let person: Row | null = typeof window === 'undefined' ? null : stored();
const tell = (user: Row | null) => { person = user; listeners.forEach((listener) => listener(user)); };
function remember(user: Row | null) {
	if (user) localStorage.setItem(PERSON, JSON.stringify(user)); else localStorage.removeItem(PERSON);
	tell(user);
}
if (typeof window !== 'undefined') addEventListener('storage', (event) => { if (event.key === PERSON || event.key === SESSION) tell(stored()); });

export const session = {
	/** The person of this browser, or null. */
	get user() { return person; },
	onChange(listener: (user: Row | null) => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
	async token() { return (await supabase().auth.getSession()).data.session?.access_token || ''; },
};

// ---------- The server
type Call = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: FormData | Record<string, unknown> };
export async function call<T>(path: string, { method = 'POST', body }: Call = {}): Promise<T> {
	const token = person ? await session.token() : '';
	return send<T>(path, token, method, body);
}
async function send<T>(path: string, token: string, method = 'POST', body?: Call['body']): Promise<T> {
	const form = body instanceof FormData;
	const response = await fetch(path, {
		method, body: form ? body : body && JSON.stringify(body),
		headers: { ...(body && !form && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
	}).catch(() => { throw new RequestFailure(0, { message: 'Falha de conexão.' }); });
	const answer = await response.json().catch(() => ({}));
	if (response.ok) return answer as T;
	// The account was closed or signed out somewhere else.
	if (response.status === 401 && token && person) { await signOut(); location.reload(); }
	throw new RequestFailure(response.status, answer);
}

// ---------- Reading
type Reading = { newest?: boolean; order?: string; equal?: Record<string, string | boolean>; not?: Record<string, string>; limit?: number };
const query = (table: string, { newest, order, equal = {}, not = {} }: Reading) => {
	let q = supabase().from(table).select(columnsOf(table));
	for (const [name, value] of Object.entries(equal)) q = q.eq(name, value);
	for (const [name, value] of Object.entries(not)) q = q.neq(name, value);
	if (newest) q = q.order('created', { ascending: false });
	if (order) q = q.order(order);
	return q.order('id');
};
/** Every row this person may read. */
export async function readAll<T extends Row = Row>(table: string, reading: Reading = {}): Promise<T[]> {
	const rows: T[] = [];
	for (;;) {
		const { data, error, status } = await query(table, reading).range(rows.length, rows.length + PAGE - 1);
		if (error) throw failure(error, status);
		for (const row of data as unknown as Record<string, unknown>[]) rows.push(cleanRow<T>(table, row));
		if (data.length < PAGE) return rows;
	}
}
/** The first row that matches, or nothing. */
export async function readOne<T extends Row = Row>(table: string, equal: Reading['equal'], signal?: AbortSignal): Promise<T | undefined> {
	const one = query(table, { equal }).limit(1);
	const { data, error, status } = await (signal ? one.abortSignal(signal) : one);
	if (error) throw failure(error, status);
	const [row] = data as unknown as Record<string, unknown>[];
	return row && cleanRow<T>(table, row);
}

type Change = { action: 'create' | 'update' | 'delete'; record: Row };
const ACTIONS = { INSERT: 'create', UPDATE: 'update', DELETE: 'delete' } as const;
let channels = 0;
/** Tells what changes in a table while the screen is open. Returns how to stop. */
export function follow(table: string, on: (change: Change) => void) {
	const channel = supabase().channel(table + ':' + ++channels)
		.on('postgres_changes', { event: '*', schema: 'public', table }, (change) => on({ action: ACTIONS[change.eventType], record: cleanRow(table, change.eventType === 'DELETE' ? change.old : change.new) }))
		.subscribe();
	return () => { void supabase().removeChannel(channel); };
}

/** Address that opens a closed file for a few minutes. */
export async function openFile(bucket: 'modelos' | 'copilot', path: string) {
	const { data, error } = await supabase().storage.from(bucket).createSignedUrl(path, 300);
	if (error) throw failure(error);
	return data.signedUrl;
}

// ---------- What the administration changes by itself
export const saveRow = (table: string, id: string | undefined, body: FormData | Record<string, unknown>) =>
	call<Row>('/api/ev/records/' + table + (id ? '/' + id : ''), { method: id ? 'PATCH' : 'POST', body });
export const removeRow = (table: string, id: string) => call('/api/ev/records/' + table + '/' + id, { method: 'DELETE' });

// ---------- The account
/** Asks the server who this session is, and creates the driver the first time somebody arrives from Google. */
export async function refreshPerson() {
	const token = await session.token();
	if (!token) { remember(null); throw new RequestFailure(401, { message: 'Entre na sua conta para continuar.' }); }
	const { user, fresh } = await send<{ user: Row; fresh: boolean }>('/api/ev/session', token);
	remember(user);
	return { user, fresh };
}
/** When the server does not know the person, the session of Supabase cannot stay either. */
async function arrive() {
	try { return await refreshPerson(); } catch (error) { await signOut(); throw error; }
}
export async function signIn(email: string, password: string) {
	const { error } = await supabase().auth.signInWithPassword({ email, password });
	if (error) throw failure(error);
	return arrive();
}
export async function signUp(fields: Record<string, string | File>) {
	const form = new FormData();
	for (const [name, value] of Object.entries(fields)) form.append(name, value);
	await call('/api/ev/signup', { body: form });
	return signIn(String(fields.email), String(fields.password));
}
export async function signOut() {
	await supabase().auth.signOut({ scope: 'local' }).catch(() => {});
	remember(null);
}

/** Google is a choice of the project in Supabase. */
export async function googleReady() {
	const { url, key } = publicConfig();
	const response = await fetch(url + '/auth/v1/settings', { headers: { apikey: key } });
	return response.ok && (await response.json() as { external?: { google?: boolean } }).external?.google === true;
}
/** Leaves for Google and comes back to `back`, where `finishGoogle` receives the code. */
export async function signInWithGoogle(back: string) {
	const { error } = await supabase().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back } });
	if (error) throw failure(error);
}
export async function finishGoogle(code: string) {
	const { error } = await supabase().auth.exchangeCodeForSession(code);
	if (error) throw failure(error);
	return arrive();
}

/** Opens the link that arrived by e-mail. It works once. */
export async function openLink(type: 'magiclink' | 'recovery', code: string) {
	const { error } = await supabase().auth.verifyOtp({ token_hash: code, type });
	if (error) throw failure(error);
	return arrive();
}
export async function changePassword(password: string) {
	const { error } = await supabase().auth.updateUser({ password });
	if (error) throw failure(error);
}
export const askConfirmation = () => call('/api/ev/verify');
export const askPassword = (email: string) => call('/api/ev/recover', { body: { email } });

/** Changes the profile of who is signed in. */
export async function saveProfile<T extends Row = Row>(change: Record<string, unknown>) {
	const form = new FormData();
	for (const [name, value] of Object.entries(change)) if (value !== undefined) form.append(name, value instanceof File ? value : String(value));
	const user = await call<T>('/api/ev/profile', { body: form });
	remember(user);
	return user;
}
