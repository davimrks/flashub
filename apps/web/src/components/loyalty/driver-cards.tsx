import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Gift } from 'lucide-react';
import { waiting, type LoyaltyCard } from '@/lib/loyalty';
import { FaceMark, type Face } from '../driver/wallet-face';
import { StampCard } from './card';
import { ShopPass } from './shop-pass';
import type { useLoyalty } from './use-loyalty';

const SHOPS = 4;
/** Lets a program point at its own card, further down the page. */
const cardAnchor = (card: Pick<LoyaltyCard, 'id'>) => 'cartao-' + card.id;

/** Brings a card into view and tells the keyboard where the person is. */
export function goToCard(card: Pick<LoyaltyCard, 'id'>) {
	const place = document.getElementById(cardAnchor(card));
	place?.scrollIntoView({ block: 'center' });
	place?.focus({ preventScroll: true });
	place?.setAttribute('data-arrived', '');
	setTimeout(() => place?.removeAttribute('data-arrived'), 2600);
}

const steps = [
	['Consuma no comércio', 'Pague normalmente. O código não cobra nada e não gasta pontos.'],
	['Mostre seu código', 'São seis números que dizem ao caixa qual conta é a sua.'],
	['O caixa digita e confirma', 'O carimbo aparece aqui na hora.'],
];

/** Every loyalty card: the ones from charging networks first, then the ones from shops. */
export function DriverCards({ loyalty, networks, stamping, target }: {
	loyalty: ReturnType<typeof useLoyalty>;
	/** Cards of the networks this driver takes part in, with the face of each one. */
	networks: { card: LoyaltyCard; face: Face }[];
	/** Arrived from "show my code": it opens right away. */
	stamping: boolean;
	/** Card chosen somewhere else. It comes into view. */
	target?: string;
}) {
	const [open, setOpen] = useState(stamping);
	const [all, setAll] = useState(!!target);
	const [fresh, setFresh] = useState('');
	const counter = useRef<HTMLDivElement>(null);
	const shops = loyalty.cards
		.filter(c => c.owner === 'shop')
		.sort((a, b) => Number(b.id === fresh) - Number(a.id === fresh) || b.done / b.total - a.done / a.total || a.name.localeCompare(b.name, 'pt-BR'));
	const live = shops.some(c => c.live);
	const ready = new Map(waiting(loyalty.prizes).map(p => [p.card, p]));
	useLayoutEffect(() => {
		if (stamping && live) counter.current?.scrollIntoView();
	}, [stamping, live]);
	const found = !!target && [...networks.map(n => n.card), ...shops].some(c => c.id === target);
	useLayoutEffect(() => {
		if (found) goToCard({ id: target! });
	}, [found, target]);
	if (loyalty.failed && !loyalty.cards.length) return <p className="prog-none">Não deu para carregar os cartões fidelidade. <button className="home-link" onClick={() => void loyalty.reload()}>Tentar de novo</button></p>;
	if (!networks.length && !shops.length) return null;
	const prize = (c: LoyaltyCard) => ready.has(c.id) && <Link to="/motorista?aba=beneficios"><Gift size={19} aria-hidden="true" /> Prêmio disponível: {ready.get(c.id)!.prize.label} <ArrowRight size={18} aria-hidden="true" /></Link>;
	return (
		<section className="loy-all">
			<h2 className="duo">Cartões <em>fidelidade</em></h2>
			{!!target && !found && <p className="pf-gone" role="status">Este cartão não está mais disponível. Os que valem hoje estão abaixo.</p>}
			{networks.length > 0 && (
				<section aria-labelledby="loy-networks">
					<h3 id="loy-networks">Eletropostos</h3>
					<p>O carimbo entra sozinho quando a rede confirma a recarga.</p>
					<div className="loy-list">
						{networks.map(({ card, face }) => (
							<div key={card.id} id={cardAnchor(card)} tabIndex={-1}>
								<StampCard card={card} color={face.color} mark={<FaceMark face={face} />} heading="h4">
									{!card.live && <p>A rede pausou este cartão. Seus carimbos continuam guardados.</p>}
									{prize(card)}
								</StampCard>
							</div>
						))}
					</div>
				</section>
			)}
			{shops.length > 0 && (
				<section aria-labelledby="loy-shops">
					<h3 id="loy-shops">Comércio</h3>
					<p>Você ganha no máximo um carimbo por dia em cada comércio. Quem carimba é o caixa.</p>
					<div className="loy-list">
						{(all ? shops : shops.slice(0, SHOPS)).map(c => (
							<div key={c.id} id={cardAnchor(c)} tabIndex={-1}>
							<StampCard card={c} fresh={c.id === fresh} heading="h4">
								<p>{[c.place, c.near && 'junto ao eletroposto ' + c.near].filter(Boolean).join(', ')}.{!c.live ? ' Cartão pausado pelo comércio. Seus carimbos continuam guardados.' : c.today ? ' Carimbo de hoje já ganho.' : ''}</p>
								{prize(c)}
							</StampCard>
							</div>
						))}
					</div>
					{shops.length > SHOPS && <button className="home-link" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : 'Ver os ' + shops.length + ' cartões do comércio'}</button>}
					{live && (
						<div className="loy-counter" ref={counter}>
							<div>
								<h4>Como ganhar o carimbo</h4>
								<ol>{steps.map(([title, text], i) => <li key={title}><b aria-hidden="true">{i + 1}</b><span><b>{title}</b><small>{text}</small></span></li>)}</ol>
							</div>
							{open ? <ShopPass loyalty={loyalty} onStamp={setFresh} onClose={() => setOpen(false)} /> : (
								<div className="loy-pass">
									<p>Já consumiu? Abra o código na frente do caixa.</p>
									<button className="prog-go" onClick={() => { setFresh(''); setOpen(true); }}>Mostrar meu código</button>
								</div>
							)}
							<p>O mesmo código serve em todo o comércio participante. Ele vale um carimbo e dura cinco minutos. Quando o cartão completar, o prêmio aparece em Benefícios, com outro código para usar no caixa.</p>
						</div>
					)}
				</section>
			)}
		</section>
	);
}
