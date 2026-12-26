import type { Drive, RankingEntry, RankingMetric, RankingPoint } from './rankings.ts';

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

/** The podium needs exactly three people on it. With a tie that adds a fourth, the list tells it better. */
export function podium(entries: RankingEntry[]) {
	const top = entries.filter(e => e.position <= 3);
	return top.length === 3 ? top : [];
}

/** What the top of the free ranking says about me. */
export type View = 'mine' | 'elsewhere' | 'invite';
/**
 * The kind of car I drive today decides first. Old charges with another car stay in their table,
 * but they do not make the car of today compete there.
 */
export function view(selected: Drive, own: Drive | undefined, placed: boolean): View {
	if (selected !== 'all' && own && own !== 'all' && own !== selected) return 'elsewhere';
	return placed ? 'mine' : 'invite';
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
