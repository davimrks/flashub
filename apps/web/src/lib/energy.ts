type Charge = { kwh: number; amount: number; occurred: string };

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'America/Sao_Paulo' });
const weekdays = Array.from({ length: 7 }, (_, i) => weekday.format(Date.UTC(2026, 0, 4 + i, 15)));
const MIN_FOR_A_HABIT = 4;

/** Sunday is 0. */
export const weekdayOf = (occurred: string) => weekdays.indexOf(weekday.format(new Date(occurred)));
/** Null when the charge has no price. */
export const priceOf = (c: Charge) => (Number(c.amount) > 0 && Number(c.kwh) > 0 ? Number(c.amount) / Number(c.kwh) : null);
const range = (values: number[]) => (values.length ? { min: Math.min(...values), max: Math.max(...values) } : null);

/** Everything the energy panel says about the confirmed charges. */
export function energyFacts(charges: readonly Charge[]) {
	const kwh = charges.reduce((sum, c) => sum + (Number(c.kwh) || 0), 0);
	const amount = charges.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
	// A charge without a price says nothing about the price of energy.
	const paid = charges.filter(c => priceOf(c) !== null);
	const paidKwh = paid.reduce((sum, c) => sum + Number(c.kwh), 0);

	const times = weekdays.map((_, i) => charges.filter(c => weekdayOf(c.occurred) === i).length);
	const most = Math.max(...times);
	const leads = charges.length >= MIN_FOR_A_HABIT && times.filter(n => n === most).length === 1;
	const dayIndex = leads ? times.indexOf(most) : -1;

	return {
		count: charges.length,
		kwh,
		amount,
		averageKwh: charges.length ? kwh / charges.length : 0,
		averageAmount: charges.length ? amount / charges.length : 0,
		pricePerKwh: paidKwh ? paid.reduce((sum, c) => sum + Number(c.amount), 0) / paidKwh : null,
		/** Null until there is one day that clearly leads. */
		day: leads ? weekdays[dayIndex][0].toUpperCase() + weekdays[dayIndex].slice(1) : null,
		dayIndex,
		dayCount: leads ? most : 0,
		kwhRange: range(charges.map(c => Number(c.kwh) || 0)),
		priceRange: range(paid.map(c => priceOf(c)!)),
	};
}
