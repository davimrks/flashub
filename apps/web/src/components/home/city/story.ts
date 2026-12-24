/** The single fictional recharge the public page follows. Every scene reads its numbers from here. */
export const example = {
	station: 'Alameda',
	network: 'Rede Violeta',
	general: 40,
	wallet: 110,
	networkRate: 2,
	medal: 75,
	coffee: 60,
	code: 'EV-7K2M9QXA',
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
		afterCoffee: generalBalance - example.coffee,
	};
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
