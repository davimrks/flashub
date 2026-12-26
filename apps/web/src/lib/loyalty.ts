export type PrizeKind = 'free' | 'discount' | 'balance' | 'points' | 'product';
export type Prize = { kind: PrizeKind; value: number; name: string; label: string; short: string };
type Owner = { owner: 'network' | 'shop'; company: string; merchant: string; name: string; station: string; place: string; near: string };
export type Stamp = { place: string; at: string };
export type LoyaltyCard = Owner & {
	id: string;
	/** Published and able to receive stamps now. */
	live: boolean;
	joined: boolean;
	total: number;
	days: number;
	done: number;
	/** The shop already stamped this card today. */
	today: boolean;
	prize: Prize;
	stamps: Stamp[];
};
export type LoyaltyPrize = Owner & {
	id: string;
	card: string;
	prize: Prize;
	total: number;
	code: string;
	until: string;
	state: 'ready' | 'redeemed' | 'used' | 'credited' | 'expired';
	finished: string;
};

export const totals = { min: 5, max: 12 };
export const units = (owner: Owner['owner'], n: number) => n + ' ' + (owner === 'network' ? 'recarga' : 'visita') + (n === 1 ? '' : 's');
export const missing = (card: Pick<LoyaltyCard, 'total' | 'done'>) => card.total - card.done;

/** Dots per row, so that no row is left with one or two of them. */
export const columns = (total: number) => (total === 5 || total === 9 || total === 10 ? 5 : total === 7 || total === 8 ? 4 : 6);

/** Where and when the last stamp came from, when both are known. */
export function lastStamp(stamps: Stamp[]): string {
	const last = stamps.reduce<Stamp | undefined>((a, s) => (!a || s.at >= a.at ? s : a), undefined);
	const day = new Date(last?.at.replace(' ', 'T') || NaN);
	return last?.place && !isNaN(+day) ? 'Último carimbo: eletroposto ' + last.place.replace(/^eletroposto\s+/i, '') + ', ' + day.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }) + '.' : '';
}

/** Cards that can still move, from the closest to the prize to the furthest. */
export function moving(cards: LoyaltyCard[]): LoyaltyCard[] {
	return cards
		.filter((c) => c.live && (c.done > 0 || (c.owner === 'network' && c.joined)))
		.sort((a, b) => b.done / b.total - a.done / a.total || missing(a) - missing(b));
}

/** Finished cards waiting for the driver, the first to expire first. */
export const waiting = (prizes: LoyaltyPrize[]) => prizes.filter((p) => p.state === 'ready').sort((a, b) => a.until.localeCompare(b.until));

export const clock = (ms: number) => {
	const seconds = Math.max(0, Math.ceil(ms / 1000));
	return Math.floor(seconds / 60) + ' min ' + String(seconds % 60).padStart(2, '0') + ' s';
};
