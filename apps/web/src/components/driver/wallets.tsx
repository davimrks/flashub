import { Link } from 'react-router';
import { useRef, useState } from 'react';
import { Coins, Zap, Building2, ArrowDown, ReceiptText } from 'lucide-react';

import { number,date } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
export function DriverWallets({workspace}:{workspace:WorkspaceData}) {
 const r=workspace.records;const [selected,setSelected]=useState('all');const general=r.wallets.filter(w=>w.scope==='general');const own=r.wallets.filter(w=>w.scope==='operator');
 function tier(program:string,balance:number){const p=r.programs.find(p=>p.id===program);if(!p?.tiers)return 'Níveis não configurados';return String(p.tiers).split('\n').map(t=>{const [name,pts]=t.split(':');return {name,pts:Number(pts)||0};}).sort((a,b)=>b.pts-a.pts).find(t=>balance>=t.pts)?.name||'Essencial';}
 const statement=useRef<HTMLElement>(null);
 const balance=general.reduce((sum,w)=>sum+Number(w.balance),0);
 const transactions=r.points.filter(p=>selected==='all'||p.wallet===selected);
 function openStatement(id:string){
  setSelected(id);
  statement.current?.focus({preventScroll:true});
  statement.current?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 }
 function walletName(id:string){
  const wallet=r.wallets.find(w=>w.id===id);
  return wallet?.scope==='general'?'FlashMob Rewards':r.programs.find(p=>p.id===wallet?.program)?.name||'Carteira do operador';
 }
 return <div className="wallet-page">
  <h1 className="page-title">Minhas carteiras</h1>
  <p className="page-subtitle mb-6">Confira seu saldo e onde cada ponto pode ser usado.</p>
  <div className="wallet-layout">
   <div>
    <section className="rewards-balance">
     <h2><Zap size={18} fill="currentColor"/> FlashMob Rewards</h2>
     <p>Saldo geral</p>
     <strong>{number(balance)} <small>{balance===1?'ponto':'pontos'}</small></strong>
     <p>{general.length?'Suas recargas em todas as redes somam pontos neste saldo.':'Participe do FlashMob Rewards para somar pontos das próximas recargas em todas as redes.'}</p>
     {general[0] && <p>{tier(general[0].program,general[0].balance)}</p>}
     {!general.length&&<Link className="btn" to="/motorista?aba=programas">Ver programa</Link>}<button className="btn" onClick={()=>openStatement(general.length===1?general[0].id:'all')}>Ver extrato{general.length!==1?' completo':''}<ArrowDown size={16}/></button><Link className="garage-preview-link" to="/motorista?aba=perfil">Personalizar minha garagem →</Link>
    </section>
    <h2 className="section-title mt-6 mb-3">Carteiras por operadora</h2>
    {own.length ? own.map(w=><section className="operator-wallet panel" key={w.id}>
     <h3><Building2 size={18}/>{walletName(w.id)}</h3>
     <strong>{number(w.balance)} pts</strong>
     <div><span>{tier(w.program,w.balance)}</span><button className="btn" onClick={()=>openStatement(w.id)}>Ver extrato</button></div>
    </section>):<div className="driver-hint"><Building2 size={20}/><p>Cada operadora tem um saldo separado. Sua carteira aparece aqui quando você ganhar pontos nessa rede.</p></div>}
   </div>
   <section ref={statement} tabIndex={-1} className="panel statement" aria-label="Extrato de pontos">
    <div className="panel-head">
     <h2 className="section-title">Extrato de pontos</h2>
     {r.wallets.length>0&&<select aria-label="Selecionar carteira" className="input" value={selected} onChange={e=>setSelected(e.target.value)}>
      <option value="all">Todas as carteiras</option>
      {r.wallets.map(w=><option value={w.id} key={w.id}>{walletName(w.id)}</option>)}
     </select>}
    </div>
    <div aria-live="polite">
     {transactions.length ? transactions.map(p=><div className="statement-row" key={p.id}>
      <Coins size={18}/><div><b>{p.reason}</b><p>{date(p.created)} · {walletName(p.wallet)}</p>{p.expires&&<p>Expira em {date(p.expires)}</p>}</div>
      <strong className={p.amount>0?'credit':'debit'}>{p.amount>0?'+':''}{number(p.amount)} pts</strong>
     </div>):<div className="statement-empty"><ReceiptText size={26}/><h3>Nenhuma movimentação</h3>
      <p>{selected==='all'?'Quando você ganhar ou usar pontos, verá aqui a data, a carteira e o valor.':'Esta carteira ainda não tem movimentações.'}</p>
      {selected!=='all'&&<button className="btn" onClick={()=>setSelected('all')}>Ver todas as carteiras</button>}
     </div>}
    </div>
   </section>
  </div>
 </div>;
}
