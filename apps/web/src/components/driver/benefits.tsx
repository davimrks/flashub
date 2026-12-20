import {useState} from 'react';
import {Link,useRevalidator,useSearchParams} from 'react-router';
import {ArrowRight,Ticket,Check,Zap} from 'lucide-react';
import {evAction,errorText,number,date} from '@/lib/ev';
import type {WorkspaceData} from '@/lib/workspace-data';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '../ui/dialog';
import {useHub,Cover,untilLabel} from '../hub';
import {useInventory,Visual,categories} from '../garage-items';

export function BenefitsContent({workspace,onPrograms}:{workspace:WorkspaceData;onPrograms:()=>void}){
 const r=workspace.records,rv=useRevalidator(),hub=useHub(),garage=useInventory();
 const [params,setParams]=useSearchParams(),station=params.get('ponto')||'';
 const [scope,filter]=useState('all'),[selected,select]=useState(''),[busy,wait]=useState(false);
 const [failure,fail]=useState(''),[code,show]=useState(''),[key,operation]=useState('');
 const places=[...new Map(hub.merchants.map(m=>[m.station,m])).values()];
 const local=places.find(m=>m.station===station);
 const cards=r.rewards.flatMap(x=>{
  const o=hub.offers.find(o=>o.reward===x.id),m=hub.merchants.find(m=>m.id===o?.merchant);
  const p=r.programs.find(p=>p.id===x.program),w=r.wallets.find(w=>w.program===x.program);
  if(x.status!=='active'||(x.station_id&&(!m||m.station!==x.station_id))||(station&&m?.station!==station))return [];
  return [{x,o,m,p,w,missing:Math.max(0,x.points_cost-(w?.balance||0))}]
 });
 const visible=cards.filter(({p,x,w,missing})=>scope==='all'||scope===p?.scope||(scope==='now'&&w&&!missing&&x.stock>0));
 const skins=station||scope==='operator'?[]:garage.items.filter(i=>i.active&&(scope!=='now'||i.cost<=garage.balance&&!i.owned));
 const item=cards.find(c=>c.x.id===selected);
 const coupons=r.redemptions.filter(c=>c.user===workspace.user?.id||r.wallets.some(w=>w.id===c.wallet&&w.user===workspace.user?.id));
 async function redeem(){
  if(!item||busy)return;
  wait(true);fail('');
  try{const v=await evAction('redeem',{reward:item.x.id,wallet:item.w?.id,key,station:item.m?.station,points:item.x.points_cost});
    show(String(v.code));rv.revalidate()
  }catch(e){fail(errorText(e))}finally{wait(false)}
 }
 return <main className="hub-page">
 <header className="perks-hero">
 <span className="perk-kicker"><Zap size={15} fill="currentColor"/> FLASHMOB REWARDS</span>
 <h1>Benefícios</h1><p>{station?'Ofertas exclusivas deste eletroposto.':'Carregue o carro. Aproveite a parada.'}</p>
 <div><b>{number(garage.balance)} pontos Flash</b><a href="#meus-vales"><Ticket size={18}/>Meus códigos · {coupons.filter(c=>c.status==='available').length}</a></div>
 </header>
 <section className="perk-controls">
 <label>Eletroposto<select value={station} onChange={e=>{setParams({aba:'beneficios',...(e.target.value?{ponto:e.target.value}:{})});filter('all')}}>
 <option value="">Todos os pontos e benefícios gerais</option>
 {station&&!local&&<option value={station}>Eletroposto selecionado no mapa</option>}
 {places.map(m=><option value={m.station} key={m.station}>{m.place} · {m.city} · {m.street}</option>)}</select></label>
 <div>{[['all','Todos'],['now','Tenho saldo'],['general','FlashMob'],['operator','Operadoras']].map(([k,v])=><button key={k} aria-pressed={scope===k} onClick={()=>filter(k)}>{v}</button>)}</div>
 </section>
 {hub.error&&<button className="error-box" onClick={hub.reload}>{hub.error} Tentar novamente</button>}
 {hub.busy?<p role="status">Buscando parceiros…</p>:visible.length||skins.length?<div className="perk-grid">{visible.map(({x,o,m,p,w,missing})=>
 <article className="perk" key={x.id}>
 <Cover theme={o?.theme} photo={o?.photo} label={m?.place||p?.name||'Geral'}/>
 <div className="perk-copy">
 <small>{m?.name||x.financier} {m?.city&&' · '+m.city}</small>
 <h2>{x.name}</h2><p>{x.description}</p>
 <div className="perk-cost"><b>{x.points_cost?number(x.points_cost)+' pts':'Grátis'}</b><span>{x.stock?number(x.stock)+' disponíveis':'Esgotado'}</span></div>
 {w&&x.points_cost>0&&<><progress aria-label="Pontos acumulados" value={Math.min(x.points_cost,Math.max(0,w.balance))} max={x.points_cost}/><small>{missing?'Faltam '+number(missing)+' pts':'Saldo suficiente'} · {p?.name}</small></>}
 <button className="btn btn-primary" onClick={()=>{select(x.id);fail('');show('');operation(crypto.randomUUID())}}>Ver benefício <ArrowRight size={17}/></button>
 </div></article>)}
 {skins.map(i=><Link className="perk perk-skin" key={i.id} to={'/motorista?aba=perfil&item='+i.id}>
 <div className={'skin-scene skin-'+i.kind}><Visual item={i}/></div><div className="perk-copy">
 <small>Garagem · {categories[i.kind]}</small><h2>{i.name}</h2><p>{i.kind==='cover'?'Uma nova capa para o seu perfil.':i.kind==='light'?'Mude a luz da sua garagem.':'Dê um toque pessoal ao seu avatar.'}</p>
 <div className="perk-cost"><b>{i.owned?'Na coleção':i.cost?number(i.cost)+' pts':'Grátis'}</b><span>Permanente</span></div>
 <span className="btn">{i.owned?'Personalizar':'Ver na loja'} <ArrowRight size={16}/></span></div></Link>)}
</div>:!hub.error&&<p className="perk-empty">{station?'Nenhuma oferta para este ponto nesta seleção.':'Nenhuma oferta de comércio nesta seleção.'} {station&&<Link to="/motorista?aba=beneficios" onClick={()=>filter('all')}>Ver todos os pontos →</Link>}</p>}
 {garage.error&&<button onClick={garage.reload}>Recarregar loja</button>}
 <section id="meus-vales"><h2>Meus códigos</h2>
 {!coupons.length&&<p>Seus códigos aparecem aqui depois do resgate.</p>}
 {coupons.map(c=><div className="hub-line" key={c.id}><span><b>{r.rewards.find(x=>x.id===c.reward)?.name||'Benefício'}</b><small>{date(c.created)} · {number(c.points_cost)} pts · {c.status==='available'?'Disponível':c.status==='used'?'Utilizado':'Estornado'}</small>{c.offer_place&&<details><summary>Onde usar</summary><p>{c.offer_place}</p><p>{c.offer_terms}</p></details>}</span><b>{c.code}</b></div>)}
 {r.participations.filter(p=>p.coupon).map(p=><div className="hub-line" key={p.id}>Campanha · {p.status==='converted'?'Convertido':'Aguardando recarga'}<b>{r.coupons.find(c=>c.id===p.coupon)?.code||'Cupom registrado'}</b></div>)}</section>
 <Dialog open={!!item} onOpenChange={v=>{if(!v&&!busy)select('')}}>{item&&<DialogContent className="perk-modal">
 <DialogTitle>{item.x.name}</DialogTitle><DialogDescription>{item.x.description||'Confira os detalhes antes de usar seus pontos.'}</DialogDescription>
 {item.m&&item.o&&<><b>{item.m.name} · {item.m.address}</b><p>Exclusivo do eletroposto {item.m.place} · {item.m.street}</p>
 <b>Resgate até {untilLabel(item.o.until)} · Brasília</b><p style={{whiteSpace:'pre-line'}}>{item.o.terms}</p></>}
 {code?<div className="success-box" role="status"><Check/>Apresente este código no balcão <strong>{code}</strong></div>:<>
 <p>{item.p?.name} · {number(item.x.points_cost)} pontos · {item.x.stock} disponíveis</p>
 {item.w?<><p>Saldo atual de {number(item.w.balance)} pts. {item.missing?'Faltam '+number(item.missing)+' pts.':'Após o resgate você terá '+number(item.w.balance-item.x.points_cost)+' pts.'}</p>
 <button className="btn btn-primary" disabled={busy||!!item.missing||!item.x.stock} onClick={redeem}>{busy?'Resgatando…':'Confirmar resgate'}</button></>:<button className="btn btn-primary" onClick={onPrograms}>Participar do programa</button>}
 {failure&&<p role="alert">{failure}</p>}</>}
 </DialogContent>}</Dialog>
 </main>
}
