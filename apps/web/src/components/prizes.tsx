import {useState,useEffect} from 'react';
import {Link} from 'react-router';
import {ArrowRight, Trophy, Timer, Medal, CalendarDays, Flag, ChevronDown} from 'lucide-react';
import {money,evAction,errorText} from '@/lib/ev';
import {drives,type RankingMetric} from '@/lib/rankings';

export type Prize={drive:"ev"|"hybrid";id:string;version:number;title:string;metric:RankingMetric;ties:RankingMetric[];cents:number[];start:string;end:string;note:string;published:boolean};
export const metricNames:Record<RankingMetric,string>={kwh:'Energia carregada (kWh)',charges:'Recargas confirmadas',units:'Estações diferentes',co2:'CO₂ evitado estimado',economy:'Economia estimada'};
export const total=(p:Prize)=>money(p.cents.reduce((a,b)=>a+b,0)/100);
export const when=(v:string)=>!v?'A definir':new Date(v).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
export function phase(p:Prize,now=Date.now()){
 if(!p.published)return 'Rascunho';
 return Date.parse(p.start)>now?'Em breve':Date.parse(p.end)<now?'Encerrada':'Em disputa';
}
export function usePrizes(manage=false){
 const [list,setList]=useState<Prize[]>([]);
 const [now,setNow]=useState(Date.now);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [refresh,reload]=useState(0);
 useEffect(()=>{
  let active=true;
  setLoading(true);setError('');
  let offset=0;
  evAction('prizes_list',{manage}).then(r=>{
   if(!active)return;
   offset=Date.parse(String(r.now))-Date.now();
   setNow(Date.now()+offset);setList(r.prizes as Prize[]);
  }).catch(e=>{if(active)setError(errorText(e))}).finally(()=>{if(active)setLoading(false)});
  const timer=setInterval(()=>{setNow(Date.now()+offset)},15000);
  return ()=>{active=false;clearInterval(timer)};
 },[refresh,manage]);
 return {list,loading,error,now,retry:()=>reload(x=>x+1)};
}
export function PrizeRules({p}:{p:Prize}){
 return <div className="prize-rules">
  <p><CalendarDays size={17}/><span>{when(p.start)} até {when(p.end)} · horário local</span></p>
  <p><Flag size={17}/><b>{metricNames[p.metric]}</b></p>
  <p>Valem as recargas confirmadas em todas as redes na categoria {drives[p.drive]}. Conta o carro cadastrado na importação. O maior resultado vence.</p>
  {p.metric==='economy'&&<p>Estimativa de R$ 3 por kWh. Esse valor não é o prêmio.</p>}
  {p.metric==='co2'&&<p>Estimativa de 0,9 kg de CO₂ por kWh.</p>}
  <h3>Critérios de desempate</h3>
  {p.ties.map((k,i)=><p key={k}>{i+1}º · Maior resultado em {metricNames[k].toLowerCase()}</p>)}
  <p>{p.ties.length?'Se o empate continuar':'Em caso de empate'}, a posição é compartilhada e o prêmio fica pendente de análise.</p>
  {p.note&&<div className="prize-note">{p.note}</div>}
 </div>;
}
export function Places({p}:{p:Prize}){
 return <ol className="prize-places">{p.cents.map((v,i)=><li key={i}><Medal size={18}/><span>{i+1}º lugar</span><b>{money(v/100)}</b></li>)}</ol>
}
export function PrizeBoard({p,now,ranking=false}:{p:Prize;now:number;ranking?:boolean}){
 return <article className="prize-card panel">
  <header><div><span className="race-state"><Timer size={15}/>{phase(p,now)}</span><h2>{p.title}</h2>
   <small>{drives[p.drive]} · Premiação total</small><strong>{total(p)}</strong></div>
   <div className="prize-cup" aria-hidden="true"><Trophy strokeWidth={1.5}/></div></header>
  <div className="race-info"><span>{metricNames[p.metric]}</span><span>{when(p.start)} até {when(p.end)}</span></div>
  <Places p={p}/>
  <details className="prize-details"><summary>Regras e desempates <ChevronDown size={17}/></summary><PrizeRules p={p}/></details>
  {!ranking&&<Link className="btn btn-primary" to={'/motorista?aba=rankings&premio='+p.id}>Ver ranking e regras <ArrowRight size={16}/></Link>}
 </article>
}
export function RankingPrizes({source,current,expanded}:{source:ReturnType<typeof usePrizes>;current?:Prize;expanded:boolean}){
 const {list,loading,error,now,retry}=source;
 const active=list.filter(p=>phase(p,now)!=='Encerrada');
 const recent=list.filter(p=>phase(p,now)==='Encerrada').reverse();
 const featured=current||active[0];
 const [open,setOpen]=useState(expanded);
 if(loading&&!current)return <p role="status">Consultando prêmios…</p>;
 if(error&&!current)return <button className="btn" onClick={retry}>Não foi possível consultar os prêmios. Tentar de novo</button>;
 return <div className={'race-strip '+(featured?'race-live':'')}>
  <button className="race-toggle" aria-expanded={open} aria-controls="race-content" onClick={()=>setOpen(!open)}>
   <span className="race-symbol"><Trophy size={24}/></span>
   <span><small>{featured?phase(featured,now)+' · '+featured.cents.length+(featured.cents.length===1?' lugar premiado':' lugares premiados'):'Prêmios do ranking'}</small>
    <b>{featured ? featured.title+' · '+drives[featured.drive] : 'Nenhuma disputa aberta'}</b></span>
   {featured&&<strong>{total(featured)}<small>{current?(open?'Ocultar prêmios':'Ver prêmios e regras'):'em prêmios'}</small></strong>}
   <ChevronDown size={18}/>
  </button>
  {featured&&<div className="race-deadline"><Timer size={16}/>{phase(featured,now)==='Em breve'?'Início '+when(featured.start):phase(featured,now)==='Encerrada'?'Encerrada em '+when(featured.end):'Termina em '+when(featured.end)} · {metricNames[featured.metric]}</div>}
  {open&&<div id="race-content">
   {current?<><Places p={current}/><PrizeRules p={current}/></>:!active.length&&<p>As próximas disputas aparecerão aqui com datas, valores e regras. O ranking livre continua disponível.</p>}
   {active.filter(p=>p.id!==current?.id).map(p=><Link className="race-choice" key={p.id} to={'/motorista?aba=rankings&premio='+p.id}>
    <span><b>{p.title}</b><small>{drives[p.drive]} · {metricNames[p.metric]} · {phase(p,now)==='Em breve'?'Começa '+when(p.start):'Até '+when(p.end)}</small></span><strong>{total(p)}</strong><ArrowRight size={16}/></Link>)}
   {!!recent.length&&<details className="prize-details"><summary>Disputas encerradas ({recent.length})<ChevronDown size={16}/></summary>{recent.map(p=><Link key={p.id} className="race-choice" to={'/motorista?aba=rankings&premio='+p.id}>{p.title}<strong>{total(p)}</strong><ArrowRight size={16}/></Link>)}</details>}
  </div>}
  {featured&&!current&&!open&&<Link className="featured-link" to={'/motorista?aba=rankings&premio='+featured.id}>Ver disputa e regras <ArrowRight size={16}/></Link>}
 </div>
}
