import { demoMark } from '@/lib/demo-mark';
import { number, type EvRecord } from '@/lib/ev';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';
import { useState, type ReactNode } from 'react';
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

// Stable visual identity while a program has no registered brand color.
export function operatorColor(color: string | undefined, name: string) {
	if (color && /^#[a-f0-9]{6}$/i.test(color)) return color;
	if (/isofen/i.test(name)) return '#06b6d4';
	if (/yellot/i.test(name)) return '#7c3aed';
	const palette = ['#195888', '#156051', '#68469a', '#993f55', '#885015', '#3e508f', '#185d6d', '#92386a'];
	let hash = 0;
	for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return palette[hash % palette.length];
}

export function ink(hex: string) {
	const [r, g, b] = [1, 3, 5].map((offset) => {
		const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000' : '#fff';
}

export function OperatorCard({
	pin,
	brand,
	program,
	name,
	balance,
	children,
	label,
	selected,
}: {
	pin?: ReactNode;
	brand?: EvRecord;
	program?: EvRecord;
	name: string;
	balance: string;
	children: ReactNode;
	label?: string;
	selected?: boolean;
}) {
	const color = operatorColor(brand?.color, name);
	const url = brand?.logo
		? POCKETBASE_API_URL +
			'/api/files/station_operators/' +
			brand.id +
			'/' +
			encodeURIComponent(brand.logo)
		: demoMark(name);
	const [broken, setBroken] = useState('');
	const description =
		brand?.description?.trim() || 'Use os pontos desta carteira nos benefícios da rede.';
	const days = program?.validity_days;
	return (
		<article
			className="operator-card"
			data-selected={selected}
			style={{ backgroundColor: color, color: ink(color) }}
		>
			<CurrentLines />
			<div className="operator-heading">
				{url && broken !== url ? (
					<img src={url} alt="" onError={() => setBroken(url)} />
				) : (
					<b aria-hidden="true">
						{(brand?.name || name)
							.trim()
							.split(/\s+/)
							.slice(0, 2)
							.map((part: string) => part[0])
							.join('')
							.toUpperCase()}
					</b>
				)}
				<h3>{name}</h3>
				{label && <span>{label}</span>}
				{pin}
			</div>
			<dl>
				<div>
					<dt>Saldo</dt>
					<dd>{balance} pts</dd>
				</div>
				<div>
					<dt>A cada kWh</dt>
					<dd>
						{program?.points_per_kwh == null
							? '—'
							: number(program.points_per_kwh) + (Number(program.points_per_kwh) === 1 ? ' pt' : ' pts')}
					</dd>
				</div>
				<div>
					<dt>Validade</dt>
					<dd>{days == null ? '—' : days ? days + (days === 1 ? ' dia' : ' dias') : 'Sem prazo'}</dd>
				</div>
			</dl>
			<footer>
				<div>{description}</div>
				{children}
			</footer>
		</article>
	);
}
export function CurrentLines() {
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
