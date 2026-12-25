import { useContext } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { closest, missing, units, type LoyaltyCard } from '@/lib/loyalty';
import { StampCard } from '../loyalty/card';
import { Networks, WalletMark } from './benefit-parts';

/** The loyalty card closest to its prize. */
export function HomeLoyalty({ cards }: { cards: LoyaltyCard[] }) {
	const { of } = useContext(Networks);
	const card = closest(cards);
	if (!card) return null;
	const left = missing(card);
	return (
		<section className="home-loyalty">
			<header><h2>{left === 1 ? 'Falta ' : 'Faltam '}{units(card.owner, left)} para o prêmio</h2></header>
			<StampCard card={card} color={card.company && of(card.company).color} mark={card.company && <WalletMark company={card.company} />}>
				<Link to={card.owner === 'network' ? '/motorista?aba=mapa' : '/motorista?aba=programas&carimbo=1'}>
					{card.owner === 'network' ? 'Encontrar eletroposto' : 'Mostrar código no caixa'} <ArrowRight size={18} aria-hidden="true" />
				</Link>
			</StampCard>
		</section>
	);
}
