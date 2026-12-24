import { affordable, almostThere, highlights, type Benefit } from './benefits.ts';

type Code = { id: string; state: string; until: string; created: string };

/** The one thing worth doing now, from the closest to a reward to the furthest. */
export type Step<C extends Code = Code> =
	| { kind: 'code'; code: C; more: number }
	| { kind: 'fits' | 'unlock' | 'close'; benefit: Benefit }
	| { kind: 'charge' }
	| { kind: 'first' };

export function nextStep<C extends Code>({ codes, benefits, charges, now }: { codes: C[]; benefits: Benefit[]; charges: number; now: number }): Step<C> {
	const ready = codes
		.filter(c => c.state === 'ready')
		.sort((a, b) => (a.until || '9999').localeCompare(b.until || '9999') || b.created.localeCompare(a.created));
	if (ready.length) return { kind: 'code', code: ready[0], more: ready.length - 1 };

	const fits = highlights(benefits, now, 1)[0];
	if (fits) return { kind: 'fits', benefit: fits };

	const blocked = benefits.find(b => (b.situation === 'car' || b.situation === 'email') && affordable(b));
	if (blocked) return { kind: 'unlock', benefit: blocked };

	// "Close" means at least half way. Further than that, the number discourages more than it helps.
	const close = almostThere(benefits.filter(b => b.balance * 2 >= b.cost));
	if (close) return { kind: 'close', benefit: close };

	return charges ? { kind: 'charge' } : { kind: 'first' };
}

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' });

/** "Termina hoje", "Termina em 3 dias" or the date when there is still time. */
export function deadline(ends: string | undefined, now: number) {
	if (!ends) return '';
	const last = day.format(new Date(ends));
	const left = Math.round((Date.parse(last) - Date.parse(day.format(now))) / 86_400_000);
	if (left < 0) return 'Encerrada';
	if (left < 2) return left ? 'Termina amanhã' : 'Termina hoje';
	return left <= 14 ? 'Termina em ' + left + ' dias' : 'Até ' + last.split('-').reverse().join('/');
}
