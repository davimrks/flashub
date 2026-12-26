import './rankings.css';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { errorText, evAction } from '@/lib/ev';
import { cheer, standing, view, type Cheer } from '@/lib/rank-step';
import { fetchRankings, moreRankings, PERIOD_PRESETS, type Drive, type PeriodPreset, type RankingMetric, type RankingResult, type RankingScope } from '@/lib/rankings';
import type { WorkspaceData } from '@/lib/workspace-data';
import { RankEvolution, RankGuide } from './rank-board';
import { RankHero, RankInvite, RankPanel } from './rank-hero';
import { RankBand } from './rank-prize';
import { RankTable } from './rank-table';
import { modelLabel, retiredVehicle, type Vehicle } from './vehicle';

const metrics: Record<RankingMetric, string> = { kwh: 'Energia', charges: 'Recargas', units: 'Eletropostos', co2: 'CO₂ evitado', economy: 'Economia' };
const scopes: Record<RankingScope, string> = { global: 'Todas as redes', operator: 'Minha rede', regional: 'Meu estado' };
const cars: Record<Drive, string> = { ev: 'Elétricos', hybrid: 'Híbridos', all: 'Todos os carros' };
const periods: Record<PeriodPreset, string> = { today: 'hoje', '7d': 'últimos 7 dias', '30d': 'últimos 30 dias', month: 'este mês', year: 'este ano', custom: 'período escolhido' };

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

const Pills = <T extends string>({ label, value, options, onPick, className }: { label: string; value?: T; options: [T, string][]; onPick: (v: T) => void; className: string }) => (
	<div className={className} role="group" aria-label={label}>
		{options.map(([id, text]) => <button type="button" key={id} aria-pressed={value === id} onClick={() => onPick(id)}>{text}</button>)}
	</div>
);

function Select<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) {
	return (
		<label className="rank-select">
			<span>{label}</span>
			<select value={value} onChange={e => onPick(e.target.value as T)}>{options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}</select>
			<ChevronDown size={18} aria-hidden="true" />
		</label>
	);
}

/** Everything that changes the list lives on top of it. The kind of car is above, because it changes the whole page. */
function RankFilters({ f, networks, phrase, set }: { f: Filters; networks: { id: string; name: string }[]; phrase: string; set: (next: Partial<Filters>) => void }) {
	const problem = datesProblem(f);
	const changed = f.scope !== initial.scope || f.metric !== initial.metric || f.preset !== initial.preset;
	return (
		<div className="rank-filters">
			<div className="rank-when">
				<span aria-hidden="true">Período</span>
				<Pills className="rank-periods" label="Período" value={f.preset} options={PERIOD_PRESETS.map(p => [p.id, p.label])} onPick={preset => set({ preset })} />
			</div>
			<Select label="Classificar por" value={f.metric} options={Object.entries(metrics) as [RankingMetric, string][]} onPick={metric => set({ metric })} />
			<Select label="Quem participa" value={f.scope} options={Object.entries(scopes) as [RankingScope, string][]} onPick={scope => set({ scope, network: '' })} />
			{f.scope === 'operator' && networks.length > 1 && <Select label="Rede" value={f.network || networks[0].id} options={networks.map(n => [n.id, n.name])} onPick={network => set({ network })} />}
			{f.preset === 'custom' && (
				<div className="rank-dates">
					<label>De<input type="date" value={f.customStart} onChange={e => set({ customStart: e.target.value })} /></label>
					<label>Até<input type="date" value={f.customEnd} onChange={e => set({ customEnd: e.target.value })} /></label>
					{problem && <p role="status">{problem}</p>}
				</div>
			)}
			{changed && <button className="rank-link" onClick={() => set({ ...initial })}>Limpar filtros</button>}
			<p className="sr-only" aria-live="polite">{phrase}</p>
		</div>
	);
}

export function DriverRankings({ workspace, onData }: { workspace: WorkspaceData; onData: () => void }) {
	const [f, setFilters] = useState<Filters>(initial);
	const [shown, setShown] = useState<Shown | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState('');
	const [round, setRound] = useState(0);
	const [networks, setNetworks] = useState<{ id: string; name: string }[]>([]);
	const [stale, setStale] = useState(false);
	const [car, setCar] = useState<Vehicle | null>();
	const [firstDrive, setFirstDrive] = useState<Drive>();
	const user = workspace.user?.id ?? '';
	const waiting = !!datesProblem(f);
	const retry = () => setRound(n => n + 1);
	const latest = useRef(shown);
	latest.current = shown;

	useEffect(() => {
		let active = true;
		// Without the car the ranking still works. It only opens on every car and shows no picture.
		evAction('vehicle_get').then(r => { if (active) setCar(r.vehicle as Vehicle | null); }).catch(() => { if (active) setCar(old => old ?? null); });
		return () => { active = false; };
		// Asked again with the list, in case the car changed on another device.
	}, [round]);

	useEffect(() => {
		if (waiting) return setLoading(false);
		let active = true;
		setLoading(true);
		const request = fetchRankings({ ...f, network: f.scope === 'operator' ? f.network : undefined });
		request.then(data => {
			if (!active) return;
			const plain = !f.drive && f.scope === 'global' && f.metric === 'kwh' && f.preset === '30d';
			setShown({ data, asked: f, cheer: plain ? sinceLastVisit(user, data.drive || 'all', data) : null });
			if (!f.drive) setFirstDrive(data.drive);
			if (f.scope === 'operator') setNetworks(data.networks ?? []);
			setError('');
			setStale(false);
		}).catch(e => {
			// Keeping the previous list here would show one selection under the name of another.
			if (!active) return;
			if (latest.current && latest.current.asked === f) return setStale(true);
			setShown(null);
			setError(navigator.onLine ? errorText(e) : 'Você está sem conexão. O ranking volta quando a internet voltar.');
		}).finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [f, round, waiting, user]);

	useEffect(() => {
		if (!error && !stale) return;
		const again = () => setRound(n => n + 1);
		window.addEventListener('online', again);
		return () => window.removeEventListener('online', again);
	}, [error, stale]);

	// The car of today, and until it arrives, the kind the server opened with.
	const ownDrive: Drive | undefined = car ? car.drive || 'all' : firstDrive;
	const drive = f.drive ?? firstDrive ?? 'all';

	const data = shown?.data;
	const asked = shown?.asked ?? f;
	const metric = asked.metric;
	const me = data?.me ?? null;
	const entries = data?.entries ?? [];
	const total = data?.total ?? 0;
	const photo = car?.brand && !retiredVehicle(car) ? { vehicle: car, name: car.brand + ' ' + modelLabel(car.brand, car.model) } : undefined;
	const mine = new Set((workspace.records.drivers ?? []).filter(d => d.user === user).map(d => d.id));
	const charged = (workspace.records.sessions ?? []).some(s => s.status === 'confirmed' && mine.has(s.driver));
	// Until both dates are chosen, the page still shows the previous selection, and says so.
	const said = waiting && shown ? shown.asked : f;
	const where = said.scope === 'operator' ? networks.find(n => n.id === (said.network || networks[0]?.id))?.name ?? 'minha rede' : 'meu estado';
	const phrase = [metrics[said.metric], periods[said.preset], drive === 'all' ? 'todos os carros' : drive === 'ev' ? 'carros elétricos' : 'carros híbridos', said.scope === 'global' ? '' : where].filter(Boolean).join(', ');

	function hero(result: RankingResult): ReactNode {
		if (result.needsRegion) return <RankPanel title={<>Falta só o <em>seu estado.</em></>} action={<button className="rank-go" onClick={onData}>Informar meu estado</button>}>Com ele, comparamos você com motoristas da mesma região.</RankPanel>;
		if (result.needsCompany) return <RankPanel title={<>Entre em <em>uma rede.</em></>} action={<Link className="rank-go" to="/motorista?aba=programas">Ver programas</Link>}>Esta classificação reúne quem participa da mesma rede que você.</RankPanel>;
		// The kind of the list on screen, not of the button just pressed.
		const selected = result.drive ?? 'all';
		const place = view(selected, ownDrive, !!me);
		if (place === 'elsewhere' && ownDrive)
			return (
				<RankPanel title={<>Seu carro disputa <em>nos {cars[ownDrive].toLowerCase()}.</em></>} car={photo} action={<button className="rank-go" onClick={() => setFilters({ ...f, drive: ownDrive })}>Ver os {cars[ownDrive].toLowerCase()}</button>}>
					{me ? <>As recargas que você fez com {me.vehicle ? 'o ' + me.vehicle : 'o carro anterior'} continuam nesta tabela, em <b>{me.position}º</b>. As próximas contam nos {cars[ownDrive].toLowerCase()}.</>
						: <>Aqui você acompanha quem dirige {selected === 'ev' ? 'um carro elétrico' : 'um carro híbrido'}.</>}
				</RankPanel>
			);
		if (place === 'mine' && me) return <RankHero me={me} state={standing(me, entries)} total={total} metric={metric} cheer={shown!.cheer} car={photo} />;
		return <RankInvite charged={charged} text={charged ? 'Você não tem recarga confirmada nesta seleção.' : 'Uma recarga confirmada já coloca você na classificação.'} action={charged && f.preset !== 'year' && <button className="rank-link" onClick={() => setFilters({ ...f, preset: 'year' })}>Ver este ano</button>} />;
	}

	const reach = !!data && !data.needsRegion && !data.needsCompany;
	async function more() {
		const from = shown!;
		const people = await moreRankings(from.data, { scope: from.asked.scope, metric: from.asked.metric, network: from.data.network }).catch(() => null);
		if (!people) return;
		// Someone may leave or join between two pages. An empty page means the end.
		setShown(now => (now === from ? { ...from, data: { ...from.data, entries: [...from.data.entries, ...people], total: people.length ? from.data.total : from.data.entries.length } } : now));
	}
	const table = (
		<RankTable
			entries={reach ? entries : []} me={reach ? me : null} total={reach ? total : undefined} {...{ metric, loading, stale }}
			updatedAt={data?.updatedAt} onRefresh={retry} onPrivacy={onData}
			onMore={reach && !loading && entries.length < total ? more : undefined}
			filters={<RankFilters f={f} networks={networks} phrase={phrase} set={next => setFilters(old => ({ ...old, ...next }))} />}
			empty={reach && total ? undefined
				: !data && !error ? <div className="rank-wait" role="status"><span className="sr-only">Carregando a classificação</span>{[0, 1, 2, 3, 4].map(i => <i className="skeleton" key={i} />)}</div>
				: <p className="rank-none">{error ? 'A lista volta assim que o ranking carregar.' : data?.needsRegion ? 'Informe seu estado para ver esta lista.' : data?.needsCompany ? 'Entre em uma rede para ver esta lista.' : 'Ninguém recarregou nesta seleção ainda. Tente um período maior.'}</p>}
		/>
	);
	const evolution = reach && me && view(data?.drive ?? 'all', ownDrive, true) === 'mine' && (data?.series?.filter(p => p.position > 0).length ?? 0) > 1 && <RankEvolution series={data!.series} metric={metric} />;

	return (
		<div className="rank" aria-busy={loading}>
			<Pills className="rank-cars" label="Tipo de carro" value={f.drive ?? ownDrive} options={[['ev', cars.ev], ['hybrid', cars.hybrid], ['all', cars.all]]} onPick={v => setFilters(old => ({ ...old, drive: v }))} />
			<div className="rank-body">
				{error ? <RankPanel title={<>O ranking <em>não carregou.</em></>} action={<button className="rank-go" onClick={retry} disabled={loading}>{loading ? 'Tentando…' : 'Tentar de novo'}</button>}>{error}</RankPanel>
					: data ? hero(data) : <div className="rank-hero on-dark rank-hold" />}
				<RankBand round={round} />
				{table}
				<div className="rank-two">{evolution}<RankGuide metric={metric} /></div>
			</div>
		</div>
	);
}
