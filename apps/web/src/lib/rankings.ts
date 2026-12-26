import { evAction, money } from '@/lib/ev';

/** kg de CO₂ evitado estimado por kWh carregado (matriz elétrica brasileira vs. combustão). */
export const CO2_PER_KWH = 0.9;
/** Economia estimada em R$ por kWh frente a um veículo equivalente a combustão. */
export const ECONOMY_PER_KWH = 3.0;

export type RankingScope = 'global' | 'operator' | 'regional';
export type RankingMetric = 'kwh' | 'units' | 'co2' | 'economy' | 'charges';
export type PeriodPreset = 'today' | '7d' | '30d' | 'month' | 'year' | 'custom';

export const drives = { ev: '100% elétrico', hybrid: 'Híbrido', all: 'Todos' };
export type Drive = keyof typeof drives;

export type RankingEntry = {
  vehicle?: string;
  drive?: Drive;
	position: number;
	tied?: boolean;
	tiebreak?: number;
	tieScores?: number[];
	criteria?:string[];
	prizeCents?:number;
	key: string;
	userId: string;
	name: string;
	avatar: string;
	score: number;
	isMe: boolean;
	prevPosition: number | null;
	trend: 'up' | 'down' | 'same' | 'new';
};

export type RankingPoint = {
	at: string;
	position: number;
	score: number;
	leader: number;
};

export type RankingResult = {
  drive?: Drive;
  myVehicle?: string;
	entries: RankingEntry[];
	networks?: {id:string;name:string}[];
	network?: string;
	start?: string;
	end?: string;
	me: RankingEntry | null;
	total: number;
	leader: RankingEntry | null;
	updatedAt?: string;
	series?: RankingPoint[];
	needsRegion?: boolean;
	needsCompany?: boolean;
};

export const PERIOD_PRESETS: { id: PeriodPreset; label: string }[] = [
	{ id: 'today', label: 'Hoje' },
	{ id: '7d', label: '7 dias' },
	{ id: '30d', label: '30 dias' },
	{ id: 'month', label: 'Este mês' },
	{ id: 'year', label: 'Este ano' },
	{ id: 'custom', label: 'Escolher datas' },
];

export function computePeriod(preset: PeriodPreset, customStart?: string, customEnd?: string) {
	if (preset === 'custom') {
		const start = customStart ? new Date(`${customStart}T00:00:00`) : new Date(Date.now() - 30 * 86400000);
		const end = customEnd ? new Date(`${customEnd}T23:59:59.999`) : new Date();
		const dur = end.getTime() - start.getTime();
		return {
			start: start.toISOString(),
			end: end.toISOString(),
			prevStart: new Date(start.getTime() - dur - 1).toISOString(),
			prevEnd: new Date(start.getTime()-1).toISOString(),
		};
	}
	const now = new Date();
	const end = now;
	let start: Date;
	if (preset === 'today') {
		start = new Date();
		start.setHours(0, 0, 0, 0);
	} else if (preset === '7d') {
		start = new Date(now.getTime() - 7 * 86400000);
	} else if (preset === '30d') {
		start = new Date(now.getTime() - 30 * 86400000);
	} else if (preset === 'month') {
		start = new Date(now.getFullYear(), now.getMonth(), 1);
	} else {
		start = new Date(now.getFullYear(), 0, 1);
	}
	const dur = end.getTime() - start.getTime();
	return {
		start: start.toISOString(),
		end: end.toISOString(),
		prevStart: new Date(start.getTime() - dur - 1).toISOString(),
		prevEnd: new Date(start.getTime()-1).toISOString(),
	};
}

const formatNumber = (value:number)=>value.toLocaleString("pt-BR",{maximumFractionDigits:6});
export function formatScore(metric: RankingMetric, score: number): string {
	if (metric === 'kwh') return `${formatNumber(score)} kWh`;
	if (metric === 'units') return `${Math.round(score)} ${score===1?"estação":"estações"}`;
	if (metric === 'co2') return `${formatNumber(score)} kg CO₂`;
	if (metric === 'economy') return money(score);
	return `${Math.round(score)} ${score===1?"recarga":"recargas"}`;
}

/** For reading at a glance: two decimals at most, and never "0" for a real difference. */
export function shortScore(metric: RankingMetric, score: number): string {
	if (metric === 'units') return score + (score === 1 ? ' eletroposto' : ' eletropostos');
	if (metric !== 'kwh' && metric !== 'co2') return formatScore(metric, score);
	const unit = metric === 'kwh' ? ' kWh' : ' kg de CO₂';
	return score > 0 && score < 0.01 ? 'menos de 0,01' + unit : score.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + unit;
}

export async function fetchRankings(params: {
  drive?: Drive;
	network?: string;
	scope: RankingScope;
	metric: RankingMetric;
	preset: PeriodPreset;
	customStart?: string;
	customEnd?: string;
}): Promise<RankingResult> {
	const { start, end, prevStart, prevEnd } = computePeriod(params.preset, params.customStart, params.customEnd);
	const res = await evAction('rankings', { drive:params.drive, scope: params.scope, network:params.network, metric: params.metric, start, end, prevStart, prevEnd });
	return res as unknown as RankingResult;
}

/** The people after the ones already loaded, over exactly the same period. */
export async function moreRankings(loaded: RankingResult, params: { scope: RankingScope; metric: RankingMetric; network?: string }): Promise<RankingEntry[]> {
	const offset = loaded.entries.length;
	const start = Date.parse(loaded.start!), end = Date.parse(loaded.end!);
	const res = await evAction('rankings', {
		...params, drive: loaded.drive, offset, start: loaded.start, end: loaded.end,
		prevStart: new Date(start - (end - start) - 1).toISOString(), prevEnd: new Date(start - 1).toISOString(),
	});
	const known = new Set(loaded.entries.map(e => e.key));
	return (res.entries as RankingEntry[]).filter(e => !known.has(e.key));
}
