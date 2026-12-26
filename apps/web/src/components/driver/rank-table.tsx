import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RotateCw } from 'lucide-react';
import { money } from '@/lib/ev';
import { drives, shortScore, type RankingEntry, type RankingMetric } from '@/lib/rankings';
import { gapTo } from '@/lib/rank-step';
import { Face, Trend, nameOf, useSlide } from './rank-board';

/** Distance to me, in the unit the column already shows. */
function distance(e: RankingEntry, me: RankingEntry | null, metric: RankingMetric) {
	if (!me || e.isMe) return '';
	const ahead = e.score > me.score;
	const gap = ahead ? gapTo(e.score, me.score) : gapTo(me.score, e.score);
	if (!gap) return 'igual a você';
	const amount = metric === 'economy' ? money(gap) : gap < 0.01 ? 'menos de 0,01' : gap.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
	return (ahead ? '+' : '−') + amount + ' que você';
}

function Row({ e, me, metric }: { e: RankingEntry; me: RankingEntry | null; metric: RankingMetric }) {
	const car = e.vehicle || (e.drive ? drives[e.drive] : '');
	return (
		<li data-key={e.key} data-me={e.isMe || undefined} data-place={e.position <= 3 ? e.position : undefined}>
			<b className="rank-pos">{e.position}º</b>
			<Face e={e} />
			<span className="rank-who">
				<b>{nameOf(e)}</b>
				<small>{[car, e.tied ? 'empate' : ''].filter(Boolean).join(', ')}</small>
			</span>
			<Trend e={e} />
			<span className="rank-score"><b>{shortScore(metric, e.score)}</b><small>{distance(e, me, metric)}</small></span>
		</li>
	);
}

/** Asks for the next people when the end of the list comes into view. */
function More({ busy, onMore }: { busy: boolean; onMore: () => void }) {
	const mark = useRef<HTMLButtonElement>(null);
	const ask = useRef(onMore);
	ask.current = onMore;
	useEffect(() => {
		if (!mark.current || busy) return;
		const watch = new IntersectionObserver(([e]) => { if (e.isIntersecting) ask.current(); }, { rootMargin: '300px' });
		watch.observe(mark.current);
		return () => watch.disconnect();
	}, [busy]);
	return <button className="rank-link" ref={mark} disabled={busy} onClick={onMore}>{busy ? 'Carregando…' : 'Carregar mais'}</button>;
}

/** Everyone in the ranking, with the filters and the number of people on top. */
export function RankTable({ entries, me, metric, total, updatedAt, loading, stale, filters, empty, onRefresh, onMore, onPrivacy }: {
	entries: RankingEntry[];
	me: RankingEntry | null;
	metric: RankingMetric;
	total?: number;
	updatedAt?: string;
	loading: boolean;
	/** The last refresh failed and these are still the previous numbers. */
	stale?: boolean;
	filters?: ReactNode;
	/** Shown in place of the list. */
	empty?: ReactNode;
	onRefresh: () => void;
	/** There are more people than the ones loaded. */
	onMore?: () => Promise<void>;
	onPrivacy: () => void;
}) {
	const list = useSlide(metric + entries.map(e => e.key).join());
	const [more, setMore] = useState(false);
	const mine = me && !entries.some(e => e.isMe) ? me : null;
	const seen = updatedAt && new Date(updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
	return (
		<section className="rank-table">
			<header>
				<h2>Classificação</h2>
				<div className="rank-people">
					<p role="status"><strong>{total ?? '–'}</strong> <span>{total === 1 ? 'participante' : 'participantes'}<small>{stale ? 'Não atualizou. Dados das ' + seen : seen ? 'Atualizado às ' + seen : 'Consultando…'}</small></span></p>
					<button onClick={onRefresh} disabled={loading}><RotateCw size={18} aria-hidden="true" />{loading ? 'Atualizando…' : stale ? 'Tentar de novo' : 'Atualizar'}</button>
				</div>
			</header>
			{filters}
			{empty ?? (
				<ol className="rank-all" ref={list}>
					{entries.map(e => <Row key={e.key} e={e} me={me} metric={metric} />)}
					{mine && <Row key="mine" e={mine} me={me} metric={metric} />}
				</ol>
			)}
			{onMore && <More busy={more} onMore={() => { setMore(true); void onMore().finally(() => setMore(false)); }} />}
			{!!entries.length && <p className="rank-hint">Quem prefere não aparecer fica como participante anônimo. <button className="rank-link" onClick={onPrivacy}>Mudar em Meus dados</button></p>}
		</section>
	);
}
