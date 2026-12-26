import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { CarArt } from './car-art';
import type { Vehicle } from './vehicle';
import { explain, type Cheer, type Standing } from '@/lib/rank-step';
import { shortScore, type RankingEntry, type RankingMetric } from '@/lib/rankings';

export type HeroCar = { vehicle: Vehicle; name: string };
const SEGMENTS = 20;
const sparks = Array.from({ length: 16 }, (_, i) => {
	const turn = (i * 2.4) % (2 * Math.PI);
	const reach = 120 + (i % 4) * 38;
	return { '--x': Math.cos(turn) * reach + 'px', '--y': Math.sin(turn) * reach * 0.7 + 'px' } as CSSProperties;
});
/** The number only counts up on the first look of the visit. */
let opened = false;

function useCount(value: number) {
	const [shown, setShown] = useState(value);
	const first = useRef(true);
	useEffect(() => {
		const from = first.current && !opened ? value + Math.min(9, Math.max(4, value)) : value;
		first.current = false;
		opened = true;
		if (from === value || matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(value);
		const start = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const t = Math.min(1, (now - start) / 700);
			setShown(Math.round(value + (from - value) * (1 - t) ** 3));
			if (t < 1) frame = requestAnimationFrame(step);
		});
		return () => cancelAnimationFrame(frame);
	}, [value]);
	return shown;
}

export function RankPanel({ title, children, action, side, car }: { title: ReactNode; children: ReactNode; action?: ReactNode; side?: ReactNode; car?: HeroCar }) {
	return (
		<section className="rank-hero on-dark" data-side={!!(side || car) || undefined} data-car={!!car || undefined}>
			<div className="rank-say">
				<h1 className="duo">{title}</h1>
				<p>{children}</p>
				{action}
			</div>
			{side}
			{car && <><CarArt vehicle={car.vehicle} /><p className="rank-now rank-car"><b>{car.name}</b></p></>}
		</section>
	);
}

const toMap = <Link className="rank-go" to="/motorista?aba=mapa">Ver onde recarregar <ArrowRight size={20} aria-hidden="true" /></Link>;

/** Someone who is not on the board yet: an invitation, never an empty table. */
export function RankInvite({ charged, text, action }: { charged: boolean; text: string; action?: ReactNode }) {
	return (
		<RankPanel
			title={charged ? <>Sua próxima recarga <em>coloca você aqui.</em></> : <>Sua corrida <em>começa aqui.</em></>}
			action={<div className="rank-actions"><Link className="rank-go" to="/motorista?aba=mapa">Encontrar eletroposto <ArrowRight size={20} aria-hidden="true" /></Link>{action}</div>}
			side={
				<ol className="rank-start">
					<li><b>1</b><span>Recarregue em uma rede participante</span></li>
					<li><b>2</b><span>Os kWh entram na sua conta</span></li>
					<li><b>3</b><span>Sua posição aparece aqui</span></li>
				</ol>
			}
		>
			{text}
		</RankPanel>
	);
}

function words(s: Standing, me: RankingEntry, metric: RankingMetric, cheer: Cheer): [ReactNode, ReactNode] {
	const more = (gap: number) => <b>{shortScore(metric, gap)}</b>;
	const place = (e: RankingEntry) => e.position + 'º lugar';
	const reach = (gap: number, rival: RankingEntry) =>
		gap ? <>Mais {more(gap)} e você alcança o {place(rival)}.</> : <>Você tem o mesmo resultado do {place(rival)}. No desempate, fica à frente {explain(metric).tie}.</>;
	switch (s.kind) {
		case 'alone': return [<>Você abriu <em>a classificação.</em></>, 'Por enquanto, só você tem recarga confirmada nesta seleção.'];
		case 'lead': return [<>Você está <em>na frente.</em></>, s.gap ? <>São {more(s.gap)} de vantagem sobre o {place(s.rival)}.</> : <>Você e o {place(s.rival)} têm o mesmo resultado. O desempate colocou você na frente.</>];
		case 'tied': return [<>Você divide <em>a posição.</em></>, s.rival ? <>Há empate no {place(me)}. {reach(s.gap, s.rival)}</> : <>Há empate no {place(me)}. A próxima recarga confirmada pode decidir.</>];
		case 'podium': return [cheer === 'podium' ? <>Você entrou <em>no pódio.</em></> : <>Você está <em>no pódio.</em></>, reach(s.gap, s.rival)];
		case 'close': return [me.trend === 'up' ? <>Falta pouco para <em>subir de novo.</em></> : <>Falta pouco para <em>subir.</em></>, reach(s.gap, s.rival)];
		case 'fell': return [<>Dá para <em>recuperar.</em></>, reach(s.gap, s.rival)];
		case 'below': return [<>Cada recarga <em>aproxima você.</em></>, <>O líder tem {shortScore(metric, s.rival.score)}, {more(s.gap)} a mais que você.</>];
		default: return [<>Cada recarga <em>aproxima você.</em></>, s.kind === 'climb' ? reach(s.gap, s.rival) : null];
	}
}

export function RankHero({ me, state, total, metric, cheer, car }: { me: RankingEntry; state: Standing; total: number; metric: RankingMetric; cheer: Cheer; /** The driver's own car, behind the position. */ car?: HeroCar }) {
	const position = useCount(me.position);
	const [title, text] = words(state, me, metric, cheer);
	const rival = 'rival' in state ? state.rival : undefined;
	const lead = state.kind === 'lead';
	const [low, high] = rival ? (lead ? [rival, me] : [me, rival]) : [me, me];
	const share = high.score > 0 ? low.score / high.score : 1;
	// A missing piece always shows, even when the gap is tiny.
	const lit = share >= 1 ? SEGMENTS : Math.min(SEGMENTS - 1, Math.max(1, Math.round(share * SEGMENTS)));
	const name = (e: RankingEntry) => (e.isMe ? 'Você' : e.position + 'º lugar') + ', ' + shortScore(metric, e.score);
	const moved = me.prevPosition == null ? 0 : me.prevPosition - me.position;
	const big = (
		<div className="rank-big">
			<strong aria-hidden="true">{position}º</strong>
			<span className="sr-only">Você está em {me.position}º</span>
			<span className="rank-of">
				de {total}
				{me.tied ? <b>Posição compartilhada</b> : moved ? (
					<b>{moved > 0 ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}{moved > 0 ? 'Subiu' : 'Caiu'} {Math.abs(moved)} {Math.abs(moved) === 1 ? 'posição' : 'posições'}</b>
				) : me.prevPosition != null ? <b>Mesma posição</b> : null}
			</span>
		</div>
	);
	return (
		<section className="rank-hero on-dark" data-side data-car={!!car || undefined} data-long={me.position > 99 || undefined} data-cheer={cheer || undefined} data-place={me.position <= 3 && !me.tied ? me.position : undefined}>
			{car && <CarArt vehicle={car.vehicle} />}
			<div className="rank-say">
				{car && big}
				<h1 className="duo">{title}</h1>
				<p>{text}</p>
				{toMap}
			</div>
			<div className="rank-now">
				{car ? <p className="rank-car"><b>{car.name}</b></p> : big}
				{rival ? (
					<>
						<div className="rank-track" role="img" aria-label={name(low) + '. ' + name(high) + '.'}>
							{Array.from({ length: SEGMENTS }, (_, i) => <i key={i} data-on={i < lit || undefined} style={{ animationDelay: i * 26 + 'ms' }} />)}
						</div>
						<div className="rank-ends"><span>{name(low)}</span><span>{name(high)}</span></div>
					</>
				) : <p className="rank-total">{shortScore(metric, me.score)}</p>}
			</div>
			{cheer && (
				<>
					<p className="rank-cheer" role="status">Você subiu desde a última visita</p>
					<span className="rank-sparks" aria-hidden="true">{sparks.map((style, i) => <i key={i} style={style} />)}</span>
				</>
			)}
		</section>
	);
}
