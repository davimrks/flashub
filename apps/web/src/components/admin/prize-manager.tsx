import {useState} from 'react';
import {ArrowLeft,Plus,Trash2,Trophy,Eye,Pencil} from 'lucide-react';
import {type Prize,metricNames,phase,total,when,usePrizes,PrizeBoard} from '@/components/prizes';
import {evAction,errorText} from '@/lib/ev';
import type {RankingMetric} from '@/lib/rankings';

const empty:Prize={drive:"ev",title:'',start:'',end:'',cents:[0,0,0],metric:'kwh',ties:['charges','units'],published:false,version:0,id:'',note:''};
const local=(iso:string)=>{
 if(!iso)return '';
 const d=new Date(iso);
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};
function PrizeEditor({initial,now,close}:{initial:Prize;now:number;close:(saved?:string)=>void}){
 const [draft,set]=useState(initial);
 const [amounts,setAmounts]=useState(initial.cents.map(v=>v?(v/100).toFixed(2).replace('.',','):''));
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const cents=amounts.map(s=>/^\d+([.,]\d{1,2})?$/.test(s)?Math.round(Number(s.replace(',','.'))*100):0);
 const p={...draft,cents};
 const locked=initial.published&&now>=Date.parse(initial.start);
 const update=(patch:Partial<Prize>)=>set(x=>({...x,...patch}));
 const choices=(['kwh','charges','units'] as RankingMetric[]).filter(k=>k!==(['co2','economy'].includes(p.metric)?'kwh':p.metric));
 async function save(published:boolean){
  if(!p.title.trim()||!p.start||!p.end||Date.parse(p.start)>=Date.parse(p.end))return setError('Informe o nome e um período com fim posterior ao início.');
  if(cents.some(v=>!v||!Number.isSafeInteger(v)))return setError('Use um valor positivo por colocação, com até duas casas decimais.');
  if(published&&!window.confirm('Publicar '+p.title+' com '+total(p)+' em prêmios? As regras ficam bloqueadas quando a disputa começa.'))return;
  if(!published&&initial.published&&!window.confirm('Retirar a disputa da lista pública e salvar como rascunho?'))return;
  setBusy(true);setError('');
  try{await evAction('prize_save',{...p,published});close(published?'Premiação publicada.':'Rascunho salvo.');}
  catch(e){setError(errorText(e));setBusy(false);}
 }
 return <>
  <button className="btn mb-4" disabled={busy} onClick={()=>close()}><ArrowLeft size={16}/>Voltar às premiações</button>
  {locked?<><p className="mb-4">A disputa já começou. As regras estão bloqueadas para preservar a classificação.</p><PrizeBoard p={p} now={now}/></>:
  <div className="prize-editor">
   <div className="panel prize-fields">
    <h2>1. Defina a disputa</h2>
    <label className="field">Nome da premiação<input value={p.title} maxLength={90} placeholder="Ex. Desafio de janeiro" onChange={e=>update({title:e.target.value})}/></label>
    <div className="period-fields">{(['start','end'] as const).map(k=><label key={k} className="field">{k==='start'?'Início':'Fim'}<input type="datetime-local" value={local(p[k])} onChange={e=>update({[k]:e.target.value?new Date(e.target.value).toISOString():''})}/></label>)}</div>
    <p>Horário local · {Intl.DateTimeFormat().resolvedOptions().timeZone}. Após o início, as regras publicadas ficam bloqueadas.</p>
    <label className="field">Categoria de veículos
      <select value={p.drive} onChange={e=>update({drive:e.target.value as Prize['drive']})}>
        <option value="ev">100% elétrico</option><option value="hybrid">Híbrido</option>
      </select>
    </label>
    <label className="field">Classificar pelo maior resultado em<select value={p.metric} onChange={e=>update({metric:e.target.value as RankingMetric,ties:[]})}>{Object.entries(metricNames).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <h2>2. Escolha os desempates</h2>
    <p>Use até dois critérios, em ordem. Se o empate persistir, a posição fica compartilhada para análise.</p>
    {[0,1].map(i=><label className="field" key={i}>{i+1}º critério<select value={p.ties[i]||''} disabled={i>p.ties.length} onChange={e=>update({ties:e.target.value?[...p.ties.slice(0,i),e.target.value as RankingMetric]:p.ties.slice(0,i)})}><option value="">Sem outro critério</option>{choices.filter(k=>!p.ties.slice(0,i).includes(k)).map(k=><option key={k} value={k}>{metricNames[k]}</option>)}</select></label>)}
    <h2>3. Distribua os prêmios</h2>
    {amounts.map((value,i)=><div className="place-edit" key={i}><label>{i+1}º lugar<input className="input" inputMode="decimal" placeholder="R$ 0,00" aria-label={'Valor em reais do '+(i+1)+'º lugar'} value={value} onChange={e=>setAmounts(amounts.map((v,j)=>j===i?e.target.value:v))}/></label><button className="btn" disabled={amounts.length===1} title="Remover colocação" aria-label={'Remover '+(i+1)+'º lugar'} onClick={()=>setAmounts(amounts.filter((_,j)=>j!==i))}><Trash2 size={16}/></button></div>)}
    <button className="btn" onClick={()=>setAmounts([...amounts,''])}><Plus size={16}/>Adicionar colocação</button>
    <label className="field">Instruções para o motorista (opcional)<textarea value={p.note} maxLength={1800} placeholder="Como será feita a conferência e a entrega dos prêmios?" onChange={e=>update({note:e.target.value})}/></label>
    <strong>Total em prêmios · {total(p)}</strong>
    {error&&<p role="alert" className="error-box">{error}</p>}
    <div className="prize-actions"><button disabled={busy} className="btn" onClick={()=>save(false)}>{initial.published?'Voltar a rascunho':'Salvar rascunho'}</button><button disabled={busy} className="btn btn-primary" onClick={()=>save(true)}>Publicar regras</button></div>
   </div>
   <aside><h2><Eye size={17}/> Prévia do motorista</h2><PrizeBoard ranking p={{...p,title:p.title||'Nome da premiação'}} now={now}/></aside>
  </div>}
 </>;
}
export function PrizeManager(){
 const [editing,setEditing]=useState<Prize|null>(null);
 const [notice,setNotice]=useState('');
 const {list,error,loading,retry,now}=usePrizes(true);
 if(editing)return <PrizeEditor initial={editing} now={now} close={msg=>{setEditing(null);setNotice(msg||'');if(msg)retry();window.scrollTo(0,0)}}/>;
 return <div className="prize-manager">
  <button className="btn btn-primary mb-5" onClick={()=>setEditing(empty)}><Plus size={17}/>Nova premiação</button>
  {notice&&<p role="status" className="success-box mb-4">{notice}</p>}
  {loading?<p>Carregando…</p>:error?<div role="alert">{error}<button className="btn" onClick={retry}>Tentar de novo</button></div>:list.length?list.map(p=><article className="panel prize-record" key={p.id}>
   <div><span className="race-state">{phase(p,now)}</span><h2>{p.title} · {p.drive==='ev'?'100% elétrico':'Híbrido'}</h2><p>{when(p.start)} até {when(p.end)}</p></div><b>{total(p)}</b>
   <button className="btn" onClick={()=>setEditing(p)}>{p.published&&Date.parse(p.start)<=now?<><Eye size={16}/>Ver regras</>:<><Pencil size={16}/>Editar</>}</button>
  </article>):<div className="panel prize-vacant"><div className="prize-cup"><Trophy/></div><div><h2>Crie a primeira disputa</h2><p>Defina o período, os desempates e os valores por lugar. Salve uma prévia antes de publicar.</p></div></div>}
 </div>;
}
