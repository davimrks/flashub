import { useContext, useRef, useState, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Gift, Store } from 'lucide-react';
import { missing, moving, units, type LoyaltyCard } from '@/lib/loyalty';
import { cardColor, prizeText } from '../loyalty/card';
import { Networks, WalletMark } from './benefit-parts';
import { calm } from './use-profile';

const MOST = 5;
const count = (c: LoyaltyCard) => c.done + ' de ' + c.total;

/** Always the same size, so it never covers what comes below. The whole card is in Programas. */
function TopCard({ card, color, from }: { card: LoyaltyCard; color?: string; from: number }) {
	const left = missing(card);
	return (
		<article className="loy loy-top" data-owner={card.owner} data-from={from || undefined} style={cardColor(card.owner, color)}>
			<header>
				{card.company ? <WalletMark company={card.company} /> : <span className="network-mark loy-shop"><Store size={20} aria-hidden="true" /></span>}
				<span><strong>{card.name}</strong><small>{left === 1 ? 'Falta ' : 'Faltam '}{units(card.owner, left)} para {prizeText(card.prize)}</small></span>
				<b>{count(card)}</b>
			</header>
			<div className="loy-beads" role="img" aria-label={count(card) + ' carimbos'}>
				{Array.from({ length: card.total }, (_, i) => <i key={i} data-on={i < card.done || undefined} data-next={i === card.done || undefined}>{i < card.done ? <Check strokeWidth={3.4} /> : i === card.total - 1 && <Gift />}</i>)}
			</div>
			<footer>
				<Link to={card.owner === 'network' ? '/motorista?aba=mapa' : '/motorista?aba=programas&carimbo=1'}>{card.owner === 'network' ? 'Encontrar eletroposto' : 'Mostrar meu código'}</Link>
				<Link to={'/motorista?aba=programas&cartao=' + card.id}>Ver cartão <ArrowRight size={18} aria-hidden="true" /></Link>
			</footer>
		</article>
	);
}

/** Every loyalty card in motion, of networks and shops, in one pile: the closest to its prize on top. */
export function HomeLoyalty({ cards }: { cards: LoyaltyCard[] }) {
	const { of } = useContext(Networks);
	const all = moving(cards), pile = all.slice(0, MOST), many = pile.length;
	// By id, so a new stamp that changes the order does not change the card being read.
	const [picked, pick] = useState({ id: '', from: 0 });
	const drag = useRef<{ x: number; at: number; node: HTMLElement } | null>(null);
	if (!many) return null;
	const at = Math.max(0, pile.findIndex(c => c.id === picked.id));
	const color = (c: LoyaltyCard) => (c.company ? of(c.company).color : undefined);
	const go = (by: number) => pick({ id: pile[(at + by + many) % many].id, from: Math.sign(by) });
	const under = [1, 2].filter(k => k < many);

	const down = (e: PointerEvent<HTMLElement>) => {
		const node = e.currentTarget.querySelector<HTMLElement>('.loy-top');
		if (e.pointerType !== 'mouse' && e.isPrimary && node && many > 1) drag.current = { x: e.clientX, at: e.timeStamp, node };
	};
	const move = (e: PointerEvent) => {
		const d = drag.current, by = d ? e.clientX - d.x : 0;
		if (d && e.isPrimary && Math.abs(by) > 8) d.node.style.transform = `translateX(${by}px)`;
	};
	const up = (e: PointerEvent, cancelled = false) => {
		const d = drag.current;
		if (!d || !e.isPrimary) return;
		drag.current = null;
		const by = e.clientX - d.x, now = d.node.style.transform;
		d.node.style.transform = '';
		// Far enough, or a quick flick.
		if (!cancelled && (Math.abs(by) > 60 || (Math.abs(by) > 20 && Math.abs(by) / (e.timeStamp - d.at) > 0.35))) go(by < 0 ? 1 : -1);
		else if (now && !calm()) d.node.animate([{ transform: now }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' });
	};
	return (
		<section className="home-loyalty loy-deck">
			<header>
				<h2>{many > 1 ? 'Cartões' : 'Cartão'} fidelidade</h2>
				{many > 1 && (
					<>
						<span aria-live="polite"><span className="sr-only">{pile[at].name}, cartão </span>{at + 1} de {many}</span>
						<button aria-label="Cartão anterior" onClick={() => go(-1)}><ChevronLeft size={22} aria-hidden="true" /></button>
						<button aria-label="Próximo cartão" onClick={() => go(1)}><ChevronRight size={22} aria-hidden="true" /></button>
					</>
				)}
			</header>
			<div className="loy-pile" data-many={under.length} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={e => up(e, true)}>
				<TopCard key={pile[at].id} card={pile[at]} color={color(pile[at])} from={picked.from} />
				{under.map(k => {
					const c = pile[(at + k) % many];
					return <div key={k} className="loy" data-under={k} data-owner={c.owner} style={cardColor(c.owner, color(c))} aria-hidden="true" onClick={() => go(k)}><span>{c.name}</span><b>{count(c)}</b></div>;
				})}
			</div>
			{many > 1 && <div className="loy-pages" aria-hidden="true">{pile.map((c, i) => <i key={c.id} data-on={i === at || undefined} />)}</div>}
			{all.length > MOST && <Link className="home-link" to={'/motorista?aba=programas&cartao=' + pile[0].id}>Ver os {all.length} cartões</Link>}
		</section>
	);
}
