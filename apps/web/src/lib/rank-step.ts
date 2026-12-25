import type { RankingEntry, RankingMetric, RankingPoint } from './rankings.ts';

/** Difference between two results without floating-point dust. */
export const gapTo = (target: number, score: number) => Math.max(0, Number((target - score).toFixed(6)));

export type Standing =
	/** No confirmed charge in this selection. */
	| { kind: 'out' }
	/** The only one here. */
	| { kind: 'alone' }
	/** `rival` is who comes right behind. */
	| { kind: 'lead'; rival: RankingEntry; gap: number }
	| { kind: 'tied'; rival?: RankingEntry; gap: number }
	/** `rival` is who comes right ahead. A gap of zero means the order came from the tie-break. */
	| { kind: 'podium' | 'close' | 'fell' | 'climb'; rival: RankingEntry; gap: number }
	/** Below the published list the neighbours are unknown, so `rival` is the leader. */
	| { kind: 'below'; rival: RankingEntry; gap: number };

export function standing(me: RankingEntry | null, entries: RankingEntry[]): Standing {
	if (!me) return { kind: 'out' };
	const ahead = entries.filter(e => e.position < me.position).at(-1);
	if (me.tied) return { kind: 'tied', rival: ahead, gap: ahead ? gapTo(ahead.score, me.score) : 0 };
	if (me.position === 1) {
		const behind = entries.find(e => e.position > 1);
		return behind ? { kind: 'lead', rival: behind, gap: gapTo(me.score, behind.score) } : { kind: 'alone' };
	}
	if (!ahead) return { kind: 'out' };
	if (!entries.some(e => e.isMe)) return { kind: 'below', rival: entries[0], gap: gapTo(entries[0].score, me.score) };
	const gap = gapTo(ahead.score, me.score);
	if (me.position <= 3 && entries.length >= 3) return { kind: 'podium', rival: ahead, gap };
	if (me.prevPosition != null && me.prevPosition < me.position) return { kind: 'fell', rival: ahead, gap };
	// "Close" only when four fifths of the way are done. Further than that the title would lie.
	return { kind: me.score * 5 >= ahead.score * 4 ? 'close' : 'climb', rival: ahead, gap };
}

/** Two ahead, me, two behind. Near an edge the window slides so it still shows five. */
export function around(entries: RankingEntry[], each = 2) {
	const at = entries.findIndex(e => e.isMe);
	if (at < 0) return [];
	const size = each * 2 + 1;
	const from = Math.max(0, Math.min(at - each, entries.length - size));
	return entries.slice(from, from + size);
}

/** The podium needs exactly three people on it. With a tie that adds a fourth, the list tells it better. */
export function podium(entries: RankingEntry[]) {
	const top = entries.filter(e => e.position <= 3);
	return top.length === 3 ? top : [];
}

export type Dispute =
	| { kind: 'soon' }
	| { kind: 'other-drive' }
	| { kind: 'open' }
	| { kind: 'paid'; position: number; cents: number }
	| { kind: 'tied'; position: number; paid: boolean }
	/** `last` is the last paid position and `gap` what is missing to reach it, when it is within reach. */
	| { kind: 'unpaid'; position: number; last: number; gap?: number };

/** Where the person stands in a contest with prizes. */
export function dispute({ cents, soon, me, entries, eligible }: { cents: number[]; soon: boolean; me: RankingEntry | null; entries: RankingEntry[]; eligible: boolean }): Dispute {
	if (!me) return !eligible ? { kind: 'other-drive' } : soon ? { kind: 'soon' } : { kind: 'open' };
	if (me.tied) return { kind: 'tied', position: me.position, paid: me.position <= cents.length };
	if (me.position <= cents.length) return { kind: 'paid', position: me.position, cents: cents[me.position - 1] };
	const last = entries.filter(e => e.position <= cents.length).at(-1);
	// Same rule as the benefits: less than half way, the number discourages more than it helps.
	return { kind: 'unpaid', position: me.position, last: cents.length, gap: last && me.score * 2 >= last.score ? gapTo(last.score, me.score) : undefined };
}

export type Cheer = 'podium' | 'up' | null;

/** Celebrates only what changed since the last visit, never a first visit nor a shared position. */
export function cheer(before: number | undefined, me: RankingEntry | null): Cheer {
	if (!before || !me || me.tied || me.position >= before) return null;
	return before > 3 && me.position <= 3 ? 'podium' : 'up';
}

/** Days without a position yet are left out, so the line starts at the first charge. */
export const placed = (series: RankingPoint[] = []) => series.filter(p => p.position > 0);

const recipe: Record<RankingMetric, { rule: string; sum: string; tie: string; estimate?: string }> = {
	kwh: { rule: 'Quem soma mais energia', sum: 'Uma recarga de 12 kWh e outra de 18 somam 30 kWh.', tie: 'quem fez mais recargas' },
	charges: { rule: 'Quem faz mais recargas', sum: 'Duas recargas no mesmo lugar contam como duas.', tie: 'quem somou mais energia' },
	units: { rule: 'Quem usa mais eletropostos diferentes', sum: 'Três recargas no mesmo eletroposto contam como um.', tie: 'quem somou mais energia' },
	co2: { rule: 'Quem evita mais CO₂, em estimativa', sum: 'Cada 10 kWh valem 9 kg de CO₂ evitado, em estimativa.', tie: 'quem fez mais recargas', estimate: 'Estimativa de 0,9 kg de CO₂ por kWh, na comparação com um carro a combustão. Não é uma medição oficial.' },
	economy: { rule: 'Quem economiza mais, em estimativa', sum: 'Cada 10 kWh valem R$ 30 de economia, em estimativa.', tie: 'quem fez mais recargas', estimate: 'Estimativa de R$ 3 por kWh, na comparação com um carro a combustão. Esse valor não é um prêmio.' },
};
export const explain = (metric: RankingMetric) => recipe[metric];
