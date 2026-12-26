import type { Drive, RankingEntry, RankingMetric } from './rankings.ts';

export type Reward = 'cash' | 'credit' | 'points';
export type Period = 'month' | 'bimester' | 'quarter' | 'semester' | 'year' | 'custom';
export type Sponsor = { name: string; company?: string; id?: string; color?: string; logo?: string; active: boolean };
export type Rules = {
	title: string;
	drive: 'ev' | 'hybrid';
	start: string;
	end: string;
	metric: RankingMetric;
	ties: RankingMetric[];
	/** One value per paid place: cents for money, points for points. */
	cents: number[];
	reward: Reward;
	period: Period;
	repeat: boolean;
	note: string;
};
/** My place. Without a position I am in, but no charge has counted yet. */
export type Mine = {
	joined: string;
	position?: number;
	tied?: boolean;
	score?: number;
	paid?: boolean;
	/** To the last paid place, or the lead over the first person outside it. */
	gap?: number | null;
	target?: number;
	/** Confirmed prize, once whoever runs the contest has checked the result. */
	amount: number | null;
	received: string;
};
export type Blocked = '' | 'role' | 'car' | 'drive' | 'network';
export type Contest = Rules & {
	id: string;
	version: number;
	/** People choose to join. The contests from before count everybody. */
	optin: boolean;
	edition: number;
	published: boolean;
	paused: string;
	closed: string;
	sponsor: Sponsor;
	people: number;
	blocked: Blocked;
	mine: Mine | null;
};
export type ContestEntry = RankingEntry & { charges: number; days: boolean[] };
export type ContestBoard = { now: string; drive: Drive | ''; contest: Contest; entries: ContestEntry[]; me: ContestEntry | null; total: number };

export const kinds = { ev: 'Elétricos', hybrid: 'Híbridos' };
export const periods: Record<Period, string> = { month: 'Mensal', bimester: 'Bimestral', quarter: 'Trimestral', semester: 'Semestral', year: 'Anual', custom: 'Datas escolhidas' };

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const round = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
/** "R$ 500", "R$ 12,50" or "1.500 pontos". */
export const worth = (reward: Reward, amount: number) =>
	reward === 'points' ? amount.toLocaleString('pt-BR') + (amount === 1 ? ' ponto' : ' pontos') : (amount % 100 ? brl : round).format(amount / 100).replace(/\s/g, ' ');
export const pot = (c: Rules) => c.cents.reduce((a, b) => a + b, 0);
/** The big number, with its unit apart. */
export const headline = (c: Rules & { sponsor: Sponsor }): [string, string] => [
	c.reward === 'points' ? pot(c).toLocaleString('pt-BR') : worth(c.reward, pot(c)),
	c.reward === 'cash' ? 'em dinheiro' : c.reward === 'credit' ? 'em saldo de recarga' : c.sponsor.company ? 'pontos da rede' : 'pontos Flashub Rewards',
];

export type Stage = 'soon' | 'open' | 'over';
export const stage = (c: Pick<Rules, 'start' | 'end'>, now: number): Stage => (Date.parse(c.start) > now ? 'soon' : Date.parse(c.end) <= now ? 'over' : 'open');

export function left(until: string, now: number) {
	const minutes = Math.max(0, Math.ceil((Date.parse(until) - now) / 60_000));
	return { days: Math.floor(minutes / 1440), hours: Math.floor(minutes / 60) % 24, minutes: minutes % 60 };
}
const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' });
export const dayOf = (iso: string) => day.format(new Date(iso));
/** A contest that ends at midnight had the day before as its last one. */
export const lastDay = (iso: string) => day.format(new Date(Date.parse(iso) - 1));
export function when(c: Rules, now: number) {
	const s = stage(c, now);
	if (s === 'soon') return 'Começa em ' + dayOf(c.start);
	if (s === 'over') return 'Terminou em ' + lastDay(c.end);
	const { days, hours, minutes } = left(c.end, now);
	if (days) return 'Termina em ' + days + (days === 1 ? ' dia' : ' dias');
	return 'Termina em ' + (hours ? hours + ' h' + (minutes ? ' ' + minutes + ' min' : '') : minutes + ' min');
}

/** Someone who may press "Participar" now. */
export const canJoin = (c: Contest, now: number) => c.optin && !c.mine && !c.blocked && !c.paused && stage(c, now) !== 'over';

/** Why the person is out, and where to solve it. */
export function reason(c: Contest, drive: Drive | ''): { text: string; to?: string; label?: string } | null {
	switch (c.blocked) {
		case 'drive': return { text: (c.drive === 'ev' ? 'Só para elétricos. ' : 'Só para híbridos. ') + (drive === 'hybrid' ? 'Seu carro é híbrido.' : 'Seu carro é elétrico.') };
		case 'network': return { text: 'Entre na ' + c.sponsor.name + ' para disputar.', to: '/motorista?aba=programas', label: 'Ver a rede' };
		case 'car': return { text: 'Cadastre um carro elétrico ou híbrido do catálogo para disputar.', to: '/motorista?aba=perfil&veiculo=1', label: 'Cadastrar carro' };
		case 'role': return { text: 'Só motoristas participam das disputas.' };
		default: return null;
	}
}

export const filters = { all: 'Todas', open: 'Posso participar', mine: 'Estou dentro', ev: 'Elétricos', hybrid: 'Híbridos', over: 'Encerradas' };
export type Filter = keyof typeof filters;
export function pick(list: Contest[], filter: Filter, now: number) {
	const fits = (c: Contest) => {
		const over = stage(c, now) === 'over';
		if (filter === 'over') return over;
		if (over) return false;
		return filter === 'all' || (filter === 'open' ? canJoin(c, now) : filter === 'mine' ? !!c.mine : c.drive === filter);
	};
	const found = list.filter(fits);
	return filter === 'over' ? found.reverse() : found.sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || Number(canJoin(b, now)) - Number(canJoin(a, now)));
}

/** Points are not money, so money always counts as the bigger prize. */
const size = (c: Contest) => (c.reward === 'points' ? 0 : 1e12) + pot(c);
/** How far from being paid, from 0 (already there) to 1. */
const distance = (m: Mine) => (m.paid ? 0 : m.position && m.target ? (m.gap ?? 0) / m.target : 1);
const running = (list: Contest[], now: number) => list.filter(c => stage(c, now) !== 'over');
const closest = (list: Contest[], now: number) => running(list, now).filter(c => c.mine).sort((a, b) => distance(a.mine!) - distance(b.mine!))[0];
const biggest = (list: Contest[], now: number) => running(list, now).filter(c => canJoin(c, now)).sort((a, b) => size(b) - size(a))[0];

/** On top of the page: the biggest prize within reach, then the one where I am closest, then what can only be watched. */
export const featured = (list: Contest[], now: number): Contest | undefined => biggest(list, now) ?? closest(list, now) ?? running(list, now).sort((a, b) => size(b) - size(a))[0];
/** The shortcut in the free ranking: where I already am comes first. */
export const shortcut = (list: Contest[], now: number): Contest | undefined => closest(list, now) ?? biggest(list, now);

export type Zone = 1 | 2 | 3 | 'paid' | 'near' | undefined;
/** Paid places, and the two people right behind them. */
export function zone(position: number, places: number): Zone {
	if (position <= places) return position <= 3 ? (position as 1 | 2 | 3) : 'paid';
	return position <= places + 2 ? 'near' : undefined;
}

/** Only what really happened since the last visit: crossing into the prize, or climbing. */
export function moment(before: number | undefined, position: number | undefined, places: number): 'prize' | 'up' | null {
	if (!before || !position || position >= before) return null;
	return before > places && position <= places ? 'prize' : 'up';
}

const MONTHS = { month: 1, bimester: 2, quarter: 3, semester: 6, year: 12 };
/** Same rule as the server: same day, Brasília time, and the last day when the month is short. */
export function endOf(start: string, period: Period, custom: string) {
	if (period === 'custom') return custom;
	if (!start) return '';
	const zone = 3 * 3_600_000;
	const at = new Date(Date.parse(start) - zone);
	const date = at.getUTCDate();
	at.setUTCDate(1);
	at.setUTCMonth(at.getUTCMonth() + MONTHS[period]);
	at.setUTCDate(Math.min(date, new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, 0)).getUTCDate()));
	return new Date(at.getTime() + zone).toISOString();
}
