import { parseDate, whenText } from './network-format.ts';

export type InviteStage = 'waiting' | 'done' | 'late' | 'void';
export type Guest = { id: string; name: string; joined: string; until: string; finished: string; stage: InviteStage; network: string; points: number };
export type InviteNetwork = { company: string; id: string; name: string; color: string; logo: string; points: number };

const DAY = 864e5;
export const daysLeft = (until: string, now = Date.now()) => (until ? Math.max(0, Math.ceil((parseDate(until).getTime() - now) / DAY)) : 0);
const days = (n: number) => n + (n === 1 ? ' dia' : ' dias');
const dayOnly = (value: string, now: number) => whenText(value, now).split(',')[0];

export function guestText(g: Guest, now = Date.now()): string {
	if (g.stage === 'done') return (g.finished ? 'Recarregou ' + on(dayOnly(g.finished, now)) : 'Já recarregou') + (g.network ? ' na ' + g.network : '');
	if (g.stage === 'late') return 'O prazo de 30 dias acabou antes da primeira recarga';
	if (g.stage === 'void') return 'Já tinha recarregado antes do convite';
	const left = daysLeft(g.until, now);
	return 'Entrou ' + on(dayOnly(g.joined, now)) + '. ' + (!g.until ? 'Falta a primeira recarga na ' + g.network : left > 1 ? 'Restam ' + days(left) + ' para a primeira recarga' : 'Hoje é o último dia para a primeira recarga');
}
const on = (label: string) => (/^(hoje|ontem)$/.test(label) ? label : 'em ' + label);
/** How far the guest is: signed up, recharged, points given. */
export const guestSteps = (g: Guest) => (g.stage === 'done' ? 3 : 1);

export const inviteMessage = (url: string) => 'Estou juntando pontos nas minhas recargas com o Flashub. Crie sua conta por este link: quando você fizer a primeira recarga, nós dois ganhamos. ' + url;
export const reminder = (guest: Guest, url: string, now = Date.now()) => {
	const left = daysLeft(guest.until, now);
	return 'Oi, ' + guest.name + '! Sua primeira recarga pelo Flashub dá pontos para nós dois' + (left ? ', e ainda ' + (left === 1 ? 'dá tempo hoje' : 'restam ' + days(left)) : '') + '. ' + url;
};
export const pointsText = (n: number) => n.toLocaleString('pt-BR') + (n === 1 ? ' ponto' : ' pontos');
