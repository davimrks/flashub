import { errorText, evAction } from './ev';
import type { Guest, InviteNetwork } from './invite-text';
import { pocketbaseClient as pb } from './pocketbase-client';
import type { WorkspaceData } from './workspace-data';

export type Invites = { installed: boolean; code: string; days: number; networks: InviteNetwork[]; guests: Guest[]; mine: Guest | null };
export type InvitePeek = { name: string; days: number; networks: { name: string; points: number }[] };

export const inviteUrl = (code: string) => window.location.origin + '/convite/' + encodeURIComponent(code);

export async function loadInvites({ records, user }: WorkspaceData): Promise<Invites> {
	let old = false;
	try {
		const result = (await evAction('invite_status')) as unknown as Invites;
		if (result.installed) return result;
		old = true;
	} catch (error) {
		old = /não reconhecida/i.test((error as { response?: { message?: string } }).response?.message || '');
		if (!old) throw error;
	}
	// A server from before the single link still has one code per network.
	const own = records.drivers.filter(d => d.user === user?.id && d.referral_code);
	const paying = own.map(d => ({ d, program: records.programs.find(p => p.company === d.company && p.scope === 'operator') })).sort((a, b) => Number(b.program?.referral_points || 0) - Number(a.program?.referral_points || 0));
	const mine = new Set(own.map(d => d.id));
	return {
		installed: false, code: (paying[0]?.d.referral_code as string) || '', days: 0, mine: null,
		networks: paying.filter(p => Number(p.program?.referral_points) > 0).map(({ d, program }) => ({ company: d.company, id: d.company, name: program?.name || 'Rede', color: '#2a4438', logo: '', points: Number(program?.referral_points) })),
		guests: records.referrals.filter(r => mine.has(r.referrer) && r.status !== 'rejected').map(r => ({ id: r.id, name: 'Motorista', joined: r.created, until: '', finished: r.status === 'approved' ? r.updated : '', stage: r.status === 'approved' ? 'done' : 'waiting', network: records.programs.find(p => p.company === r.company)?.name || '', points: 0 }) as Guest),
	};
}
export const peekInvite = (code: string) => pb.send<InvitePeek>('/api/ev/invite/' + encodeURIComponent(code), { method: 'GET', requestKey: null });

// The invitation waits on the device while the person signs up, with a password or with Google.
const KEY = 'flashub:invite';
export function keepInvite(code: string) {
	try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* without storage the person can open the link again */ }
}
/** Tells the server who invited. Returns what the person should read, if anything. */
export async function joinWaiting(): Promise<string> {
	let code = '';
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as { code: string; at: number } | null;
		if (saved && Date.now() - saved.at < 7 * 864e5) code = saved.code;
	} catch { return ''; }
	if (!code) return '';
	try {
		const result = await evAction('invite_join', { code });
		localStorage.removeItem(KEY);
		return result.joined ? 'Convite de ' + result.name + ' guardado. Faça a primeira recarga e os dois ganham.' : '';
	} catch (error) {
		const status = (error as { status?: number }).status ?? 0;
		// Without connection it stays for the next visit.
		if (status < 400 || status >= 500) return '';
		localStorage.removeItem(KEY);
		return /não reconhecida/i.test(errorText(error)) ? '' : errorText(error);
	}
}
