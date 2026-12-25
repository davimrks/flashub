import { Link } from 'react-router';
import { ArrowRight, ChevronDown, Timer, Trophy } from 'lucide-react';
import { phase, PrizeRules, total, when, type Prize } from '@/components/prizes';
import { deadline } from '@/lib/home-step';
import { dispute, explain, type Dispute } from '@/lib/rank-step';
import { shortScore, type Drive, type RankingResult } from '@/lib/rankings';
import { money } from '@/lib/ev';

const cars = { ev: 'carros 100% elétricos', hybrid: 'carros híbridos' };
const link = (p: Prize) => '/motorista?aba=rankings&premio=' + p.id;
/** Three places fit side by side. The rest goes into the rules. */
const SHOWN = 3;

function Mine({ p, d, over }: { p: Prize; d: Dispute; over: boolean }) {
	switch (d.kind) {
		case 'other-drive': return <>Esta disputa vale para {cars[p.drive]}. O seu carro fica fora dela.</>;
		case 'soon': return <>As recargas passam a contar em {when(p.start)}.</>;
		case 'open': return over ? <>Você não teve recarga confirmada nesta disputa.</> : <>Suas próximas recargas confirmadas já contam.</>;
		case 'tied': return d.paid ? <>Você divide o {d.position}º lugar. Com empate, o prêmio fica em análise.</> : <>Você divide o {d.position}º lugar nesta disputa.</>;
		case 'paid': return over ? <>O {d.position}º lugar prevê <b>{money(d.cents / 100)}</b>. O pagamento depende da conferência da gestão.</> : <>Se terminasse agora, você receberia <b>{money(d.cents / 100)}</b>.</>;
		case 'unpaid': return over ? <>O {d.last}º lugar foi o último premiado.</>
			: d.gap ? <>Você está em {d.position}º. Faltam <b>{shortScore(p.metric, d.gap)}</b> para o {d.last}º lugar, o último premiado.</>
			: <>Você está em {d.position}º. O {d.last}º lugar é o último premiado.</>;
	}
}

export function RankPrize({ p, now, result, drive, open }: { p: Prize; now: number; result?: RankingResult | null; drive?: Drive; open?: boolean }) {
	const state = phase(p, now);
	const soon = state === 'Em breve';
	const over = state === 'Encerrada';
	const d = result ? dispute({ cents: p.cents, soon, me: result.me, entries: result.entries, eligible: !drive || drive === 'all' || drive === p.drive }) : null;
	const mine = d && (d.kind === 'paid' || d.kind === 'tied') ? d.position : 0;
	return (
		<section className="rank-prize" aria-label="Disputa com prêmio">
			<p className="rank-tag"><Timer size={18} aria-hidden="true" />{soon ? 'Começa em ' + when(p.start) : over ? 'Terminou em ' + when(p.end) : deadline(p.end, now)}</p>
			<h2>{p.title}</h2>
			<p>{explain(p.metric).rule} vence. Vale para {cars[p.drive]}.</p>
			<p className="rank-cash">Prêmio total <strong>{total(p)}</strong></p>
			<ol className="rank-pay">
				{p.cents.slice(0, SHOWN).map((v, i) => <li key={i} data-mine={mine === i + 1 || undefined}><span>{i + 1}º lugar</span><b>{money(v / 100)}</b></li>)}
			</ol>
			<p className="rank-mine" role="status">{d ? <Mine p={p} d={d} over={over} /> : 'Consultando sua posição…'}</p>
			<details className="rank-rules">
				<summary>Ver as regras <ChevronDown size={18} aria-hidden="true" /></summary>
				{p.cents.length > SHOWN && <ol>{p.cents.slice(SHOWN).map((v, i) => <li key={i}>{i + SHOWN + 1}º lugar <b>{money(v / 100)}</b></li>)}</ol>}
				<PrizeRules p={p} />
			</details>
			{!open && <Link className="rank-go" to={link(p)}>Ver classificação da disputa <ArrowRight size={19} aria-hidden="true" /></Link>}
		</section>
	);
}

/** Other contests, past and present. Without an open one this is a quiet line. */
export function OtherPrizes({ list, now, shown, error, retry }: { list: Prize[]; now: number; shown?: Prize; error: string; retry: () => void }) {
	if (error) return <p className="rank-quiet">Não foi possível consultar as disputas com prêmio. <button className="rank-link" onClick={retry}>Tentar de novo</button></p>;
	const open = list.filter(p => p.id !== shown?.id && phase(p, now) !== 'Encerrada');
	const past = list.filter(p => p.id !== shown?.id && phase(p, now) === 'Encerrada').reverse();
	const row = (p: Prize) => (
		<Link key={p.id} className="rank-other" to={link(p)}>
			<span><b>{p.title}</b><small>{phase(p, now) === 'Em breve' ? 'Começa em ' + when(p.start) : phase(p, now) === 'Encerrada' ? 'Terminou em ' + when(p.end) : deadline(p.end, now)}</small></span>
			<strong>{total(p)}</strong><ArrowRight size={18} aria-hidden="true" />
		</Link>
	);
	return (
		<>
			{!shown && !open.length && <p className="rank-quiet"><Trophy size={20} aria-hidden="true" />Nenhuma disputa com prêmio aberta agora. Quando abrir, ela aparece aqui.</p>}
			{!!open.length && <section className="rank-others"><h2>Outras disputas</h2>{open.map(row)}</section>}
			{!!past.length && <details className="rank-others"><summary>Disputas encerradas ({past.length}) <ChevronDown size={18} aria-hidden="true" /></summary>{past.map(row)}</details>}
		</>
	);
}
