type Step = { id: string; category: string; level: number; threshold: number; current: number; unlocked: boolean; unlocked_at: string; xp: number };

/** The badge closest to coming out: the biggest part already done. */
export function closest<T extends Step>(all: T[]): T | undefined {
	return all.filter(a => !a.unlocked && a.threshold > 0).sort((a, b) => b.current / b.threshold - a.current / a.threshold || a.threshold - b.threshold)[0];
}
/** Lit part of the cable that arrives at each badge of a track, from 0 to 1. */
export function reach(track: Step[], i: number): number {
	const step = track[i];
	if (step.unlocked) return 1;
	const before = i ? track[i - 1] : null;
	if (before && !before.unlocked) return 0;
	const start = before?.threshold ?? 0;
	// The badge sits in the middle of its own space, so the cable stops before it.
	return Math.max(0, Math.min(1, (step.current - start) / (step.threshold - start))) * 0.5;
}
/** The biggest unlock leads. The others are only counted. */
export const mainUnlock = <T extends Step>(fresh: T[]): T | undefined => [...fresh].sort((a, b) => b.xp - a.xp || b.level - a.level)[0];
const one: Record<string, [string, string]> = { charges: ['recarga', 'recargas'], energy: ['kWh', 'kWh'], explorer: ['eletroposto', 'eletropostos'] };
export const amountOf = (category: string, value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 0 }) + ' ' + one[category][value === 1 ? 0 : 1];
export function missingText(a: Step) {
	const left = Math.max(1, Math.ceil(a.threshold - a.current));
	return (left === 1 ? 'Falta ' : 'Faltam ') + amountOf(a.category, left);
}
export const reasonText = (a: Step) => (a.category === 'charges' ? amountOf('charges', a.threshold) + (a.threshold === 1 ? ' confirmada.' : ' confirmadas.') : a.category === 'energy' ? amountOf('energy', a.threshold) + ' carregados.' : a.threshold === 1 ? 'Primeiro eletroposto visitado.' : amountOf('explorer', a.threshold) + ' diferentes.');
