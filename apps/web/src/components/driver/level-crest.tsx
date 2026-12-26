import { useId, type ReactNode } from 'react';
import { crest } from '@/lib/crest';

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
				{tier >= 9 && <path d="M60 0 63 7 71 9 63 12 60 20 57 12 49 9 57 7Z" fill={shine} stroke={base} strokeWidth="1.5" />}
				{Array.from({ length: Math.min(tier - 1, 7) }, (_, i) => (
					<path
						key={i}
						d="m60 104 5 6-5 7-5-7Z"
						fill={shine}
						stroke={base}
						strokeWidth="2"
						transform={'rotate(' + (i - (Math.min(tier - 1, 7) - 1) / 2) * 16 + ' 60 60)'}
					/>
				))}
			</svg>
		</span>
	);
}
