/** Crests by level: name, first level, metal and shine. The last one evolves every 50 levels. */
export const crests = [
	['Madeira', 1, '#ae7443', '#ffdb99'],
	['Bronze', 11, '#be6333', '#ffd098'],
	['Prata', 21, '#8699b0', '#f2fcff'],
	['Ouro', 31, '#d69722', '#fff4a3'],
	['Platina', 41, '#41b4af', '#cbfff5'],
	['Diamante', 51, '#53a2ef', '#e8ffff'],
	['Ametista', 76, '#ab71f7', '#ffeaff'],
	['Estelar', 100, '#8ac121', '#f7ffb8'],
	['Supernova', 150, '#e2557c', '#ffe6ec'],
] as const;
const EVOLVES = 50;

/** The crest of a level: where it starts, where the next one starts and how much of it is done. */
export function crest(level: number) {
	const tier = Math.max(1, crests.filter(([, start]) => start <= level).length);
	const [name, first, base, shine] = crests[tier - 1];
	const age = tier === crests.length ? Math.floor((level - first) / EVOLVES) : 0;
	const from = first + age * EVOLVES;
	const next = crests[tier]?.[1] ?? from + EVOLVES;
	const hue = (345 + age * 137.508) % 360;
	return {
		tier,
		name: age ? name + ' ' + (age + 1) : name,
		base: age ? 'hsl(' + hue + ', 68%, 47%)' : base,
		shine: age ? 'hsl(' + hue + ', 95%, 85%)' : shine,
		from,
		next,
		growth: (level - from + 1) / (next - from),
	};
}
