import './rankings.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowLeft, ChevronDown, RotateCw, SlidersHorizontal } from 'lucide-react';
import { phase, usePrizes, when } from '@/components/prizes';
import { errorText, evAction } from '@/lib/ev';
import { around, cheer, podium, standing, type Cheer } from '@/lib/rank-step';
import { fetchRankings, PERIOD_PRESETS, type Drive, type PeriodPreset, type RankingMetric, type RankingResult, type RankingScope } from '@/lib/rankings';
import type { WorkspaceData } from '@/lib/workspace-data';
import { RankAround, RankEvolution, RankGuide, RankList, RankPodium } from './rank-board';
import { RankHero, RankInvite, RankPanel } from './rank-hero';
import { OtherPrizes, RankPrize } from './rank-prize';

const metrics: Record<RankingMetric, string> = { kwh: 'Energia', charges: 'Recargas', units: 'Eletropostos', co2: 'CO₂ evitado', economy: 'Economia' };
const scopes: Record<RankingScope, string> = { global: 'Todas as redes', operator: 'Minha rede', regional: 'Meu estado' };
const cars: Record<Drive, string> = { ev: 'Elétricos', hybrid: 'Híbridos', all: 'Todos os carros' };
const periods: Record<PeriodPreset, string> = { today: 'hoje', '7d': 'últimos 7 dias', '30d': 'últimos 30 dias', month: 'este mês', year: 'este ano', custom: 'período escolhido' };
const contests = { ev: 'carros 100% elétricos', hybrid: 'carros híbridos' };

type Filters = { drive?: Drive; scope: RankingScope; metric: RankingMetric; preset: PeriodPreset; network: string; customStart: string; customEnd: string };
const initial: Filters = { scope: 'global', metric: 'kwh', preset: '30d', network: '', customStart: '', customEnd: '' };
/** What is on screen keeps the filters it was asked with, so old numbers never wear a new label. */
type Shown = { data: RankingResult; asked: Filters; cheer: Cheer };

const datesProblem = (f: Filters) =>
	f.preset !== 'custom' ? '' : !f.customStart || !f.customEnd ? 'Escolha as duas datas para ver o ranking.' : f.customStart > f.customEnd ? 'A data de início deve ser anterior à data de fim.' : '';

/** Remembers the position on this device, per account and per selection, only to notice a climb. */
function sinceLastVisit(user: string, board: string, data: RankingResult): Cheer {
	if (!user || !data.me) return null;
	const key = 'flashub:rank:' + user + ':' + board;
	try {
		const before = Number(localStorage.getItem(key)) || undefined;
		localStorage.setItem(key, String(data.me.position));
		return cheer(before, data.me);
	} catch {
		return null;
	}
}

function Choice<T extends string>({ label, value, options, onPick, extra }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void; extra?: string }) {
	return (
		<fieldset className={extra}>
			<legend>{label}</legend>
			<div>{options.map(([id, text]) => <button type="button" key={id} aria-pressed={value === id} onClick={() => onPick(id)}>{text}</button>)}</div>
		</fieldset>
	);
}

function RankFilters({ f, drive, networks, phrase, set }: { f: Filters; drive: Drive; networks: { id: string; name: string }[]; phrase: string; set: (next: Partial<Filters>) => void }) {
	const [open, setOpen] = useState(false);
	const problem = datesProblem(f);
	const changed = f.drive !== undefined || f.scope !== 'global' || f.metric !== 'kwh' || f.preset !== '30d';
	const periodOptions = PERIOD_PRESETS.map(p => [p.id, p.label] as [PeriodPreset, string]);
	const carOptions = Object.entries(cars) as [Drive, string][];
	const pick = <T extends string>(label: string, value: T, options: [T, string][], onPick: (v: T) => void) => (
		<label className="rank-chip rank-wide">
			<span className="sr-only">{label}</span>
			<select value={value} onChange={e => onPick(e.target.value as T)}>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
			<ChevronDown size={17} aria-hidden="true" />
		</label>
	);
	return (
		<div className="rank-filters">
			<p aria-live="polite">{phrase}</p>
			<div className="rank-chips">
				{pick('Período', f.preset, periodOptions, preset => set({ preset }))}
				{pick('Carros', drive, carOptions, v => set({ drive: v }))}
				<button className="rank-chip" aria-expanded={open} aria-controls="rank-more" onClick={() => setOpen(!open)}>
					<SlidersHorizontal size={17} aria-hidden="true" /><span className="rank-wide">Mais opções</span><span className="rank-narrow">Filtros</span>
				</button>
			</div>
			<div id="rank-more" className="rank-more" hidden={!open && f.preset !== 'custom'}>
				{open && <>
					<Choice label="Período" value={f.preset} options={periodOptions} onPick={preset => set({ preset })} extra="rank-narrow" />
					<Choice label="Carros" value={drive} options={carOptions} onPick={v => set({ drive: v })} extra="rank-narrow" />
					<Choice label="Classificar por" value={f.metric} options={Object.entries(metrics) as [RankingMetric, string][]} onPick={metric => set({ metric })} />
					<Choice label="Quem entra" value={f.scope} options={Object.entries(scopes) as [RankingScope, string][]} onPick={scope => set({ scope, network: '' })} />
					{f.scope === 'operator' && networks.length > 1 && <Choice label="Rede" value={f.network || networks[0].id} options={networks.map(n => [n.id, n.name])} onPick={network => set({ network })} />}
				</>}
				{f.preset === 'custom' && (
					<div className="rank-dates">
						<label>De<input type="date" value={f.customStart} onChange={e => set({ customStart: e.target.value })} /></label>
						<label>Até<input type="date" value={f.customEnd} onChange={e => set({ customEnd: e.target.value })} /></label>
						{problem && <p role="status">{problem}</p>}
					</div>
				)}
				{open && changed && <button className="rank-link" onClick={() => set(initial)}>Voltar para a seleção inicial</button>}
			</div>
		</div>
	);
}

const Skeleton = () => (
	<div role="status">
		<span className="sr-only">Carregando o ranking</span>
		<div className="rank-hero on-dark rank-hold" />
		<div className="rank-two"><div className="skeleton rank-hold" /><div className="skeleton rank-hold" /></div>
	</div>
);

export function DriverRankings({ workspace, onData }: { workspace: WorkspaceData; onData: () => void }) {
	const [params] = useSearchParams();
	const prizeId = params.get('premio') ?? '';
	const prizes = usePrizes();
	const { now } = prizes;
	const [f, setFilters] = useState<Filters>(initial);
	const [shown, setShown] = useState<Shown | null>(null);
	const [featured, setFeatured] = useState<{ id: string; result: RankingResult } | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [round, setRound] = useState(0);
	const [networks, setNetworks] = useState<{ id: string; name: string }[]>([]);
	const [ownDrive, setOwnDrive] = useState<Drive>();
	const user = workspace.user?.id ?? '';
	const waiting = !prizeId && !!datesProblem(f);
	const retry = () => setRound(n => n + 1);

	useEffect(() => {
		if (waiting) return setLoading(false);
		let active = true;
		setLoading(true);
		const request = prizeId ? (evAction('rankings', { prize: prizeId }) as unknown as Promise<RankingResult>) : fetchRankings({ ...f, network: f.scope === 'operator' ? f.network : undefined });
		request.then(data => {
			if (!active) return;
			const plain = !f.drive && f.scope === 'global' && f.metric === 'kwh' && f.preset === '30d';
			setShown({ data, asked: f, cheer: prizeId || plain ? sinceLastVisit(user, prizeId || data.drive || 'all', data) : null });
			if (!prizeId && !f.drive) setOwnDrive(data.drive);
			if (f.scope === 'operator') setNetworks(data.networks ?? []);
			setError('');
		}).catch(e => {
			// Keeping the previous list here would show one selection under the name of another.
			if (active) { setShown(null); setError(navigator.onLine ? errorText(e) : 'Você está sem conexão. O ranking volta quando a internet voltar.'); }
		}).finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [f, prizeId, round, waiting, user]);

	useEffect(() => {
		if (!error) return;
		const again = () => setRound(n => n + 1);
		window.addEventListener('online', again);
		return () => window.removeEventListener('online', again);
	}, [error]);

	// The contest opens while the person is looking at it.
	const startsAt = shown?.data.upcoming ? shown.data.prize?.start : undefined;
	const opened = useRef('');
	useEffect(() => {
		if (!startsAt || Date.parse(startsAt) > now || opened.current === startsAt) return;
		opened.current = startsAt;
		setRound(n => n + 1);
	}, [startsAt, now]);

	const open = prizes.list.filter(p => phase(p, now) !== 'Encerrada');
	const next = prizeId ? undefined : open.find(p => p.drive === ownDrive && phase(p, now) === 'Em disputa') ?? open.find(p => phase(p, now) === 'Em disputa') ?? open[0];
	const nextId = next?.id;
	useEffect(() => {
		if (!nextId) return;
		let active = true;
		evAction('rankings', { prize: nextId }).then(r => { if (active) setFeatured({ id: nextId, result: r as unknown as RankingResult }); }).catch(() => {});
		return () => { active = false; };
	}, [nextId, round]);

	const data = shown?.data;
	const contest = data?.prize;
	const asked = shown?.asked ?? f;
	const metric = contest?.metric ?? asked.metric;
	const me = data?.me ?? null;
	const entries = data?.entries ?? [];
	const total = data?.total ?? 0;
	const drive = f.drive ?? ownDrive ?? 'all';
	const mine = new Set((workspace.records.drivers ?? []).filter(d => d.user === user).map(d => d.id));
	const charged = (workspace.records.sessions ?? []).some(s => s.status === 'confirmed' && mine.has(s.driver));
	// Until both dates are chosen, the page still shows the previous selection, and says so.
	const said = waiting && shown ? shown.asked : f;
	const where = said.scope === 'operator' ? networks.find(n => n.id === (said.network || networks[0]?.id))?.name ?? 'minha rede' : 'meu estado';
	const phrase = [metrics[said.metric], periods[said.preset], drive === 'all' ? 'todos os carros' : drive === 'ev' ? 'carros elétricos' : 'carros híbridos', said.scope === 'global' ? '' : where].filter(Boolean).join(', ');

	function hero(result: RankingResult): ReactNode {
		if (result.needsRegion) return <RankPanel title={<>Falta só o <em>seu estado.</em></>} action={<button className="rank-go" onClick={onData}>Informar meu estado</button>}>Com ele, comparamos você com motoristas da mesma região.</RankPanel>;
		if (result.needsCompany) return <RankPanel title={<>Entre em <em>uma rede.</em></>} action={<Link className="rank-go" to="/motorista?aba=programas">Ver programas</Link>}>Esta classificação reúne quem participa da mesma rede que você.</RankPanel>;
		if (contest) {
			if (result.upcoming) return <RankPanel title={<>A disputa <em>já tem data.</em></>}>Começa em {when(contest.start)}. As recargas passam a contar a partir daí.</RankPanel>;
			const over = phase(contest, now) === 'Encerrada';
			if (me) return <RankHero me={me} state={standing(me, entries)} total={total} metric={metric} cheer={over ? null : shown!.cheer} contest ended={over} />;
			if (over) return <RankPanel title={<>A disputa <em>terminou.</em></>}>Você não teve recarga confirmada nela.</RankPanel>;
			return <RankInvite charged={charged} text={'Nesta disputa contam as recargas confirmadas de ' + contests[contest.drive] + '.'} />;
		}
		if (me) return <RankHero me={me} state={standing(me, entries)} total={total} metric={metric} cheer={shown!.cheer} />;
		return <RankInvite charged={charged} text={charged ? 'Você não tem recarga confirmada nesta seleção.' : 'Uma recarga confirmada já coloca você na classificação.'} action={charged && f.preset !== 'year' && <button className="rank-link" onClick={() => setFilters({ ...f, preset: 'year' })}>Ver este ano</button>} />;
	}

	const cents = contest?.cents;
	const top = podium(entries);
	const close = entries.length > 5 ? around(entries) : [];
	const prizeCard = contest ? <RankPrize key="prize" p={contest} now={now} result={data} open />
		: next && <RankPrize key="prize" p={next} now={now} result={featured?.id === next.id ? featured.result : null} drive={ownDrive} />;
	const aroundCard = !!close.length && <RankAround key="around" entries={close} metric={metric} />;
	const podiumCard = !!top.length && <RankPodium key="podium" entries={top} metric={metric} cents={cents} />;
	const listCard = !!total && (
		<RankList key={'list' + prizeId} entries={entries} me={me} metric={metric} total={total} skip={top.length} cents={cents} joined={!!me} onPrivacy={onData}
			refresh={<button className="rank-link" onClick={retry} disabled={loading}><RotateCw size={17} aria-hidden="true" />{loading ? 'Atualizando…' : 'Atualizar'}{data?.updatedAt && !loading && ', visto às ' + new Date(data.updatedAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</button>} />
	);
	const guide = <RankGuide key="guide" metric={metric} contest={!!contest} />;
	const evolution = me && (data?.series?.filter(p => p.position > 0).length ?? 0) > 1 && <RankEvolution key="evolution" series={data!.series} metric={metric} />;
	const rows = !me ? (prizeCard ? [[prizeCard, guide], [podiumCard, listCard]] : [[podiumCard, listCard], [guide]])
		: prizeCard ? [[prizeCard, aroundCard || podiumCard || listCard], aroundCard ? [podiumCard, listCard] : podiumCard ? [listCard] : [], [evolution, guide]]
		: aroundCard ? [[aroundCard, podiumCard || listCard], podiumCard ? [listCard] : [], [evolution, guide]]
		: [[podiumCard, listCard], [evolution, guide]];

	return (
		<div className="rank" aria-busy={loading}>
			{prizeId ? <div className="rank-filters"><p>{contest?.title ?? 'Disputa com prêmio'}</p><Link className="rank-chip" to="/motorista?aba=rankings"><ArrowLeft size={17} aria-hidden="true" />Ranking livre</Link></div>
				: <RankFilters f={f} drive={drive} networks={networks} phrase={phrase} set={next => setFilters(old => ({ ...old, ...next, ...(next === initial && { drive: undefined }) }))} />}
			{error ? (
				<RankPanel title={<>O ranking <em>não carregou.</em></>} action={<button className="rank-go" onClick={retry} disabled={loading}>{loading ? 'Tentando…' : 'Tentar de novo'}</button>}>{error}</RankPanel>
			) : !data ? <Skeleton /> : (
				<div className="rank-body">
					{hero(data)}
					{!data.needsRegion && !data.needsCompany && rows.map((row, i) => { const cards = row.filter(Boolean); return !!cards.length && <div className="rank-two" key={i}>{cards}</div>; })}
				</div>
			)}
			{!prizes.loading && <OtherPrizes list={prizes.list} now={now} shown={contest ?? next} error={prizes.error} retry={prizes.retry} />}
		</div>
	);
}
