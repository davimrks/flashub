import { CarFront, BatteryCharging, Fuel, Layers, ArrowUpRight } from 'lucide-react';
import './rank-focus.css';
import './rank-stage.css';
import { Link,useSearchParams } from 'react-router';
import { RankingPrizes, usePrizes } from '@/components/prizes';
import { evAction } from '@/lib/ev';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Building2, Check, Zap, MapPin, Leaf, TrendingDown, Repeat2, Trophy, Crown, ChevronUp, ChevronDown, Minus, Sparkles, Info, TrendingUp, Users, Clock, Target, Medal, Search, X, List } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from 'recharts';
import { drives, type Drive, SCOPES, METRICS, PERIOD_PRESETS, fetchRankings, formatScore, type RankingScope, type RankingMetric, type RankingView, type PeriodPreset, type RankingResult, type RankingEntry } from '@/lib/rankings';
import { errorText } from '@/lib/ev';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';
import { EmptyState } from '@/components/empty-state';
import type { WorkspaceData } from '@/lib/workspace-data';
const METRIC_ICONS: Record<RankingMetric, typeof Zap> = {
  kwh: Zap,
  units: MapPin,
  co2: Leaf,
  economy: TrendingDown,
  charges: Repeat2
};
const metricTitles:Record<RankingMetric,string>={kwh:'Energia (kWh)',units:'Estações visitadas',co2:'CO₂ evitado',economy:'Economia estimada',charges:'Recargas'};
const periodHints:Record<PeriodPreset,string>={today:'Desde a meia-noite','7d':'Últimos sete dias','30d':'Últimos trinta dias',month:'Desde o início do mês',year:'Desde 1º de janeiro',custom:'Escolha o primeiro e o último dia'};
function RankChoice<T extends string>({label,value,items,onPick}:{
 label:string; value:T; items:{id:T;label:string;description?:string;icon:typeof Zap}[]; onPick:(id:T)=>void;
}){
 const [open,setOpen]=useState(false);
 const current=items.find(i=>i.id===value)??items[0];
 if(!current)return null;
 const Icon=current.icon;
 return <Popover open={open} onOpenChange={setOpen}>
  <PopoverTrigger asChild><button className="rank-choice">
   <span>{label}</span><strong><Icon size={17}/>{current.label}<ChevronDown size={16}/></strong>
  </button></PopoverTrigger>
  <PopoverContent align="start" collisionPadding={12} className="rank-menu" aria-label={label}>
   <h3>{label}</h3>
   {items.map(({id,label:option,description,icon:Symbol})=><button key={id} aria-pressed={id===value} onClick={()=>{onPick(id);setOpen(false)}}>
    <Symbol size={18}/><span><b>{option}</b>{description&&<small>{description}</small>}</span>{id===value&&<Check size={18}/>}
   </button>)}
  </PopoverContent>
 </Popover>;
}
const PLACE_META = [{
  place: 1,
  ring: 'rk-gold',
  medal: Medal,
  label: 'Ouro'
}, {
  place: 2,
  ring: 'rk-silver',
  medal: Medal,
  label: 'Prata'
}, {
  place: 3,
  ring: 'rk-bronze',
  medal: Medal,
  label: 'Bronze'
}];
function Avatar({
  entry,
  size = 40,
  ring
}: {
  entry: RankingEntry;
  size?: number;
  ring?: string;
}) {
  const url = entry.avatar && entry.userId ? `${POCKETBASE_API_URL}/api/files/users/${entry.userId}/${entry.avatar}` : null;
  const cls = `rk-avatar ${ring ?? ''}`;
  if (url) {
    return <img src={url} alt="" className={cls} style={{
      width: size,
      height: size
    }} />;
  }
  const initials = (entry.name || '?').slice(0, 2).toUpperCase();
  return <span className={cls} style={{
    width: size,
    height: size
  }}>
			{initials}
		</span>;
}
function TrendPill({
  entry,
  compact
}: {
  entry: RankingEntry;
  compact?: boolean;
}) {
  if (entry.trend === 'new' || entry.prevPosition === null) {
    return <span className="rk-trend rk-trend-new">Nova</span>;
  }
  if (entry.trend === 'up') {
    return <span className="rk-trend rk-trend-up">
				<ChevronUp size={12} /> {compact ? entry.prevPosition - entry.position : `${entry.prevPosition - entry.position} pos.`}
			</span>;
  }
  if (entry.trend === 'down') {
    return <span className="rk-trend rk-trend-down">
				<ChevronDown size={12} /> {compact ? entry.position - entry.prevPosition : `${entry.position - entry.prevPosition} pos.`}
			</span>;
  }
  return <span className="rk-trend rk-trend-same"><Minus size={12} /></span>;
}
function Podium({
  entries,
  metric,
  immersive
}: {
  entries: RankingEntry[];
  metric: RankingMetric;
  immersive?: boolean;
}) {
  if (entries.length === 0) {
    return <EmptyState title="Sem pódio" description="Não há participantes suficientes neste período." />;
  }
  if(entries.some(e=>e.tied))return <div className="rk-leaderboard panel">{entries.map(entry=><LeaderboardRow key={entry.key} entry={entry} metric={metric}/>)}</div>;
  // Keep shared positions together and include every tied entrant.
  const display = entries.length >= 2 && !entries.some(e=>e.tied)
    ? [entries[1],entries[0],...entries.slice(2)] : entries;
  const mapped = display.map(entry => ({
    entry,
    place: entry.position
  }));
  const sizes: Record<number, number> = {
    1: immersive ? 76 : 64,
    2: immersive ? 60 : 52,
    3: immersive ? 54 : 48
  };
  return <div className={`rk-podium ${immersive ? 'rk-podium-immersive' : ''}`}>
			<div className="rk-podium-stage">
				{mapped.map(({
        entry,
        place
      }) => {
        const meta = PLACE_META[place - 1];
        const Icon = meta.medal;
        return <div key={entry.key} className={`rk-podium-col rk-podium-${place}`}>
							{place === 1 && <Crown className="rk-crown" size={immersive ? 30 : 24} />}
							<div className="rk-podium-avatar-wrap">
								<Avatar entry={entry} size={sizes[place]} ring={meta.ring} />
								{entry.tied && <span className="rk-podium-you">Empate</span>}
							</div>
							<p className="rk-podium-name">{entry.isMe ? 'Você' : entry.name}</p>
            <small className="rank-car">{[entry.vehicle, entry.drive && drives[entry.drive]].filter(Boolean).join(' · ')}</small>
							<p className="rk-podium-score">{formatScore(metric, entry.score)}</p>
							<div className={`rk-podium-block ${meta.ring}`}>
								<Icon size={19} className="rk-podium-medal-icon" aria-hidden="true" />
								<span className="rk-podium-place">{place}º</span>
								<small className="rk-podium-finish">{entry.prizeCents&&!entry.tied?(entry.prizeCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):meta.label}</small>
							</div>
						</div>;
      })}
			</div>
		</div>;
}
function LeaderboardRow({
  entry,
  metric
}: {
  entry: RankingEntry;
  metric: RankingMetric;
}) {
  const isTop3 = entry.position <= 3;
  return <div className={`rk-row ${entry.isMe ? 'rk-row-me' : ''} ${isTop3 ? `rk-row-top rk-row-top-${entry.position}` : ''}`}>
			<div className="rk-row-pos">
				{isTop3 ? <span className={`rk-pos-medal ${PLACE_META[entry.position - 1].ring}`}>{entry.position}</span> : <span className="rk-pos-num">{entry.position}</span>}
			</div>
			<Avatar entry={entry} size={38} />
			<div className="rk-row-main">
				<p className="rk-row-name">{entry.isMe ? 'Você' : entry.name}</p>
            <small className="rank-car">{[entry.vehicle, entry.drive && drives[entry.drive]].filter(Boolean).join(' · ')}</small>
        {entry.prizeCents&&!entry.tied&&<small className="place-award">{(entry.prizeCents/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</small>}
        {!!entry.criteria?.length&&<small>Desempate · {entry.criteria.join(' · ')}</small>}
        {entry.tied&&<small>Posição compartilhada</small>}
        {entry.tiebreak!=null&&<small>Desempate · {formatScore(metric==='units'||metric==='charges'?'kwh':'charges',entry.tiebreak)}</small>}
			</div>
			<div className="rk-row-score">{formatScore(metric, entry.score)}</div>
			<div className="rk-row-trend"><TrendPill entry={entry} compact /></div>
		</div>;
}
function timeAgo(iso?: string): string {
  if (!iso) return '—';
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.round(diff / 60000);
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min atrás`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h atrás`;
  return `${Math.floor(h / 24)} d atrás`;
}
function EvolutionChart({
  data,
  metric
}: {
  data: RankingResult;
  metric: RankingMetric;
}) {
  const series = data.series ?? [];
  if (series.length < 2) {
    return <EmptyState title="Sem histórico suficiente" description="A evolução aparece com pelo menos dois pontos no período. Tente um intervalo maior, como 30 dias ou este ano." />;
  }
  const shortPeriod = Date.parse(series.at(-1)!.at)-Date.parse(series[0].at)<86400000;
  const chartData = series.map(p => ({
    at: p.at,
    pos: p.position || null,
    score: p.score,
    leader: p.leader,
    label: new Date(p.at).toLocaleString('pt-BR',shortPeriod?{dateStyle:'short',timeStyle:'short'}:{day:'2-digit',month:'2-digit'})
  }));
  const hasPos = chartData.some(p => p.pos !== null && p.pos > 0);
  return <div className="rk-charts">
			<div className="panel rk-chart-panel">
				<div className="rk-chart-head">
					<span className="rk-chart-title"><TrendingUp size={15} /> Sua pontuação acumulada</span>
					<span className="rk-chart-sub">{formatScore(metric, chartData.at(-1)?.score ?? 0)}</span>
				</div>
				<div className="rk-chart-canvas">
					<ResponsiveContainer width="100%" height="100%">
						<LineChart data={chartData} margin={{
            top: 10,
            right: 12,
            bottom: 4,
            left: -8
          }}>
							<CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
							<XAxis dataKey="label" tick={{
              fontSize: 12,
              fill: 'hsl(var(--muted-foreground))'
            }} tickLine={false} axisLine={false} minTickGap={16} />
							<YAxis tick={{
              fontSize: 12,
              fill: 'hsl(var(--muted-foreground))'
            }} tickLine={false} axisLine={false} width={40} />
							<RechartsTooltip contentStyle={{
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 10,
              fontSize: 11,
              color: 'hsl(var(--foreground))'
            }} labelStyle={{
              color: 'hsl(var(--muted-foreground))',
              fontWeight: 700
            }} formatter={(v: number) => [formatScore(metric, v), 'Pontuação']} />
							<Line type="monotone" dataKey="score" stroke="var(--lime)" strokeWidth={2.5} dot={{
              r: 3,
              fill: 'var(--lime)'
            }} activeDot={{
              r: 5
            }} isAnimationActive={false} />
						</LineChart>
					</ResponsiveContainer>
				</div>
			</div>

			<div className="panel rk-chart-panel">
				<div className="rk-chart-head">
					<span className="rk-chart-title"><Trophy size={15} /> Sua posição no ranking</span>
					<span className="rk-chart-sub">{hasPos ? `${chartData.at(-1)?.pos ?? '—'}º` : '—'}</span>
				</div>
				<div className="rk-chart-canvas">
					<ResponsiveContainer width="100%" height="100%">
						<LineChart data={chartData} margin={{
            top: 10,
            right: 12,
            bottom: 4,
            left: -8
          }}>
							<CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
							<XAxis dataKey="label" tick={{
              fontSize: 12,
              fill: 'hsl(var(--muted-foreground))'
            }} tickLine={false} axisLine={false} minTickGap={16} />
							<YAxis reversed tick={{
              fontSize: 12,
              fill: 'hsl(var(--muted-foreground))'
            }} tickLine={false} axisLine={false} width={40} allowDecimals={false} domain={[1,Math.max(2,...chartData.map(p=>p.pos??1))]} />
							<RechartsTooltip contentStyle={{
              background: 'hsl(var(--card))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 10,
              fontSize: 11,
              color: 'hsl(var(--foreground))'
            }} labelStyle={{
              color: 'hsl(var(--muted-foreground))',
              fontWeight: 700
            }} formatter={(v: number) => [v ? `${v}º` : '—', 'Posição']} />
							<Line type="monotone" dataKey="pos" stroke="var(--rank-chart)" strokeWidth={2.5} dot={{
              r: 3,
              fill: 'var(--rank-chart)'
            }} activeDot={{
              r: 5
            }} isAnimationActive={false} />
						</LineChart>
					</ResponsiveContainer>
				</div>
			</div>
		</div>;
}
function rankingSummary(me: RankingEntry | null, total: number): string {
  if (!me) return 'Você ainda não tem recargas confirmadas nesta seleção.';
  if (me.tied) return 'Você divide o '+me.position+'º lugar. A premiação em caso de empate depende do regulamento.';
  if (me.position === 1) return 'Você lidera esta classificação parcial.';
  if (me.prevPosition) return 'Sua posição passou de '+me.prevPosition+'º no intervalo anterior para '+me.position+'º entre '+total+' participantes.';
  return 'Você está em '+me.position+'º lugar. Não há posição sua no intervalo anterior para comparar.';
}
function ClassificationGuide({metric,scope}:{metric:RankingMetric;scope:RankingScope}){
 const [show,setShow]=useState(false);
 const tie=metric==='charges'||metric==='units'?'mais energia carregada':'mais recargas confirmadas';
 const examples:Record<RankingMetric,string>={
  kwh:'Duas recargas de 12 e 18 kWh somam 30 kWh.',
  units:'Três recargas na mesma estação contam como uma estação visitada.',
  charges:'Duas recargas confirmadas no mesmo local contam como duas recargas.',
  co2:'10 kWh equivalem a uma estimativa de 9 kg de CO₂ evitado.',
  economy:'10 kWh equivalem a R$ 30 de economia estimada. Esse valor não é um prêmio.'
 };
 return <details className="rank-guide rule-card">
  <summary><Info size={18}/>Como funciona a classificação?<ChevronDown size={17}/></summary>
  <div className="rule-steps">
   <div><Users size={19}/><b>Quem participa</b><p>{SCOPES.find(s=>s.id===scope)?.description}. Só entram recargas confirmadas e associadas a um motorista.</p></div>
   <div><Target size={19}/><b>{metricTitles[metric]}</b><p>O maior resultado no período fica em primeiro. {examples[metric]}</p></div>
   <div><Medal size={19}/><b>Se houver empate</b><p>Fica à frente quem tiver {tie}. Se ainda houver empate, os motoristas dividem a posição.</p></div>
  </div>
  <button className="rule-more" aria-expanded={show} onClick={()=>setShow(!show)}><TrendingUp size={16}/>Como interpretar as setas?<ChevronDown size={15}/></button>
  {show&&<div className="rule-example"><b>8º → 5º <span>↑ 3</span></b><p>Você subiu três posições em relação ao intervalo anterior de mesma duração. “Nova” indica que não havia posição anterior.</p></div>}
  <p>A lista mostra até 100 participantes. Sua posição considera todos. Horários locais. Para disputar prêmios, abra uma competição acima e confira as regras dela.</p>
 </details>
}
export function DriverRankings({
  workspace: _workspace
}: {
  workspace: WorkspaceData;
}) {
  const [params]=useSearchParams();
  const prizeId=params.get('premio');
  const races=usePrizes();
  const {now}=races;
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [vehicle,setVehicle]=useState('');
  const [ownDrive,setOwnDrive]=useState<Drive>();
  const [drive, setDrive] = useState<Drive>();
  const [scope, setScope] = useState<RankingScope>('global');
  const [regularMetric, setMetric] = useState<RankingMetric>('kwh');
  const [view, setView] = useState<RankingView>('general');
  const [preset, setPreset] = useState<PeriodPreset>('30d');
  const [network,setNetwork]=useState('');
  const [networks,setNetworks]=useState<{id:string;name:string}[]>([]);
  const [retry,setRetry]=useState(0);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [data, setData] = useState<RankingResult | null>(null);
  const metric=data?.prize?.metric??regularMetric;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [compareLeader,setCompareLeader]=useState(false);
  const [visible, setVisible] = useState(10);
  useEffect(() => {
    let active = true;
    setData(null);
    if(!prizeId&&preset==='custom'&&(!customStart||!customEnd||customStart>customEnd)){
      setLoading(false);
      setError(!customStart||!customEnd?'Escolha as duas datas para ver o ranking.':'O início deve ser anterior ou igual ao fim.');
      return;
    }
    setLoading(true);
    setError('');
    setVisible(10);
    setCompareLeader(false);
    const request=prizeId?evAction('rankings',{prize:prizeId}) as unknown as Promise<RankingResult>:fetchRankings({
      drive, network:scope==="operator"?network:undefined,
      scope,
      metric:regularMetric,
      preset,
      customStart,
      customEnd
    });
    request.then(res => {
      if (active) {
        setData(res);
        if(res.myVehicle) setVehicle(res.myVehicle);
        if(!drive && !prizeId && res.drive) setOwnDrive(res.drive);
        if(scope==="operator")setNetworks(res.networks??[]);
        setLoading(false);
      }
    }).catch(e => {
      if (active) {
        setError(errorText(e));
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [scope, regularMetric, preset, customStart, customEnd,network,retry,prizeId,drive]);
  const startsAt=data?.upcoming?data.prize?.start:undefined;
  useEffect(()=>{if(startsAt&&Date.parse(startsAt)<=now)setRetry(n=>n+1)},[startsAt,now]);
  const me = data?.me ?? null;
  const entries = useMemo(()=>data?.prize?data.entries.map(e=>({
    ...e,criteria:e.tieScores?.map((v,i)=>formatScore(data.prize!.ties[i],v)),
    prizeCents:data.prize!.cents[e.position-1]
  })):data?.entries??[],[data]);
  const leader = data?.leader ?? entries[0] ?? null;

  const showEstimate = metric === 'co2' || metric === 'economy';
  const hasActiveFilters = (!!drive && drive!==ownDrive) || scope !== 'global' || metric !== 'kwh' || preset !== '30d' || !!customStart || !!customEnd;
  const clearFilters = () => {
    setDrive(undefined);
    setScope('global');setNetwork('');
    setMetric('kwh');
    setPreset('30d');
    setCustomStart('');
    setCustomEnd('');
  };
  const above = me && me.position <= entries.length+1
    ? [...entries].reverse().find(entry=>entry.position < me.position) : undefined;
  const target = compareLeader || !above ? leader : above;
  const change = me?.prevPosition != null ? me.prevPosition - me.position : null;
  const total = data?.total ?? 0;
  const payout = me && data?.prize?.cents[me.position-1];
  const top3 = entries.filter(e=>e.position<=3);
  const rest = entries.slice(top3.length);
  const visibleRest = rest.slice(0, Math.max(0,visible-top3.length));
  const hasData = entries.length > 0;
  const tabs: {
    id: RankingView;
    label: string;
    icon: typeof Trophy;
  }[] = [{
    id: 'general',
    label: 'Classificação',
    icon: Trophy
  }, {
    id: 'evolution',
    label: 'Evolução',
    icon: TrendingUp
  }, {
    id: 'podium',
    label: 'Pódio',
    icon: Crown
  }];
  const standing = me && target && !data?.upcoming && (
    <section className="race-score" aria-label="Seu desempenho">
      <div className="race-standing">
        <span>
          {me.tied
            ? 'Posição compartilhada'
            : data?.prize
              ? 'Sua posição'
              : 'Sua posição · ' + PERIOD_PRESETS.find((p) => p.id === preset)?.label}
        </span>
        <div>
          <strong>{me.position}º</strong>
          <span>de {total}</span>
        </div>
        <small>
          {change === null
            ? 'Sem posição no período anterior'
            : !change
              ? 'Mesma posição'
              : (change > 0 ? 'Subiu ' : 'Caiu ') +
                Math.abs(change) +
                (Math.abs(change) === 1 ? ' posição' : ' posições')}
        </small>
      </div>
      <div className="race-comparison">
        <div className="race-measure">
          <strong>{formatScore(metric, me.score)}</strong>
          {above && above.position !== 1 && (
            <button type="button" onClick={() => setCompareLeader((v) => !v)}>
              {compareLeader ? 'Comparar com o ' + above.position + 'º' : 'Comparar com o líder'}
              <ArrowUpRight size={15} />
            </button>
          )}
        </div>
        <div className="race-line" aria-hidden="true">
          <i
            style={{ width: (target.score > 0 ? Math.min(100, (100 * me.score) / target.score) : 100) + '%' }}
          />
        </div>
        <p aria-live="polite">
          {me.position === 1
            ? me.tied
              ? 'Você divide o primeiro lugar.'
              : 'Você lidera esta classificação.'
            : target.score === me.score
              ? 'Pontuação igual à do ' + target.position + 'º. A ordem depende do desempate.'
              : 'Diferença de ' +
                formatScore(metric, target.score - me.score) +
                ' para o ' +
                target.position +
                'º lugar (' +
                formatScore(metric, target.score) +
                ').'}
        </p>
        {data?.prize && (
          <b>
            {me.tied
              ? 'Empate em análise'
              : payout
                ? 'Prêmio previsto · ' +
                  (payout / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
                : 'Fora das posições premiadas'}
          </b>
        )}
      </div>
    </section>
  );
  return <div className="rk-page">
			<header className="rk-header">
				<div className="rk-header-titles">

					<h1 className="page-title duo">Sua posição <em>no ranking.</em></h1>
					<p className="page-subtitle">{prizeId?'Confira sua posição e as regras da disputa.':'Compare suas recargas ou escolha uma disputa com prêmios.'}</p>
				</div>
				<div className="rk-header-meta">
					<span className="rk-meta-pill"><Users size={13} /> {data?.total ?? '—'} {data?.total===1?'participante':'participantes'}</span>
					<button className="rk-meta-pill" onClick={()=>setRetry(r=>r+1)} disabled={loading} title="Atualizar ranking"><Clock size={14}/> {loading?'Atualizando…':'Atualizar'} {data?.updatedAt&&'· '+timeAgo(data.updatedAt)}</button>
				</div>
			</header>

			{!prizeId && <section className="drive-panel">
        <div className="rank-car-info">
          <CarFront size={32}/><div><small>Seu veículo</small><strong>{vehicle || 'Comparar veículos'}</strong>
          <p>{ownDrive && ownDrive!=='all'?drives[ownDrive]:'Comparação livre'}</p></div>
        </div>
        <div className="class-options" role="group" aria-label="Motorização">
          {(['ev','hybrid','all'] as const).map(key=>{
            const Icon = {ev:BatteryCharging,hybrid:Fuel,all:Layers}[key];
            return <button key={key} aria-pressed={(drive ?? data?.drive ?? ownDrive) === key} onClick={()=>setDrive(key)}>
              <Icon size={22}/>{drives[key]}</button>
          })}
        </div>
        <small>{(drive ?? data?.drive ?? ownDrive)==='all'?'Comparação entre todas as motorizações, sem premiação.':'Conta o veículo registrado na importação de cada recarga.'}</small>
      </section>}
      {!prizeId && standing}
      <RankingPrizes key={prizeId || 'livre'} source={races} current={prizeId?data?.prize:undefined} expanded={params.get('aba')==='premiacoes'}/>
      {prizeId && standing}
      {prizeId&&<Link className="ranking-return" to="/motorista?aba=rankings">← Voltar ao ranking livre</Link>}
      {!prizeId&&<><div className="compact-ranking">
        <button className="rank-settings" aria-expanded={filtersOpen} aria-controls="ranking-filters" onClick={()=>setFiltersOpen(!filtersOpen)}>
          <span><b>{metricTitles[metric]} · {PERIOD_PRESETS.find(p=>p.id===preset)?.label}</b>
          <small>{scope==='global'?'Todas as redes':scope==='regional'?'Meu estado':networks.find(n=>n.id===network)?.name || 'Minha rede'}</small></span>
          <span>Filtros {filtersOpen?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</span>
        </button>
        <div id="ranking-filters" className="rk-toolbar panel" data-open={filtersOpen}>
				<div className="ranking-pickers">
          <RankChoice<RankingScope> label="Abrangência" value={scope} items={SCOPES.map(s=>({...s,icon:s.id==='regional'?MapPin:s.id==='operator'?Building2:Users,label:s.id==='global'?'Todas as redes':s.id==='regional'?'Meu estado':'Minha rede'}))} onPick={setScope}/>
          <RankChoice<PeriodPreset> label="Período" value={preset} items={PERIOD_PRESETS.map(p=>({...p,description:periodHints[p.id],icon:CalendarDays}))} onPick={setPreset}/>
          <RankChoice<RankingMetric> label="Classificar por" value={metric} items={METRICS.map(m=>({...m,icon:METRIC_ICONS[m.id],label:metricTitles[m.id]}))} onPick={setMetric}/>
          {scope==='operator'&&networks.length>0&&<RankChoice label="Operadora" value={network||networks[0].id} items={networks.map(n=>({id:n.id,label:n.name,icon:Building2}))} onPick={setNetwork}/>}
        </div>
        {hasActiveFilters && <button className="ranking-reset" onClick={clearFilters}><X size={14}/>Limpar filtros</button>}
        {preset === 'custom' && <div className="rk-custom">
						<label className="rk-date-field">
							<span>De</span>
							<input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)} />
						</label>
						<label className="rk-date-field">
							<span>Até</span>
							<input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)} />
						</label>
					</div>}
			</div>

			</div>
      <ClassificationGuide metric={metric} scope={scope}/></>}
      {!prizeId&&data?.start&&data.end&&<p className="rank-period">{new Date(data.start).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})} até {new Date(data.end).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'})}</p>}
      {/* Tabs */}
			<div className="rk-tabs" role="group" aria-label="Visualização do ranking">
				{tabs.map(t => {
        const Icon = t.icon;
        return <button key={t.id} aria-pressed={view===t.id} className={`rk-tab ${view === t.id ? 'active' : ''}`} onClick={event=>{
          setView(t.id);
          const tabs = event.currentTarget.parentElement;
          if (tabs && tabs.getBoundingClientRect().bottom > window.innerHeight - 460) {
            tabs.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
          }
        }}>
							<Icon size={20} /> {t.label}
						</button>;
      })}
			</div>

			{error && <p className="error-box" role="alert">{error}</p>}

			{error ? null : data?.upcoming?<p className="panel p-5">A disputa ainda não começou. Confira as regras e a data de início acima.</p>:loading ? <div className="rk-loading">
					<div className="rk-podium-skeleton">
						<div className="skeleton h-24 rounded-xl" />
						<div className="skeleton h-32 rounded-xl" />
						<div className="skeleton h-16 rounded-xl" />
					</div>
					<div className="panel p-4">
						{[0, 1, 2, 3].map(i => <div className="skeleton mb-3 h-12 w-full rounded-lg" key={i} />)}
					</div>
				</div> : data?.needsRegion ? <EmptyState title="Informe sua região" description="Para o ranking regional, adicione seu estado no perfil. Assim comparamos você com motoristas da sua região." /> : data?.needsCompany ? <EmptyState title="Nenhuma operadora vinculada" description="Você precisa de um cadastro de motorista vinculado a uma rede para consultar esta classificação." /> : !hasData ? <div className="rk-empty">
					<div className="rk-empty-icon"><Search size={28} /></div>
					<h3>Sem recargas neste período</h3>
					<p>{prizeId?'A classificação aparecerá quando houver recargas confirmadas nesta disputa.':'Escolha outro período para consultar a classificação.'}</p>
          {!prizeId&&<div className="rk-empty-actions">
            {preset!=='30d' && <button className="btn" onClick={()=>setPreset('30d')}>Ver últimos 30 dias</button>}
            {preset!=='year' && <button className="btn" onClick={()=>setPreset('year')}>Ver este ano</button>}
          </div>}
        </div> : <>


					{(!me||!leader?.score)&&<div className="rk-motivational">
						<Info size={16} className="rk-motiv-icon" />
						<p>{rankingSummary(me, total)}</p>
					</div>}

					{view === 'general' && <div className="rk-general">

							<section className="rk-section">
								<div className="rk-section-head">
									<span className="eyebrow"><List size={12} /> Classificação geral</span>
									<span className="rk-section-count">{total} {total===1?'participante':'participantes'}</span>
								</div>
								<div className="rk-leaderboard panel">
									<div className="rk-leaderboard-head">
										<span className="rk-col-pos">#</span>
										<span className="rk-col-name">Participante</span>
										<span className="rk-col-score">Pontuação</span>
										<span className="rk-col-trend">Variação</span>
									</div>
									<div className="rk-leaderboard-body">
										{top3.map(e => <LeaderboardRow key={e.key} entry={e} metric={metric} />)}
										{visibleRest.map(e => <LeaderboardRow key={e.key} entry={e} metric={metric} />)}
									</div>
								</div>
								{entries.length > visible && <button className="btn rk-show-more" onClick={() => setVisible(v => v + 10)}>
										Ver mais colocados
									</button>}
							</section>
						</div>}

					{view === 'evolution' && <section className="rk-section">
							<div className="rk-section-head">
								<span className="eyebrow"><TrendingUp size={12} /> Evolução no período</span>
							</div>
							<EvolutionChart data={data!} metric={metric} />
							<div className="rk-movers panel">
								<div className="rk-movers-head">
									<Sparkles size={15} /> Maiores altas no período
								</div>
								<div className="rk-movers-list">
									{[...entries].filter(e => e.prevPosition !== null && e.prevPosition - e.position > 0).sort((a, b) => b.prevPosition! - b.position - (a.prevPosition! - a.position)).slice(0, 5).map(e => <div key={e.key} className={`rk-mover ${e.isMe ? 'rk-row-me' : ''}`}>
												<Avatar entry={e} size={32} />
												<div className="rk-mover-main">
													<span className="rk-mover-name">{e.isMe ? 'Você' : e.name}</span>
													<span className="rk-mover-pos">{e.position}º · {formatScore(metric, e.score)}</span>
												</div>
												<span className="rk-trend rk-trend-up"><ChevronUp size={12} /> {e.prevPosition! - e.position}</span>
											</div>)}
									{entries.filter(e => e.prevPosition !== null && e.prevPosition - e.position > 0).length === 0 && <p className="rk-movers-empty">Nenhuma variação de posição registrada neste período.</p>}
								</div>
							</div>
						</section>}

					{view === 'podium' && <section className="rk-section">
							<div className="rk-section-head rk-section-head-center">
								<span className="eyebrow"><Crown size={12} /> Pódio</span>
							</div>
							<Podium entries={top3} metric={metric} immersive />
							</section>}

					{showEstimate && <p className="rk-footnote">
							<Info size={13} className="shrink-0" />
							{metric === 'co2' ? 'Estimativa de CO₂ evitado: 0,9 kg por kWh carregado, considerando a matriz elétrica brasileira versus veículos a combustão. Valor aproximado, não uma medição oficial.' : 'Estimativa de economia: R$ 3,00 por kWh, diferença média entre recarga elétrica e abastecimento a combustão. Valor aproximado, não uma medição oficial.'}
						</p>}
				</>}
		</div>;
}