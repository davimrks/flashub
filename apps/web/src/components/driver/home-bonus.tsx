import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { number, type EvRecord } from '@/lib/ev';
import { deadline } from '@/lib/home-step';

const SHOWN = 3;

/** Campaigns and missions running now. Without any, the section does not exist. */
export function HomeBonus({ campaigns, missions, participations, charges, now, busy, onJoin }: {
	campaigns: EvRecord[];
	missions: EvRecord[];
	participations: EvRecord[];
	charges: EvRecord[];
	now: number;
	busy: boolean;
	onJoin: (id: string) => void;
}) {
	const [all, showAll] = useState(false);
	const items = [
		...campaigns.map((c) => {
			const joined = participations.find((p) => p.campaign === c.id);
			return (
				<article key={c.id}>
					{c.ends && <span className="home-until">{deadline(c.ends, now)}</span>}
					<h3>{c.name}</h3>
					<p>{c.description || 'Participe e ganhe benefícios após uma recarga elegível.'}</p>
					{Number(c.reward_points) > 0 && <p><b>{number(c.reward_points)} pontos extras</b> na carteira da operadora</p>}
					{c.eligibility && <p>{c.eligibility}</p>}
					{joined ? (
						<p className="home-joined"><Check size={18} aria-hidden="true" /> {joined.status === 'converted' ? 'Benefício concedido' : 'Participando'}</p>
					) : (
						<button className="home-link" disabled={busy} onClick={() => onJoin(c.id)}>Quero participar <ArrowRight size={18} aria-hidden="true" /></button>
					)}
				</article>
			);
		}),
		...missions.map((m) => {
			const target = Number(m.target_sessions) || 0;
			const done = Math.min(target, charges.filter((s) => s.company === m.company).length);
			return (
				<article key={m.id}>
					<h3>{m.name}</h3>
					{m.description && <p>{m.description}</p>}
					<div className="home-bar" role="img" aria-label={done + ' de ' + target + ' recargas'}><i style={{ width: (target ? (done / target) * 100 : 0) + '%' }} /></div>
					<p>{done} de {target} {target === 1 ? 'recarga' : 'recargas'}. Bônus único de <b>{number(m.points)} pontos</b>.</p>
				</article>
			);
		}),
	];
	if (!items.length) return null;
	return (
		<section className="home-bonus">
			<header><h2>Acontecendo agora</h2></header>
			{all ? items : items.slice(0, SHOWN)}
			{!all && items.length > SHOWN && <button className="home-link" onClick={() => showAll(true)}>Ver mais {items.length - SHOWN}</button>}
		</section>
	);
}
