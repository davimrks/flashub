import { json, withApi, apiError, readJsonBody } from '@/lib/api.server';
import { pocketbaseAdmin } from '@/lib/pocketbase-client.server';
import { pocketbaseAsUser } from '@/lib/pocketbase-public.server';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';

/**
 * Operator connections surface for the driver Profile's "MINHAS CONEXÕES".
 *
 * GET returns a sanitized list of operators and their integration status —
 * credentials (token, api_key, client_secret, access_token, refresh_token) are
 * never sent to the browser. Anyone can read the status (it carries no secrets);
 * only admins can configure, test, sync or disconnect (POST).
 */
type OperatorRow = {
	id: string;
	name: string;
	slug?: string;
	logo?: string;
	color?: string;
	website?: string;
	phone?: string;
	description?: string;
	status?: string;
};

type ConnectionRow = {
	id: string;
	name: string;
	provider?: string;
	base_url?: string;
	token?: string;
	version?: string;
	status?: string;
	auto_sync?: boolean;
	last_sync?: string;
	last_error?: string;
	last_sync_summary?: unknown;
	integration_type?: string;
	auth_method?: string;
	party_id?: string;
	country_code?: string;
	modules?: string[];
};

export type ConnectionStatus =
	| 'connected'
	| 'pending'
	| 'disconnected'
	| 'error'
	| 'syncing';

export type OperatorConnection = {
	operator: OperatorRow;
	connection: {
		id: string;
		integration_type: 'ocpi' | 'api' | null;
		status: ConnectionStatus;
		version?: string;
		base_url?: string;
		auto_sync: boolean;
		last_sync?: string;
		last_error?: string;
		last_sync_summary?: unknown;
		auth_method?: string;
		party_id?: string;
		country_code?: string;
		modules: string[];
	} | null;
};

const fileUrl = (collection: string, id: string, filename: string) =>
	`${POCKETBASE_API_URL}/api/files/${collection}/${id}/${filename}`;

const asString = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

const normalizeStatus = (raw?: string): ConnectionStatus => {
	switch (raw) {
		case 'connected':
			return 'connected';
		case 'error':
			return 'error';
		case 'disabled':
		case 'not_configured':
			return raw === 'disabled' ? 'disconnected' : 'pending';
		default:
			return 'disconnected';
	}
};

const readConnections = async (): Promise<OperatorConnection[]> => {
	const [operators, connections] = await Promise.all([
		pocketbaseAdmin.listRecords<OperatorRow>('station_operators', { perPage: 500, sort: 'name' }),
		pocketbaseAdmin.listRecords<ConnectionRow>('ocpi_connections', { perPage: 500, sort: '-created' }),
	]);

	const connByName = new Map<string, ConnectionRow>();
	const connByProvider = new Map<string, ConnectionRow>();
	for (const c of connections.items) {
		const key = (c.name || '').trim().toLowerCase();
		if (key) connByName.set(key, c);
		const prov = (c.provider || '').trim().toLowerCase();
		if (prov) connByProvider.set(prov, c);
	}

	return operators.items.map((op) => {
		const key = (op.name || '').trim().toLowerCase();
		const slug = (op.slug || '').trim().toLowerCase();
		const c = connByName.get(key) || connByProvider.get(slug) || connByProvider.get(key) || null;
		const logo = asString(op.logo);
		return {
			operator: {
				...op,
				logo: logo ? fileUrl('station_operators', op.id, logo) : undefined,
			},
			connection: c
				? {
						id: c.id,
						integration_type: (c.integration_type === 'api' ? 'api' : 'ocpi') as 'ocpi' | 'api',
						status: normalizeStatus(c.status),
						version: asString(c.version),
						base_url: asString(c.base_url),
						auto_sync: Boolean(c.auto_sync),
						last_sync: asString(c.last_sync),
						last_error: asString(c.last_error),
						last_sync_summary: c.last_sync_summary,
						auth_method: asString(c.auth_method),
						party_id: asString(c.party_id),
						country_code: asString(c.country_code),
						modules: Array.isArray(c.modules) ? (c.modules as string[]).map(String) : [],
					}
				: null,
		};
	});
};

/** Resolve the signed-in admin from the request, or 401/403. */
const requireAdmin = async (request: Request) => {
	const header = request.headers.get('authorization') || '';
	const token = header.startsWith('Bearer ') ? header.slice(7) : null;
	const authed = await pocketbaseAsUser(request, token);
	if (!authed) {
		throw apiError(401, 'Entre na sua conta para continuar.');
	}
	if (authed.user.getString('role') !== 'admin') {
		throw apiError(403, 'Apenas a administração pode gerenciar conexões.');
	}
	return authed;
};

/** Probe an operator endpoint server-side so the credential never reaches the browser. */
const testEndpoint = async (baseUrl?: string, token?: string): Promise<{ ok: boolean; detail: string }> => {
	if (!baseUrl) return { ok: false, detail: 'Endpoint não configurado.' };
	try {
		const url = new URL(baseUrl);
		const res = await fetch(url.toString(), {
			method: 'GET',
			headers: token ? { Authorization: `Token ${token}` } : {},
			signal: AbortSignal.timeout(8000),
			redirect: 'follow',
		});
		return { ok: res.ok, detail: `HTTP ${res.status} ${res.statusText}`.trim() };
	} catch (e) {
		return { ok: false, detail: (e as Error).message || 'Falha ao contactar o endpoint.' };
	}
};

export const loader = withApi(async () => {
	const data = await readConnections();
	return json(data);
});

export const action = withApi(async ({ request }) => {
	const { user } = await requireAdmin(request);
	const body = await readJsonBody<{ action: string; id?: string; payload?: Record<string, unknown> }>(request);
	const action = body.action;

	if (action === 'configure') {
		const p = body.payload || {};
		const data: Record<string, unknown> = {
			name: String(p.name || ''),
			provider: String(p.provider || ''),
			base_url: String(p.base_url || ''),
			token: String(p.token || ''),
			version: String(p.version || '2.2.1'),
			status: String(p.status || 'not_configured'),
			auto_sync: Boolean(p.auto_sync),
			integration_type: String(p.integration_type || 'ocpi'),
			auth_method: String(p.auth_method || ''),
			api_key: String(p.api_key || ''),
			client_id: String(p.client_id || ''),
			client_secret: String(p.client_secret || ''),
			access_token: String(p.access_token || ''),
			refresh_token: String(p.refresh_token || ''),
			party_id: String(p.party_id || ''),
			country_code: String(p.country_code || ''),
			modules: Array.isArray(p.modules) ? p.modules : [],
		};
		// A connection is only "connected" after a successful sync; a freshly
		// configured one stays pending until tested/synced.
		if (data.status === 'connected' && !p.id) data.status = 'not_configured';

		if (p.id) {
			const previous = await pocketbaseAdmin.getRecord<ConnectionRow>('ocpi_connections', String(p.id));
			for (const key of ['token','api_key','client_secret','access_token','refresh_token']) {
				if (!data[key] && data.base_url === previous.base_url) delete data[key];
			}
			await pocketbaseAdmin.updateRecord('ocpi_connections', String(p.id), data);
		} else {
			await pocketbaseAdmin.createRecord('ocpi_connections', data);
		}
		return json({ ok: true });
	}

	if (action === 'disconnect') {
		if (!body.id) return apiError(422, 'Informe a conexão.');
		await pocketbaseAdmin.updateRecord('ocpi_connections', body.id, { status: 'disabled' });
		return json({ ok: true });
	}

	if (action === 'test') {
		// For an existing connection, test the stored credentials (the browser
		// never receives the token). For an unsaved config, test the payload values.
		let baseUrl = asString(body.payload?.base_url);
		let token: string | undefined;
		const id = asString(body.id) || asString(body.payload?.id);
		if (id) {
			const rec = await pocketbaseAdmin.getRecord<ConnectionRow>('ocpi_connections', id);
			baseUrl = asString(rec.base_url) || baseUrl;
			token = asString(rec.token);
		} else {
			token = asString(body.payload?.token);
		}
		const result = await testEndpoint(baseUrl, token);
		if (id) {
			await pocketbaseAdmin.updateRecord('ocpi_connections', id, {
				status: result.ok ? 'connected' : 'error',
				last_error: result.ok ? '' : result.detail,
			});
		}
		return json(result);
	}

	if (action === 'sync') {
		if (!body.id) return apiError(422, 'Informe a conexão.');
		// The OCPI hook requires a `users` auth record (admin), so forward the
		// admin's own token via a raw request — the superuser client would be
		// rejected as a non-`users` identity.
		const header = request.headers.get('authorization') || '';
		const token = header.startsWith('Bearer ') ? header.slice(7) : '';
		const base = process.env.POCKETBASE_URL || 'http://localhost:8090';
		const res = await fetch(`${base}/api/ev/ocpi-sync`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
			body: JSON.stringify({ id: body.id }),
			signal: AbortSignal.timeout(30000),
		});
		const text = await res.text();
		let parsed: unknown = text;
		try {
			parsed = JSON.parse(text);
		} catch {
			/* keep raw text */
		}
		if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
		return json(parsed);
	}

	return apiError(422, 'Ação de conexão desconhecida.');
});
