import type { Merchant, Offer } from '@/components/hub';
import type { EvRecord } from './ev';
import type { MapStation } from './map-stations';

/** Why a benefit can or cannot be redeemed right now. The server still has the last word. */
export type Situation = 'fits' | 'missing' | 'join' | 'email' | 'car' | 'soldout';

export type Benefit = {
	id: string;
	name: string;
	description: string;
	cost: number;
	stock: number;
	origin: 'shop' | 'network' | 'general';
	/** Company that owns the wallet, empty for Flashub Rewards. */
	company: string;
	/** The driver already takes part in this network. */
	linked: boolean;
	program?: EvRecord;
	wallet?: EvRecord;
	offer?: Offer;
	shop?: Merchant;
	balance: number;
	missing: number;
	left: number;
	situation: Situation;
};

export type Shop = { shop: Merchant; kind: ShopKind; benefits: Benefit[] };
export type Place = { station: MapStation; name: string; shops: Shop[]; count: number; fits: number };

type Source = {
	records: Record<string, EvRecord[]>;
	user: EvRecord | null;
	needsVehicle?: boolean;
	operators: { id: string }[];
	merchants: Merchant[];
	offers: Offer[];
};

const order: Situation[] = ['fits', 'car', 'missing', 'email', 'join', 'soldout'];

export function listBenefits({ records, user, needsVehicle, operators, merchants, offers }: Source): Benefit[] {
	return records.rewards
		.flatMap((reward): Benefit[] => {
			const offer = offers.find(o => o.reward === reward.id);
			const shop = merchants.find(m => m.id === offer?.merchant);
			const program = records.programs.find(p => p.id === reward.program);
			if (reward.status !== 'active' || (reward.station_id && shop?.station !== reward.station_id)) return [];

			const wallet = records.wallets.find(w => w.program === reward.program && w.user === user?.id);
			const network = program?.scope === 'operator';
			const linked = network && program.status === 'active' && operators.some(o => o.id === program.company);
			const cost = Number(reward.points_cost) || 0;
			const balance = Number(wallet?.balance) || 0;
			const missing = Math.max(0, cost - balance);
			return [
				{
					id: reward.id,
					name: reward.name || 'Benefício',
					description: reward.description || '',
					cost,
					stock: Number(reward.stock) || 0,
					origin: shop ? 'shop' : network ? 'network' : 'general',
					company: network ? program.company : '',
					linked,
					program,
					wallet,
					offer,
					shop,
					balance,
					missing,
					left: Math.max(0, balance - cost),
					situation:
						!(reward.stock > 0) ? 'soldout'
						: !user?.verified ? 'email'
						: !wallet ? 'join'
						: missing ? 'missing'
						: needsVehicle ? 'car'
						: 'fits',
				},
			];
		})
		.sort((a, b) => order.indexOf(a.situation) - order.indexOf(b.situation) || a.missing - b.missing || a.cost - b.cost);
}

/** The balance covers it, even if the account still has a step to finish. */
export const affordable = (b: Benefit) => b.stock > 0 && !!b.wallet && !b.missing;

export function listPlaces(stations: MapStation[], merchants: Merchant[], benefits: Benefit[]): Place[] {
	return stations.map(station => {
		const shops = merchants
			.filter(m => m.station === station.id && m.active)
			.map((shop): Shop => {
				const own = benefits.filter(b => b.shop?.id === shop.id);
				return { shop, benefits: own, kind: shopKind(shop.name, own.map(b => b.name)) };
			})
			.sort((a, b) => b.benefits.filter(affordable).length - a.benefits.filter(affordable).length || b.benefits.length - a.benefits.length);
		const own = shops.flatMap(s => s.benefits);
		return { station, name: pointName(station), shops, count: own.filter(b => b.stock > 0).length, fits: own.filter(affordable).length };
	});
}

/** Registrations repeat the network before the place. Next to the network mark, only the place is needed. */
export function pointName({ name, operator_name: network }: Pick<MapStation, 'name' | 'operator_name'>) {
	const place = network && name.startsWith(network) ? name.slice(network.length).replace(/^[\s·|:,–-]+/, '') : name;
	return place || name;
}

/** Up to three benefits that fit the balance now, from different wallets and places when possible. */
export function highlights(benefits: Benefit[], now: number, limit = 3): Benefit[] {
	const rest = benefits.filter(b => b.situation === 'fits');
	const picked: Benefit[] = [];
	while (rest.length && picked.length < limit) {
		const score = (b: Benefit) =>
			(b.origin === 'shop' ? 2 : 0) +
			(picked.some(p => p.shop && p.shop.id === b.shop?.id) ? -4 : 0) +
			(picked.some(p => p.company === b.company) ? -1 : 0) +
			(picked.some(p => p.origin === b.origin) ? -1 : 0) +
			(picked.length && endsSoon(b.offer?.until, now) ? 1 : 0) +
			(b.cost ? 0.5 : 0);
		rest.sort((a, b) => score(b) - score(a) || a.cost - b.cost);
		picked.push(rest.shift()!);
	}
	return picked;
}

/** Address of a benefit inside the Benefits tab. */
export function benefitParams(b: Benefit): Record<string, string> {
	if (b.shop) return { aba: 'beneficios', tipo: 'merchant', ponto: b.shop.station, oferta: b.id };
	if (b.origin === 'network') return { aba: 'beneficios', tipo: 'operator', rede: b.company, oferta: b.id };
	return { aba: 'beneficios', tipo: 'general', oferta: b.id };
}

/** The benefit that needs the fewest points to be reached. An unconfirmed e-mail does not hide it. */
export function almostThere(benefits: Benefit[]): Benefit | undefined {
	return benefits.filter(b => b.stock > 0 && b.wallet && b.missing > 0).sort((a, b) => a.missing - b.missing)[0];
}

/** What a balance is good for: a benefit it already covers or, failing that, the closest one. */
export function goalOf(benefits: Benefit[], program: string, now: number): Benefit | undefined {
	const own = benefits.filter(b => b.program?.id === program);
	return highlights(own, now, 1)[0] ?? own.find(affordable) ?? almostThere(own);
}

/** Energy needed for the missing points, when the program pays per kWh. */
export function energyFor(points: number, program?: EvRecord) {
	const rate = Number(program?.points_per_kwh) || 0;
	return points > 0 && rate > 0 ? Math.ceil(points / rate) : 0;
}

export function endsSoon(until: string | undefined, now: number, days = 14) {
	if (!until) return false;
	const end = Date.parse(until.slice(0, 10) + 'T23:59:59-03:00');
	return end >= now && end - now <= days * 86_400_000;
}

const kinds = {
	cafe: /caf[eé]|cappuccino|espresso/i,
	bakery: /padaria|p[ãa]o\b|p[ãa]es|confeitaria|croissant/i,
	juice: /suco|vitamina|a[çc]a[ií]|smoothie/i,
	wash: /lava|est[ée]tica automotiva/i,
	food: /restaurante|lanch|almo[çc]o|pizza|burg|grill|cozinha|sandu[ií]che/i,
	pharmacy: /farm[áa]cia|drogaria/i,
	market: /mercado|conveni[êe]ncia|emp[óo]rio/i,
};
export type ShopKind = keyof typeof kinds | 'store';

/** Shops have no category yet, so the name decides and the offers help. */
export function shopKind(name: string, offers: string[] = []): ShopKind {
	for (const text of [name, ...offers]) {
		const found = (Object.keys(kinds) as (keyof typeof kinds)[]).find(kind => kinds[kind].test(text));
		if (found) return found;
	}
	return 'store';
}
