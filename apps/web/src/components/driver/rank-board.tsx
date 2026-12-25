import {DemoAvatar} from './demo-avatar';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, EyeOff, PlugZap, Plus, TrendingUp } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { drives, shortScore, type RankingEntry, type RankingMetric, type RankingPoint } from '@/lib/rankings';
import { explain, gapTo, placed } from '@/lib/rank-step';
import { money } from '@/lib/ev';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';

/** Rows shown before asking for the rest. */
const FIRST = 5;
const hidden = (e: RankingEntry) => !e.isMe && !e.userId && !e.avatar && /an[oô]nimo/i.test(e.name);
const nameOf = (e: RankingEntry) => (e.isMe ? 'Você' : e.name);

function Face({ e, big }: { e: RankingEntry; big?: boolean }) {
	const [broken, setBroken] = useState(false);
	const url = e.avatar && e.userId && !broken ? `${POCKETBASE_API_URL}/api/files/users/${e.userId}/${e.avatar}` : null;
	return (
		<span className="rank-face" data-big={big || undefined} data-me={e.isMe || undefined} aria-hidden="true">
			{e.name.endsWith(" · Demo") || e.name==="Motorista Demo" || e.key.startsWith("preview:") ? <DemoAvatar name={e.name}/> : url ? <img src={url} alt="" onError={() => setBroken(true)} /> : hidden(e) ? <EyeOff size={big ? 22 : 17} /> : (e.name || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
		</span>
	);
}

function Trend({ e }: { e: RankingEntry }) {
	if (e.prevPosition == null) return <span className="rank-trend">Entrou agora</span>;
	const n = e.prevPosition - e.position;
	if (!n) return <span className="rank-trend">Manteve</span>;
	return <span className="rank-trend" data-up={n > 0 || undefined}>{n > 0 ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}<span className="sr-only">{n > 0 ? 'Subiu' : 'Caiu'}</span>{Math.abs(n)}</span>;
}

function Row({ e, metric, note, prize }: { e: RankingEntry; metric: RankingMetric; note?: string; prize?: number }) {
	const car = [e.vehicle, !e.vehicle && e.drive ? drives[e.drive] : ''].filter(Boolean).join('');
	return (
		<li data-key={e.key} data-me={e.isMe || undefined}>
			<b className="rank-pos">{e.position}º</b>
			<Face e={e} />
			<span className="rank-who">
				<b>{nameOf(e)}</b>
				<small>{[car, e.tied ? 'empate' : '', prize && !e.tied ? money(prize / 100) : ''].filter(Boolean).join(', ')}</small>
			</span>
			<span className="rank-score"><b>{shortScore(metric, e.score)}</b>{note ? <span className="rank-trend">{note}</span> : <Trend e={e} />}</span>
		</li>
	);
}

/** The contest each person can actually win: who is right ahead and right behind. */
export function RankAround({ entries, metric }: { entries: RankingEntry[]; metric: RankingMetric }) {
	const me = entries.find(e => e.isMe);
	if (!me) return null;
	const note = (e: RankingEntry) => {
		if (e.isMe) return undefined;
		const ahead = e.score > me.score;
		const gap = ahead ? gapTo(e.score, me.score) : gapTo(me.score, e.score);
		return gap ? (ahead ? '+' : '−') + shortScore(metric, gap) : 'mesmo resultado';
	};
	return (
		<section className="rank-card">
			<header><h2>Ao seu redor</h2></header>
			<ol className="rank-rows">{entries.map(e => <Row key={e.key} e={e} metric={metric} note={note(e)} />)}</ol>
		</section>
	);
}

export function RankPodium({ entries, metric, cents }: { entries: RankingEntry[]; metric: RankingMetric; cents?: number[] }) {
	return (
		<section className="rank-card rank-podium">
			<header><h2>Pódio</h2></header>
			<ol>
				{entries.map(e => (
					<li key={e.key} data-place={e.position}>
						<Face e={e} big />
						<b>{nameOf(e)}</b>
						<small>{shortScore(metric, e.score)}</small>
						<span className="rank-step">{e.position}º{e.tied ? <small>empate</small> : cents?.[e.position - 1] ? <small>{money(cents[e.position - 1] / 100)}</small> : null}</span>
					</li>
				))}
			</ol>
		</section>
	);
}

/** Rows that changed place slide to the new one instead of jumping. */
function useSlide(order: string) {
	const list = useRef<HTMLOListElement>(null);
	const last = useRef(new Map<string, number>());
	useLayoutEffect(() => {
		const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const next = new Map<string, number>();
		for (const row of list.current?.querySelectorAll<HTMLElement>('[data-key]') ?? []) {
			const key = row.dataset.key!;
			next.set(key, row.offsetTop);
			const before = last.current.get(key);
			if (!calm && before !== undefined && before !== row.offsetTop)
				row.animate([{ transform: `translateY(${before - row.offsetTop}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(0.77, 0, 0.175, 1)' });
		}
		last.current = next;
	}, [order]);
	return list;
}

export function RankList({ entries, me, metric, total, skip, cents, joined, refresh, onPrivacy }: {
	entries: RankingEntry[]; me: RankingEntry | null; metric: RankingMetric; total: number; skip: number; cents?: number[]; joined: boolean; refresh: ReactNode; onPrivacy?: () => void;
}) {
	const [all, setAll] = useState(false);
	const rows = entries.slice(skip, all ? undefined : skip + FIRST);
	const list = useSlide(metric + rows.map(e => e.key).join());
	const mine = me && !rows.some(e => e.isMe) && !entries.slice(0, skip).some(e => e.isMe) ? me : null;
	return (
		<section className="rank-card rank-list">
			<header><h2>{joined ? 'Classificação' : 'Quem está na disputa'}</h2><span>{total} {total === 1 ? 'participante' : 'participantes'}</span></header>
			{(!!rows.length || mine) && (
				<ol className="rank-rows" ref={list}>
					{rows.map(e => <Row key={e.key} e={e} metric={metric} prize={cents?.[e.position - 1]} />)}
					{mine && <Row key="mine" e={mine} metric={metric} prize={cents?.[mine.position - 1]} />}
				</ol>
			)}
			{entries.length > skip + FIRST && <button className="rank-link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : total > entries.length ? `Ver os ${entries.length} primeiros` : `Ver os ${total} participantes`} {all ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}</button>}
			{onPrivacy && <p className="rank-hint">
				Quem prefere não aparecer fica como participante anônimo. <button className="rank-link" onClick={onPrivacy}>Mudar em Meus dados</button>
			</p>}
			{refresh}
		</section>
	);
}

const day = (v: string, short: boolean) => new Date(v).toLocaleString('pt-BR', short ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit' });

export function RankEvolution({ series, metric }: { series?: RankingPoint[]; metric: RankingMetric }) {
	const [view, setView] = useState<'position' | 'score'>('position');
	const points = placed(series);
	if (points.length < 2) return null;
	const hours = Date.parse(points.at(-1)!.at) - Date.parse(points[0].at) < 2 * 86400000;
	const data = points.map(p => ({ ...p, label: day(p.at, hours) }));
	const text = (v: number) => (view === 'position' ? v + 'º' : shortScore(metric, v));
	const [from, to] = [data[0], data.at(-1)!];
	const worst = Math.max(2, ...data.map(p => p.position));
	return (
		<section className="rank-card rank-evolution">
			<header>
				<h2>Sua evolução</h2>
				<div className="rank-switch" role="group" aria-label="O que mostrar no gráfico">
					<button aria-pressed={view === 'position'} onClick={() => setView('position')}>Posição</button>
					<button aria-pressed={view === 'score'} onClick={() => setView('score')}>Resultado</button>
				</div>
			</header>
			<p>{view === 'position' && from.position === to.position ? <>Em <b>{to.position}º</b> desde {from.label}.</> : view === 'position' ? <>De {from.position}º em {from.label} para <b>{to.position}º</b> agora.</> : <>De {text(from.score)} em {from.label} para <b>{text(to.score)}</b> agora.</>}</p>
			<div className="rank-chart" aria-hidden="true">
				<ResponsiveContainer width="100%" height="100%">
					<LineChart data={data} margin={{ top: 14, right: 16, bottom: 0, left: 0 }}>
						<CartesianGrid stroke="var(--line)" vertical={false} />
						<XAxis dataKey="label" tick={{ fontSize: 13, fill: 'var(--quiet)' }} tickLine={false} axisLine={false} minTickGap={28} />
						<YAxis width={view === 'position' ? 34 : 46} reversed={view === 'position'} domain={view === 'position' ? [1, worst] : [0, 'auto']} allowDecimals={false} tickCount={Math.min(5, view === 'position' ? worst : 5)} tick={{ fontSize: 13, fill: 'var(--quiet)' }} tickLine={false} axisLine={false} tickFormatter={v => (view === 'position' ? v + 'º' : Number(v).toLocaleString('pt-BR'))} />
						<Tooltip cursor={{ stroke: 'var(--edge)' }} contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, fontSize: 14, color: 'var(--paper)' }} labelStyle={{ color: 'var(--quiet)' }} itemStyle={{ color: 'var(--paper)' }} formatter={(v: number) => [text(v), view === 'position' ? 'Posição' : 'Resultado']} />
						<Line type="linear" dataKey={view} stroke="var(--leaf)" strokeWidth={3} strokeLinejoin="round" isAnimationActive={false} activeDot={{ r: 6, fill: 'var(--lime)', stroke: 'var(--ink)', strokeWidth: 2 }}
							dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) => index === data.length - 1 ? <circle key="last" cx={cx} cy={cy} r={7} fill="var(--lime)" stroke="var(--ink)" strokeWidth={3} /> : <g key={index} />} />
					</LineChart>
				</ResponsiveContainer>
			</div>
		</section>
	);
}

export function RankGuide({ metric, contest }: { metric: RankingMetric; contest?: boolean }) {
	const { rule, sum, tie, estimate } = explain(metric);
	return (
		<section className="rank-card rank-guide">
			<header><h2>Como funciona</h2></header>
			<ol>
				<li><PlugZap size={26} aria-hidden="true" /><b>Recarregue</b><p>Vale toda recarga confirmada nas redes participantes, com o carro que você já usa.</p></li>
				<li><Plus size={26} aria-hidden="true" /><b>Some</b><p>{sum}</p></li>
				<li><TrendingUp size={26} aria-hidden="true" /><b>Suba</b><p>{rule} fica na frente. {contest ? 'O desempate segue as regras da disputa.' : 'No empate, vale ' + tie + '.'}</p></li>
			</ol>
			<p className="rank-hint">As setas comparam com o período anterior, de mesma duração. O resultado do ranking não é saldo de pontos.</p>
			{estimate && <p className="rank-hint">{estimate}</p>}
		</section>
	);
}
