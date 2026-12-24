import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, ScanLine, Store, Ticket } from 'lucide-react';
import { evAction, errorText, money, date } from '@/lib/ev';
import { pocketbaseClient } from '@/lib/pocketbase-client';
import './merchant-desk.css';

type Shop = {id:string;name:string;station:string;address:string;active:boolean};
type Receipt = {id:string;code:string;station:string;place:string;terms:string;until:string;status:string;
  cost:number;financier:string;settlement:string;issued:string};
type Offer = {id:string;name:string;stock:number;until:string;status:string;issued:number;used:number;reversed:number;settle:boolean};
type Access = {id:string;name:string;email:string;active:boolean};
type Desk = {shops:Shop[];stationName?:string;offers?:Offer[];rows?:Receipt[];settlement?:Receipt[];staff?:Access[]};
const statuses:Record<string,string> = {available:'Disponível',used:'Utilizado',reversed:'Estornado',expired:'Vencido'};
const settlementLabels:Record<string,string> = {pending:'Pendência de repasse',reconciled:'Conciliado'};

function exportReport(rows:Receipt[]) {
  const cell=(value:unknown)=>{
    const text=String(value ?? '');
    const safe=/^[\s]*[=+@-]/.test(text)?"'"+text:text;
    return '"'+safe.replaceAll('"','""')+'"';
  };
  const csv=[
    ['Vale','Data de emissão','Custo em BRL','Financiador','Situação'],
    ...rows.map(r=>[r.code,date(r.issued),r.cost.toFixed(2).replace('.',','),r.financier,settlementLabels[r.settlement]]),
  ].map(row=>row.map(cell).join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download='conciliacao-flashub.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function MerchantDesk({manage=false}: {manage?:boolean}) {
  const [desk,setDesk]=useState<Desk>({shops:[]});
  const [shop,setShop]=useState('');
  const [receipt,setReceipt]=useState<Receipt>();
  const [code,setCode]=useState('');
  const [checked,setChecked]=useState(false);
  const [revision,reload]=useState(0);
  const [busy,setBusy]=useState(true);
  const [error,fail]=useState('');
  const [notice,say]=useState('');
  const [done,setDone]=useState(false);

  useEffect(()=>{
    let current=true;
    setBusy(true);
    evAction('merchant_desk',{merchant:shop}).then(result=>{
      if(!current)return;
      const data=result as unknown as Desk;
      setDesk(data);
      if(!shop&&data.shops.length===1)setShop(data.shops[0].id);
    }).catch(err=>{if(current)fail(errorText(err));}).finally(()=>{if(current)setBusy(false);});
    return ()=>{current=false;};
  },[shop,revision]);

  const selected=desk.shops.find(s=>s.id===shop);
  const rows=desk.rows??[];
  const settlement=desk.settlement??[];
  const update=()=>reload(n=>n+1);
  async function run(operation:()=>Promise<void>) {
    fail('');say('');setDone(false);setBusy(true);
    try{await operation();}catch(err){fail(errorText(err));}finally{setBusy(false);}
  }
  function lookup(event:FormEvent) {
    event.preventDefault();setReceipt(undefined);setChecked(false);
    void run(async()=>{
      const result=await evAction('merchant_lookup',{merchant:shop,code});
      setReceipt(result.receipt as Receipt);
    });
  }
  function consume(){
    if(!receipt || !checked)return;
    void run(async()=>{
      const result=await evAction('merchant_consume',{merchant:shop,code:receipt.code,station:receipt.station});
      setReceipt(result.receipt as Receipt);
      setChecked(false);
      setDone(!!result.consumed);
      if(!result.consumed)say('A situação mudou. Confira o estado deste vale.');
      update();
    });
  }
  function sendInvite(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const fields=Object.fromEntries(new FormData(form));
    void run(async()=>{
      const result=await evAction('merchant_access',{merchant:shop,...fields});
      form.reset();update();
      try{await pocketbaseClient.collection('users').requestPasswordReset(String(result.email));say('Vínculo criado. Link de acesso solicitado por e-mail.');}
      catch{say('Vínculo criado. O envio falhou. Tente reenviar na lista de acessos.');}
    });
  }

  return <div className="merchant-desk">
    <section className="merchant-select">
      <Store size={22} aria-hidden="true"/>
      <label>Loja vinculada
        <select value={shop} disabled={busy}
          onChange={e=>{setDesk({shops:desk.shops});setShop(e.target.value);setReceipt(undefined);setCode('');setChecked(false);setDone(false);say('');fail('');}}>
          <option value="">Selecione uma loja</option>
          {desk.shops.map(s=><option key={s.id} value={s.id}>{s.name} · {s.address}</option>)}
        </select>
      </label>
      {selected&&<p>{desk.stationName} · {selected.active?'Ativa':'Pausada'}</p>}
    </section>
    {error&&<p className="error-box" role="alert">{error}</p>}
    {notice&&<p className="success-box" role="status">{notice}</p>}
    {!desk.shops.length && !busy && <p>Nenhuma loja vinculada. A administração do Flashub pode conceder o acesso.</p>}
    {selected && <>
      <section className="merchant-panel" aria-labelledby="merchant-scan-title">
        <h2 id="merchant-scan-title"><ScanLine size={20} aria-hidden="true"/> Consultar vale</h2>
        <form onSubmit={lookup} className="merchant-scan">
          <label>Código do vale<input name="code" placeholder="EV-XXXXXXXX" value={code} onChange={e=>{setCode(e.target.value);setReceipt(undefined);setChecked(false);setDone(false);}} autoComplete="off" autoCapitalize="characters" required maxLength={11}/></label>
          <button className="btn btn-primary" disabled={busy}>Consultar código</button>
        </form>
        <small>Digite o código ou use um leitor configurado como teclado.</small>
        {receipt&&<div className="merchant-result" aria-live="polite">
          {done&&<h3 className="duo merchant-done">Código válido, <em>pode entregar.</em></h3>}
          <b>{statuses[receipt.status]??receipt.status}</b>
          <p>{receipt.place}</p>
          {receipt.terms&&<p>{receipt.terms}</p>}
          {receipt.until&&<small>Validade até {receipt.until.split('-').reverse().join('/')}</small>}
          {receipt.status==='available'&&selected.active&&<div>
            <label className="merchant-confirm"><input type="checkbox" checked={checked} onChange={e=>setChecked(e.target.checked)}/> Confirmei o eletroposto indicado</label>
            <button type="button" className="btn btn-primary" disabled={!checked||busy} onClick={consume}><CheckCircle2 size={17}/> Validar e baixar vale</button>
          </div>}
        </div>}
      </section>

      {manage&&<section className="merchant-panel">
        <h2>Acessos de caixa</h2>
        <form className="merchant-scan" onSubmit={sendInvite}>
          <label>Nome do caixa<input name="name" required maxLength={100}/></label>
          <label>E-mail do caixa<input name="email" required type="email" maxLength={254}/></label>
          <button className="btn btn-primary" disabled={busy}>Gerar convite</button>
        </form>
        <ul className="merchant-list">{desk.staff?.map(person=><li key={person.id}>
          <span><b>{person.name}</b><small>{person.email} · {person.active?'Ativo':'Revogado'}</small></span>
          {person.active&&<button className="btn" type="button" disabled={busy} onClick={()=>run(async()=>{
            await pocketbaseClient.collection('users').requestPasswordReset(person.email);
            say('Link de acesso solicitado.');
          })}>Reenviar acesso</button>}
          <button className="btn" type="button" disabled={busy} onClick={()=>run(async()=>{
            await evAction('merchant_access',{merchant:shop,id:person.id,active:!person.active});update();
            say(person.active?'Acesso revogado.':'Acesso restabelecido.');
          })}>{person.active?'Revogar':'Restabelecer'}</button>
        </li>)}</ul>
      </section>}

      <section className="merchant-panel">
        <h2>Ofertas e estoque</h2>
        <ul className="merchant-list">{desk.offers?.map(o=><li key={o.id}>
          <span><b>{o.name}</b><small>{o.status==='active'?'Ativa':'Pausada'} · até {o.until.split('-').reverse().join('/')}</small></span>
          <small>{o.stock} em estoque · {o.issued} emitidos · {o.used} utilizados · {o.reversed} estornados</small>
        </li>)}</ul>
        {!desk.offers?.length && <p>Nenhuma oferta cadastrada para a loja.</p>}
      </section>

      <section className="merchant-panel">
        <h2><Ticket size={19} aria-hidden="true"/> Vales recentes</h2>
        <ul className="merchant-list">{rows.map(r=><li key={r.id}>
          <span><b>{r.code}</b><small>{r.place}</small></span><b>{statuses[r.status]??r.status}</b>
        </li>)}</ul>
        {!rows.length && <p>Nenhum vale emitido.</p>}
      </section>

      <section className="merchant-panel">
        <h2>Conciliação de repasses</h2>
        {settlement.length>0&&<button type="button" className="btn" onClick={()=>exportReport(settlement)}>Exportar relatório CSV</button>}
        <ul className="merchant-list">{settlement.map(r=><li key={r.id}>
          <span><b>{r.code} · {money(r.cost)}</b><small>{r.financier} · {settlementLabels[r.settlement]}</small></span>
          {manage&&r.settlement==='pending'&&<button className="btn" disabled={busy} onClick={()=>run(async()=>{
            await evAction('merchant_settle',{merchant:shop,id:r.id});update();say('Repasse marcado como conciliado.');
          })}>Conciliar repasse</button>}
        </li>)}</ul>
        {!settlement.length && <p>Nenhum vale utilizado com repasse contratado.</p>}
      </section>
    </>}
  </div>;
}
