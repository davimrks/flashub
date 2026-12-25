/** The single fictional recharge the public page follows. Every scene reads its numbers from here. */
export const example = {
	station: 'Alameda',
	network: 'Rede Violeta',
	general: 40,
	wallet: 110,
	networkRate: 2,
	medal: 75,
	/** Points every offer of the café asks for. */
	deal: 60,
	expires: 'dia 31',
};

/** Points count the whole part of kWh times the program rate, as the server does. */
export const pointsFor = (kwh: number, rate: number) => Math.floor(kwh * rate);

export function recharge(kwh: number) {
	const general = pointsFor(kwh, 1);
	const network = pointsFor(kwh, example.networkRate);
	const generalBalance = example.general + general + example.medal;
	return {
		general,
		network,
		generalBalance,
		networkBalance: example.wallet + network,
		afterDeal: generalBalance - example.deal,
	};
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export type Side = 'general' | 'network';

/** The two columns of points beside the car. Each coin stands for some points, so both use the same scale. */
export const coins = {
	points: 4,
	height: 0.14,
	radius: 1.25,
	/** Height of the first coin over the street. */
	base: 0.75,
	columns: [
		{ side: 'general', x: 1.95, z: 3, coins: 25 },
		{ side: 'network', x: 4.85, z: 0.1, coins: 50 },
	] satisfies { side: Side; x: number; z: number; coins: number }[],
};
/** Coins already on a column. The last one may stand for less than its full value. */
export const coinsFor = (side: Side, kwh: number) => Math.ceil(pointsFor(kwh, side === 'general' ? 1 : example.networkRate) / coins.points);

/** What the network may give for a full loyalty card. The network decides. */
export const prizes = [
	{ short: 'Recarga grátis', card: 'uma grátis', gift: 'Grátis', name: '1 recarga grátis', limit: 'Até 20 kWh' },
	{ short: 'Desconto', card: '15% de desconto', gift: '15%', name: '15% na recarga', limit: 'Só na próxima' },
	{ short: 'Saldo', card: 'R$ 20 de saldo', gift: 'R$ 20', name: 'R$ 20 de saldo', limit: 'Para recarregar' },
	{ short: 'Pontos extras', card: '200 pontos extras', gift: '+200', name: '200 pontos extras', limit: 'No programa dela' },
];

/** What the café offers: a discount for points and the prize of its loyalty card. Each shop publishes its own. */
export const deals = [
	{ name: 'Combo café e lanche', off: '20% de desconto', ticket: '20% no combo', prize: 'combo grátis' },
	{ name: 'Café', off: 'O segundo pela metade', ticket: '2º café pela metade', prize: 'café grátis' },
	{ name: 'Almoço com sobremesa', off: 'R$ 10 de desconto', ticket: 'R$ 10 no almoço', prize: 'almoço grátis' },
];

/** Where each recharge of the loyalty card happened. The first two are the ones the driver already has. */
export const networkStamps = ['Mercado', 'Alameda', 'Hospital', 'Alameda', 'Mercado', 'Alameda', 'Hospital', 'Alameda', 'Mercado', 'Alameda'];

export const visitLimits = { min: 5, max: 12 };
export const inWords = (n: number) => ['Cinco', 'Seis', 'Sete', 'Oito', 'Nove', 'Dez', 'Onze', 'Doze'][n - visitLimits.min];
/** Stamps on a card after `share` of the scene went by, from the ones it starts with to the last one. */
export const stampsAt = (share: number, start: number, total: number) => start + Math.floor(Math.min(1, Math.max(0, share)) * (total - start) + 1e-6);
