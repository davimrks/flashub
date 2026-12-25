import { example, recharge } from '../city/story.ts';

/** Fictional data of the driver's screen. It continues the recharge the visitor chose in the city. */
export const today = '2026-10-16';

type Connector = 'CCS2' | 'Tipo 2';
/** `at` is the place on the map picture, in percent. */
export const stations: { name: string; network: string; power: number; connector: Connector; price: number; hours: string; at: [number, number] }[] = [
	{ name: 'Alameda', network: example.network, power: 120, connector: 'CCS2', price: 1.9, hours: 'Aberto 24 horas', at: [49.4, 44.4] },
	{ name: 'Hospital', network: example.network, power: 60, connector: 'CCS2', price: 1.9, hours: 'Das 6h às 22h', at: [52.6, 27.6] },
	{ name: 'Shopping', network: 'Outra rede', power: 22, connector: 'Tipo 2', price: 1.5, hours: 'Das 8h às 22h', at: [39.7, 27.6] },
	{ name: 'Praia', network: 'Outra rede', power: 50, connector: 'CCS2', price: 1.7, hours: 'Aberto 24 horas', at: [75.0, 49.7] },
	{ name: 'Mercado', network: example.network, power: 60, connector: 'CCS2', price: 1.9, hours: 'Aberto 24 horas', at: [39.8, 74.2] },
	{ name: 'Parque', network: 'Outra rede', power: 22, connector: 'Tipo 2', price: 0, hours: 'Das 6h às 20h', at: [67.2, 75.9] },
];

const before: [day: string, station: string, kwh: number][] = [
	['2026-07-11', 'Praia', 28],
	['2026-07-24', 'Shopping', 19],
	['2026-08-07', 'Praia', 41],
	['2026-08-16', 'Shopping', 22],
	['2026-08-28', 'Praia', 37],
	['2026-09-09', 'Shopping', 16],
	['2026-09-19', 'Praia', 33],
	['2026-09-26', 'Mercado', 55],
	['2026-10-06', 'Praia', 33],
];
const weekdays = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const months = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

/** The ten recharges. The last one is the visitor's. */
export function visits(kwh: number) {
	return [...before, [today, example.station, kwh] as const].map(([day, station, energy]) => {
		const [, month, date] = day.split('-').map(Number);
		return {
			station,
			kwh: energy,
			cost: energy * stations.find((s) => s.name === station)!.price,
			weekday: weekdays[new Date(day + 'T12:00:00Z').getUTCDay()],
			date: `${date} de ${months[month - 1]}`,
		};
	});
}

export function summary(kwh: number) {
	const list = visits(kwh);
	return {
		count: list.length,
		kwh: sum(list.map((v) => v.kwh)),
		cost: sum(list.map((v) => v.cost)),
		fridays: list.filter((v) => v.weekday === 'sexta').length,
	};
}

/** Same rule as apps/pocketbase/pb_hooks/progression.js. `medals` is the XP the unlocked medals gave. */
export function level(count: number, kwh: number, places: number, medals: number) {
	const total = count * 20 + Math.floor(kwh) + places * 40 + medals;
	const done = Math.min(count, Math.floor((Math.sqrt(49 + (4 * total) / 25) - 7) / 2));
	return { level: done + 1, total, earned: total - 25 * done * (done + 7), required: 200 + 50 * done };
}

/** Before this recharge the driver already had three bronze medals: first recharge, 100 kWh and three stations. */
export const medalsBefore = 3 * 500;
export const tenthMedal = 1200;

export function experience(kwh: number) {
	const past = visits(kwh).slice(0, -1);
	const places = new Set(past.map((v) => v.station)).size;
	return {
		parts: [
			{ xp: 20, why: 'Toda recarga confirmada vale 20 XP.' },
			{ xp: Math.floor(kwh), why: `Cada kWh vale 1 XP. Foram ${kwh} nesta recarga.` },
			{ xp: 40, why: 'Foi a sua primeira vez em Alameda. Cada eletroposto novo vale 40 XP.' },
			{ xp: tenthMedal, why: 'Foi a sua décima recarga. Ela liberou a medalha Frequente, que vale 1.200 XP.' },
		],
		from: level(past.length, sum(past.map((v) => v.kwh)), places, medalsBefore),
		to: level(past.length + 1, summary(kwh).kwh, places + 1, medalsBefore + tenthMedal),
	};
}

/** `spent` means the offer of the café already left the balance. */
export function offers(kwh: number, spent: boolean) {
	const { generalBalance, afterDeal, networkBalance } = recharge(kwh);
	const general = spent ? afterDeal : generalBalance;
	return [
		{ name: 'O benefício do café', short: 'Café', cost: example.deal, wallet: 'Flashub Rewards', where: 'Vale só no Café da Alameda, ao lado do carregador.', balance: general, done: spent },
		{ name: '20% de desconto na recarga', short: 'Desconto', cost: 160, wallet: example.network, where: 'A rede confere o código. O app não muda o preço no carregador.', balance: networkBalance, done: false },
		{ name: 'Estúdio de concreto', short: 'Estúdio', cost: 60, wallet: 'Flashub Rewards', where: 'Um ambiente para a sua garagem virtual. Fica na sua coleção.', balance: general, done: false },
	];
}

export const measures = {
	kwh: { label: 'Energia', unit: ['kWh', 'kWh'], phrase: 'em energia' },
	count: { label: 'Recargas', unit: ['recarga', 'recargas'], phrase: 'em número de recargas' },
	places: { label: 'Eletropostos', unit: ['eletroposto', 'eletropostos'], phrase: 'em eletropostos visitados' },
} as const;
export type Measure = keyof typeof measures;

export function ranking(measure: Measure, kwh: number) {
	const total = summary(kwh);
	const people = [
		{ name: 'Você', kwh: total.kwh, count: total.count, places: 4 },
		{ name: 'Motorista 207', kwh: 412, count: 9, places: 6 },
		{ name: 'Motorista 064', kwh: 351, count: 14, places: 3 },
		{ name: 'Motorista 330', kwh: 298, count: 12, places: 5 },
		{ name: 'Motorista 118', kwh: 264, count: 11, places: 7 },
	];
	const order = [...people].sort((a, b) => b[measure] - a[measure]);
	const place = order.findIndex((p) => p.name === 'Você');
	return {
		people: people.map((p) => ({ name: p.name, value: p[measure], place: order.indexOf(p), share: p[measure] / order[0][measure] })),
		place,
		ahead: place ? { name: order[place - 1].name, gap: order[place - 1][measure] - order[place][measure] } : null,
	};
}

export const money = (n: number) => 'R$ ' + n.toFixed(2).replace('.', ',');
export const thousands = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
