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
	for (const point of points) {
		if (wallet !== 'all' && point.wallet !== wallet) continue;
		const amount = Number(point.amount);
		if (!Number.isFinite(amount)) continue;
		if (amount > 0) credits += amount;
		if (amount < 0) debits -= amount;
		if (
			direction === 'Todas' ||
			(direction === 'Entradas' && amount > 0) ||
			(direction === 'Saídas' && amount < 0)
		)
			rows.push(point);
	}
	return { rows, credits, debits };
}
