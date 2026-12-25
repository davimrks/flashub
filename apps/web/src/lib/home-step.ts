import { affordable, almostThere, highlights, type Benefit } from './benefits.ts';
import type { EvRecord } from './ev.ts';
import { waiting, type LoyaltyPrize } from './loyalty.ts';

type Code = { id: string; state: string; until: string; created: string };
export type Balance = { program: EvRecord; balance: number };

/** The one thing worth doing now, from the closest to a reward to the furthest. */
export type Step<C extends Code = Code> =
	| { kind: 'code'; code: C; more: number }
	/** A finished loyalty card, before the driver asks for the code. */
	| { kind: 'prize'; prize: LoyaltyPrize; more: number }
	| { kind: 'error' }
	| { kind: 'fits'; benefit: Benefit; more: number }
	| { kind: 'unlock'; benefit: Benefit; needs: 'car' | 'email' | 'both' }
	| { kind: 'close' | 'far'; benefit: Benefit }
	/** There are points, but nothing to trade them for right now. */
	| { kind: 'kept'; balances: Balance[] }
	/** Programs the driver can enter. */
	| { kind: 'join'; programs: EvRecord[] }
	/** Programs where the next charge earns points. */
	| { kind: 'zero' | 'first'; programs: EvRecord[] }
	| { kind: 'charge' };

type Situation<C extends Code> = {
	codes: C[];
	prizes?: LoyaltyPrize[];
	benefits: Benefit[];
	/** How many confirmed charges the driver has. */
	charges: number;
	wallets: EvRecord[];
	programs: EvRecord[];
	/** Companies that already have this driver on file. Their charges earn points even before the first wallet. */
	companies: ReadonlySet<string>;
	verified: boolean;
	needsVehicle: boolean;
	/** The benefits did not load, so nothing about them can be said. */
	failed?: boolean;
	now: number;
};

export function nextStep<C extends Code>({ codes, prizes = [], benefits, charges, wallets, programs, companies, verified, needsVehicle, failed, now }: Situation<C>): Step<C> {
	const ready = codes
		.filter(c => c.state === 'ready')
		.sort((a, b) => (a.until || '9999').localeCompare(b.until || '9999') || b.created.localeCompare(a.created));
	if (ready.length) return { kind: 'code', code: ready[0], more: ready.length - 1 };
	const won = waiting(prizes);
	if (won.length) return { kind: 'prize', prize: won[0], more: won.length - 1 };
	if (failed) return { kind: 'error' };

	const fits = highlights(benefits, now, 1)[0];
	if (fits) return { kind: 'fits', benefit: fits, more: benefits.filter(b => b.situation === 'fits').length - 1 };

	const blocked = benefits.find(affordable);
	if (blocked) return { kind: 'unlock', benefit: blocked, needs: verified ? 'car' : needsVehicle ? 'both' : 'email' };

	// An inactive program no longer earns, so it cannot be a goal.
	const goals = benefits.filter(b => b.balance > 0 && b.program?.status === 'active');
	const close = almostThere(goals.filter(b => b.balance * 2 >= b.cost));
	if (close) return { kind: 'close', benefit: close };
	const far = almostThere(goals);
	if (far) return { kind: 'far', benefit: far };

	const balances = wallets
		.flatMap(w => {
			const program = programs.find(p => p.id === w.program);
			return program && Number(w.balance) > 0 ? [{ program, balance: Number(w.balance) }] : [];
		})
		.sort((a, b) => b.balance - a.balance);
	if (balances.length) return { kind: 'kept', balances };

	const active = programs.filter(p => p.status === 'active' && Number(p.points_per_kwh) > 0);
	const joined = active.filter(p => wallets.some(w => w.program === p.id) || (p.scope === 'operator' && companies.has(p.company)));
	if (!charges) return { kind: 'first', programs: joined };
	if (joined.length) return { kind: 'zero', programs: joined };
	return active.length ? { kind: 'join', programs: active } : { kind: 'charge' };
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
