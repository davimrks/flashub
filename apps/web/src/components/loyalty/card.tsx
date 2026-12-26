import './loyalty.css';
import type { CSSProperties, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { columns, lastStamp, units, type LoyaltyCard, type Prize } from '@/lib/loyalty';
import { ink } from '../driver/reward-cards';

type Shown = Pick<LoyaltyCard, 'owner' | 'name' | 'total' | 'done' | 'prize' | 'stamps'>;

/** Colours of whoever gives the card: the network's own, or terracotta for shops. */
export const cardColor = (owner: LoyaltyCard['owner'], color?: string) =>
	owner === 'network' && color ? ({ '--loy': color, '--on-loy': ink(color), '--dot': ink(color), '--on-dot': color } as CSSProperties) : undefined;

/** The prize inside a sentence. */
export const prizeText = (prize: Prize) => (prize.kind === 'free' ? prize.label.replace('Recarga', 'uma recarga') : prize.label);

/** What the card asks for, its stamps and where the last one came from. */
function StampBody({ card: { owner, total, done, prize, stamps }, fresh, heading: Heading = 'h3' }: { card: Shown; fresh?: boolean; heading?: 'h2' | 'h3' | 'h4' }) {
	const last = owner === 'network' && lastStamp(stamps);
	return (
		<>
			<Heading>{units(owner, total)} valem {prizeText(prize)}</Heading>
			<div className="loy-dots" role="img" aria-label={done + ' de ' + total + ' carimbos'} style={{ '--columns': columns(total) } as CSSProperties}>
				{Array.from({ length: total }, (_, i) => (
					<i key={i} data-on={i < done || undefined} data-gift={i === total - 1 || undefined} data-fresh={(fresh && i === done - 1) || undefined}>
						{i === total - 1 ? prize.short : i >= done ? i + 1 : <Check strokeWidth={3} />}
					</i>
				))}
			</div>
			{last && <p>{last}</p>}
		</>
	);
}

export function StampCard({ card, color, mark, fresh, heading, children }: {
	card: Shown;
	/** Network colour. Shops always use the same one. */
	color?: string;
	mark?: ReactNode;
	/** The last stamp has just arrived. */
	fresh?: boolean;
	heading?: 'h2' | 'h3' | 'h4';
	children?: ReactNode;
}) {
	const { owner, total, done } = card;
	return (
		<article className="loy" data-owner={owner} style={cardColor(owner, color)}>
			<header>{mark}<span>{card.name}</span><b>{done} de {total}</b></header>
			<StampBody card={card} fresh={fresh} heading={heading} />
			{children}
		</article>
	);
}
