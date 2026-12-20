import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

export type ConnectionStatus = 'connected' | 'pending' | 'disconnected' | 'error' | 'syncing';

export type OperatorConnection = {
	operator: {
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

export const STATUS_META: Record<ConnectionStatus, { label: string; cls: string; dot: string }> = {
	connected: { label: 'Conectada', cls: 'conn-connected', dot: '#22c55e' },
	pending: { label: 'Pendente de configuração', cls: 'conn-pending', dot: '#f59e0b' },
	disconnected: { label: 'Desconectada', cls: 'conn-disconnected', dot: '#9ca3af' },
	error: { label: 'Erro na conexão', cls: 'conn-error', dot: '#ef4444' },
	syncing: { label: 'Sincronizando', cls: 'conn-syncing', dot: '#3b82f6' },
};

export const INTEGRATION_LABEL: Record<string, string> = {
	ocpi: 'OCPI',
	api: 'API própria',
};

export async function fetchConnections(): Promise<OperatorConnection[]> {
	const res = await fetch('/api/connections', { headers: { 'Cache-Control': 'no-store' } });
	if (!res.ok) throw new Error('Não foi possível carregar as conexões.');
	return (await res.json()) as OperatorConnection[];
}

type ActionBody = { action: string; id?: string; payload?: Record<string, unknown> };

async function connectionAction(body: ActionBody): Promise<unknown> {
	const token = pb.authStore.token;
	const res = await fetch('/api/connections', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
		body: JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		const msg = (data as { error?: string }).error || `Não foi possível concluir a operação (${res.status}).`;
		throw new Error(msg);
	}
	return data;
}

export const configureConnection = (payload: Record<string, unknown>) =>
	connectionAction({ action: 'configure', payload });

export const disconnectConnection = (id: string) => connectionAction({ action: 'disconnect', id });

export const testConnection = (payload: Record<string, unknown>) =>
	connectionAction({ action: 'test', payload });

export const syncConnection = (id: string) => connectionAction({ action: 'sync', id });
