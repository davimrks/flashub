import { evAction, type EvRecord } from '@/lib/ev';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';

/** on: connected · code: connected, but the network did not send the client code · found: waiting for one tap · ready: live, not found · waiting: the network is not connected to Flashub. */
export type NetworkState = 'on' | 'code' | 'found' | 'ready' | 'waiting';
export type Network = { id: string; name: string; color: string; logo: string; state: NetworkState; wished: boolean; company?: string; since?: string; trouble?: boolean };
export type Recharge = { id: string; at: string; kwh: number; place: string; network: string; name: string; cancelled: boolean; automatic: boolean; points: number; general: number };
export type LiveState = 'charging' | 'ended' | 'review' | 'done' | 'undone';
export type Live = { id: string; company: string; place: string; started: string; kwh: number; state: LiveState; points: number; general: number };
export type Connections = { installed: boolean; verified: boolean; networks: Network[]; recharges: Recharge[]; live: Live[] };

export type Check = { label: string; ok: boolean; why: string };
export type Received = { id: string; status: string; reason: string; code: string; place: string; ended: string; kwh: number; amount: number };
export type NetworkPanel = {
	/** identity: the network of the map this company is. Without it, the driver would not find the network. */
	company: { id: string; name: string; identity: boolean };
	link: null | {
		stage: 'keys' | 'test' | 'live' | 'off'; url: string; version: string; code: string; agreement: string; tested: string; since: string;
		pushes: boolean; signal: string; failing: string; trouble: boolean; problem: string; next: string;
	};
	test: (Received & { checks: Check[] }) | null;
	today: number;
	clients: { total: number; connected: number; coded: number; missing: string[] };
	totals: { review: number; unmatched: number };
	review: Received[]; unmatched: Received[]; recent: Received[];
};

export async function loadConnections(): Promise<Connections> {
	try {
		return (await evAction('network_mine')) as unknown as Connections;
	} catch (error) {
		// A server from before this screen still has the public list of networks.
		if (!/não reconhecida/i.test((error as { response?: { message?: string } }).response?.message || '')) throw error;
		const brands = await pb.collection('station_operators').getFullList<EvRecord>({ filter: 'status = "active"', sort: 'name' });
		return { installed: false, verified: true, recharges: [], live: [], networks: brands.map(b => ({ id: b.id, name: b.name || '', color: b.color, logo: b.logo, state: 'waiting', wished: false })) };
	}
}
/** Requests that make the server call the network or send an e-mail. */
export const networkCall = <T,>(action: 'start' | 'handshake' | 'pull', data: Record<string, unknown>) =>
	pb.send<T>('/api/ev/network', { method: 'POST', body: { action, ...data }, requestKey: null });
