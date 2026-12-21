import { useId, type ReactNode } from 'react';

const metals = [
	['Madeira', '#ae7443', '#ffdb99'],
	['Bronze', '#be6333', '#ffd098'],
	['Prata', '#8699b0', '#f2fcff'],
	['Ouro', '#d69722', '#fff4a3'],
	['Platina', '#41b4af', '#cbfff5'],
	['Diamante', '#53a2ef', '#e8ffff'],
	['Ametista', '#ab71f7', '#ffeaff'],
	['Estelar', '#8ac121', '#f7ffb8'],
];

export function crest(level: number) {
	const tier = Math.floor(Math.sqrt(level));
	const [name, base, shine] = metals[Math.min(tier, metals.length) - 1];
	const age = Math.max(0, tier - metals.length);
	const hue = (age * 137.508) % 360;
	return {
		tier,
		name: age ? name + ' ' + (age + 1) : name,
		base: age ? 'hsl(' + hue + ', 68%, 47%)' : base,
		shine: age ? 'hsl(' + hue + ', 95%, 85%)' : shine,
		next: (tier + 1) ** 2,
		growth: (level - tier ** 2 + 1) / (2 * tier + 1),
	};
}

export function LevelCrest({ level, children }: { level: number; children: ReactNode }) {
	const id = useId();
	const { name, tier, base, shine, growth } = crest(level);
	const metal = 'url(#' + id + ')';
	return (
		<span className="level-crest" title={name + ' · Nível ' + level}>
			{children}
			<svg viewBox="0 0 120 120" aria-hidden="true">
				<defs>
					<linearGradient id={id} x2="0.3" y2="1">
						<stop stopColor={shine} />
						<stop offset=".35" stopColor={base} />
						<stop offset=".63" stopColor={shine} />
						<stop offset="1" stopColor={base} />
					</linearGradient>
				</defs>
				{tier >= 2 && (
					<path
						fill={metal}
						stroke="#121c20"
						strokeWidth="2"
						d="M14 51 2 34 7 79 28 98 60 118 92 98 113 79 118 34 106 51 A47 47 0 1 1 14 51Z"
					/>
				)}
				<circle cx="60" cy="60" r="45" fill="none" stroke={metal} strokeWidth="7" />
				<circle cx="60" cy="60" r="51" fill="none" stroke="#0b141a" strokeWidth="5" />
				<circle
					cx="60"
					cy="60"
					r="51"
					fill="none"
					stroke={shine}
					strokeWidth="3"
					pathLength="1"
					strokeDasharray={growth + ' 1'}
					strokeLinecap="round"
					transform="rotate(-90 60 60)"
				/>
				{tier >= 3 && <path d="M34 14 45 3 60 11 75 3 86 14 60 9Z" fill={metal} />}
				{Array.from({ length: Math.min(tier - 1, 7) }, (_, i) => (
					<path
						key={i}
						d="m60 104 5 6-5 7-5-7Z"
						fill={shine}
						stroke={base}
						strokeWidth="2"
						transform={'rotate(' + (i - (Math.min(tier, 8) - 2) / 2) * 16 + ' 60 60)'}
					/>
				))}
			</svg>
		</span>
	);
}
