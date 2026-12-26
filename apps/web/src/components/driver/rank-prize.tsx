import { Link } from 'react-router';
import { ArrowRight, Timer, Trophy } from 'lucide-react';
import { useContests } from '@/components/contests/card';
import { canJoin, headline, shortcut, stage, when, type Contest } from '@/lib/contests';
import { shortScore } from '@/lib/rankings';

const PAGE = '/motorista?aba=rankings&ver=disputas';

function mine(c: Contest, now: number) {
	const m = c.mine;
	if (!m) return 'Entre para concorrer. As recargas contam a partir da sua entrada.';
	if (!m.position) return stage(c, now) === 'soon' ? 'Seu lugar está reservado.' : 'Você está dentro. A próxima recarga já conta.';
	if (m.tied) return 'Você divide o ' + m.position + 'º lugar.';
	return m.paid ? 'Você está em ' + m.position + 'º, na zona de prêmio.' : 'Você está em ' + m.position + 'º. ' + (m.gap ? 'Faltam ' + shortScore(c.metric, m.gap) + ' para o prêmio.' : 'Falta só o desempate para o prêmio.');
}

/** The way into the contests: the one I am in or, without one, the biggest I can enter. */
export function RankBand({ round }: { /** Changes when the ranking is refreshed. */ round: number }) {
	const { list, error, now } = useContests(round);
	if (error || !list) return null;
	const c = shortcut(list, now);
	if (!c) {
		const open = list.some(x => stage(x, now) !== 'over');
		return <p className="rank-quiet"><Trophy size={20} aria-hidden="true" />{open ? 'Há disputas com prêmio abertas.' : 'Nenhuma disputa com prêmio aberta agora.'} {!!list.length && <Link className="rank-link" to={PAGE}>Ver as disputas</Link>}</p>;
	}
	const [value, unit] = headline(c);
	return (
		<section className="rank-band" aria-label="Disputa com prêmio">
			<div>
				<p className="rank-tag"><Timer size={18} aria-hidden="true" />{when(c, now)}</p>
				<h2>{c.title}</h2>
				<p className="rank-mine">{mine(c, now)}</p>
			</div>
			<p className="rank-cash"><span>{unit}</span> <strong>{value}</strong></p>
			<Link className="rank-go" to={'/motorista?aba=rankings&premio=' + c.id}>{canJoin(c, now) ? 'Quero participar' : 'Ver a disputa'} <ArrowRight size={19} aria-hidden="true" /></Link>
		</section>
	);
}
