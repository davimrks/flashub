import './loyalty.css';
import type { CSSProperties, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { columns, initials, units, type LoyaltyCard } from '@/lib/loyalty';
import { ink } from '../driver/reward-cards';

type Shown = Pick<LoyaltyCard, 'owner' | 'name' | 'total' | 'done' | 'prize' | 'stamps'>;

/** Colours of whoever gives the card: the network's own, or terracotta for shops. */
export const cardColor = (owner: LoyaltyCard['owner'], color?: string) =>
	owner === 'network' && color ? ({ '--loy': color, '--on-loy': ink(color), '--dot': ink(color), '--on-dot': color } as CSSProperties) : undefined;

export function StampCard({ card, color, mark, fresh, heading: Heading = 'h3', children }: {
	card: Shown;
	/** Network colour. Shops always use the same one. */
	color?: string;
	mark?: ReactNode;
	/** The last stamp has just arrived. */
	fresh?: boolean;
	heading?: 'h2' | 'h3';
	children?: ReactNode;
}) {
	const { owner, total, done, prize, stamps } = card;
	const letters = initials(stamps);
	return (
		<article className="loy" data-owner={owner} style={cardColor(owner, color)}>
			<header>{mark}<span>{card.name}</span><b>{done} de {total}</b></header>
			<Heading>{units(owner, total)} valem {prize.kind === 'free' ? prize.label.replace('Recarga', 'uma recarga') : prize.label}</Heading>
			<div className="loy-dots" role="img" aria-label={done + ' de ' + total + ' carimbos'} style={{ '--columns': columns(total) } as CSSProperties}>
				{Array.from({ length: total }, (_, i) => (
					<i key={i} data-on={i < done || undefined} data-gift={i === total - 1 || undefined} data-fresh={(fresh && i === done - 1) || undefined}>
						{i === total - 1 ? prize.short : i >= done ? i + 1 : letters.get(stamps[i]?.place) ?? <Check strokeWidth={3} />}
					</i>
				))}
			</div>
			{letters.size > 0 && <p>A letra mostra onde você recarregou: {[...letters].map(([place, letter]) => letter + ' ' + place).join(', ')}.</p>}
			{children}
		</article>
	);
}
