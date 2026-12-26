export const directions = ['Todas', 'Entradas', 'Saídas'] as const;
export type Direction = (typeof directions)[number];

type Movement = Record<string, unknown>;

/** Totals always describe the selected wallet. Tabs filter the rows only. */
export function summarizeLedger<T extends Movement>(
	points: readonly T[],
	wallet: string,
	direction: Direction,
) {
	const rows: T[] = [];
	let credits = 0;
	let debits = 0;
	let entries = 0;
	for (const point of points) {
		if (wallet !== 'all' && point.wallet !== wallet) continue;
		const amount = Number(point.amount);
		if (!Number.isFinite(amount)) continue;
		entries++;
		if (amount > 0) credits += amount;
		if (amount < 0) debits -= amount;
		if (
			direction === 'Todas' ||
			(direction === 'Entradas' && amount > 0) ||
			(direction === 'Saídas' && amount < 0)
		)
			rows.push(point);
	}
	return { rows, credits, debits, entries };
}

/** Level reached and the next one, from lines such as "Ouro: 500". Null when the program has no levels. */
export function levelOf(tiers: unknown, balance: number) {
	const levels = String(tiers || '')
		.split('\n')
		.flatMap(line => {
			const [name, value = ''] = line.split(':');
			const from = value.trim() ? Number(value) : NaN;
			return name.trim() && Number.isFinite(from) ? [{ name: name.trim(), from }] : [];
		})
		.sort((a, b) => a.from - b.from);
	if (!levels.length) return null;
	const next = levels.find(l => l.from > balance);
	return {
		name: levels.filter(l => l.from <= balance).at(-1)?.name ?? 'Essencial',
		next: next && { name: next.name, missing: next.from - balance },
	};
}

export type Kind = 'charge' | 'award' | 'invite' | 'spent' | 'expired' | 'undone' | 'other';
/** What a movement is about, from what the server writes in it. An unknown reason stays neutral. */
export function kindOf(row: Movement): Kind {
	const reason = String(row.reason || '').toLowerCase();
	if (/estorn|cancel|devol/.test(reason)) return 'undone';
	if (/expira|venc/.test(reason)) return 'expired';
	if (Number(row.amount) < 0) return 'spent';
	if (/indica|convite/.test(reason)) return 'invite';
	if (/conquista|miss|campanha|b[ôo]nus|fidelidade/.test(reason)) return 'award';
	return /recarga/.test(reason) ? 'charge' : 'other';
}

const zone = 'America/Sao_Paulo';
const hour = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
const when = (created: unknown) => new Date(String(created || '').replace(' ', 'T'));
export const clockOf = (created: unknown) => (Number.isNaN(when(created).getTime()) ? '' : hour.format(when(created)));
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone });
const dayName = new Intl.DateTimeFormat('pt-BR', { timeZone: zone, day: 'numeric', month: 'long' });
/** Consecutive movements of the same day, under the name of that day. */
export function byDay<T extends Movement>(rows: readonly T[], now: number): [string, T[]][] {
	const groups: [string, T[]][] = [];
	const today = dayKey.format(now), yesterday = dayKey.format(now - 86400000);
	for (const row of rows) {
		const at = when(row.created);
		const key = Number.isNaN(at.getTime()) ? '' : dayKey.format(at);
		const name = !key ? 'Sem data' : key === today ? 'Hoje' : key === yesterday ? 'Ontem' : dayName.format(at) + (key.slice(0, 4) === today.slice(0, 4) ? '' : ' de ' + key.slice(0, 4));
		if (groups.at(-1)?.[0] === name) groups.at(-1)![1].push(row);
		else groups.push([name, [row]]);
	}
	return groups;
}
