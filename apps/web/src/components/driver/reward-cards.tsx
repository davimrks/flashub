import type { ReactNode } from 'react';
import { Zap } from 'lucide-react';
import './reward-cards.css';

export function RewardsCard({ children, className }: { children: ReactNode; className: string }) {
	return (
		<section className={'reward-surface ' + className}>
			<CurrentLines />
			<h2>
				<Zap size={21} fill="currentColor" />
				Flashub Rewards
			</h2>
			{children}
		</section>
	);
}

export function networkTint(name: string) {
	return Array.from(name.trim().toUpperCase()).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 6, 0);
}

export function NetworkMark({ name }: { name: string }) {
	return (
		<span className="network-initials" aria-hidden="true">
			{name
				.trim()
				.split(/\s+/)
				.slice(0, 2)
				.map((word) => word[0])
				.join('')
				.toUpperCase()}
		</span>
	);
}
function CurrentLines() {
	return (
		<svg
			className="wallet-engraving"
			viewBox="0 0 320 300"
			aria-hidden="true"
			preserveAspectRatio="xMaxYMid slice"
		>
			{Array.from({ length: 29 }, (_, i) => (
				<path
					key={i}
					d={`M ${80 + i * 6} -20 C ${425 + i * 3} 70 ${-80 + i * 12} 196 ${240 + i * 6} 330`}
				/>
			))}
		</svg>
	);
}
