import { AllLoyaltyCards } from '../loyalty/all-cards';
import { MerchantDesk } from '../merchant-desk';
import {useState,type FormEvent} from 'react';
import {useRevalidator} from 'react-router';
import {evAction,errorText,type EvRecord} from '@/lib/ev';
import {useHub,Cover,themes,untilLabel} from '../hub';

async function compress(file:File){
 if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>8000000)throw Error('Escolha JPG, PNG ou WebP até 8 MB.');
 const img=await createImageBitmap(file);
 const c=document.createElement('canvas'),k=Math.min(1,880/Math.max(img.width,img.height));
 c.width=Math.max(1,img.width*k);c.height=Math.max(1,img.height*k);c.getContext('2d')!.drawImage(img,0,0,c.width,c.height);img.close();
 for(const q of [.82,.64,.45,.25]){const jpg=c.toDataURL('image/jpeg',q);if(jpg.length<=180000)return jpg}
 throw Error('Use uma foto menor.');
}
export function HubManager({r}:{r:Record<string,EvRecord[]>}){
 const hub=useHub(true),rv=useRevalidator();
 const [station,select]=useState(''),[query,search]=useState(''),[photo,pic]=useState(''),[theme,style]=useState('lime');
 const [msg,say]=useState(''),[error,fail]=useState(''),[busy,wait]=useState(false);
 const points=r.map_stations.filter(s=>s.published&&!s.deleted);
 const matches=points.filter(s=>[s.name,s.city,s.address].join(' ').toLowerCase().includes(query.toLowerCase()));
 const merchants=hub.merchants.filter(m=>m.station===station);
 const offers=hub.offers.filter(o=>merchants.some(m=>m.id===o.merchant));
 async function save(action:string,data:Record<string,unknown>,success:string,form?:HTMLFormElement){
  wait(true);fail('');say('');
  try{const result=await evAction(action,{...data,station});form?.reset();if(action==='offer_save'){pic('');style('lime')}say(result.archived?'Oferta arquivada para preservar os vales emitidos.':success);hub.reload();rv.revalidate()}
  catch(e){fail(errorText(e))}finally{wait(false)}
 }
 function submit(e:FormEvent<HTMLFormElement>,partner=false){
  e.preventDefault();const form=e.currentTarget;
  void save(partner?'merchant_save':'offer_save',{...Object.fromEntries(new FormData(form)),active:true,photo:partner?'':photo,theme},partner?'Comércio vinculado ao ponto.':'Benefício publicado.',form)
 }
 return <div className="hub-admin">
 <fieldset disabled={busy||hub.busy}>
 {r.drivers?.filter(d=>d.user&&d.external_id==='flashub-demo-'+d.user).map(d=><div key={d.id} className="hub-line"><span>Teste · {d.name} · {r.companies.find(c=>c.id===d.company)?.name}</span><button className="btn" onClick={()=>{if(window.confirm('Remover o vínculo de teste e sua carteira vazia?'))void save('demo_unlink',{id:d.id},'Vínculo removido.')}}>Desvincular</button></div>)}
 <section><h2>1. Escolha o eletroposto</h2>
 <p>O comércio e a oferta valem só neste ponto. Para participar em outro, cadastre um novo vínculo.</p>
 <input aria-label="Buscar eletroposto" placeholder="Buscar nome, cidade ou rua" value={query} onChange={e=>{search(e.target.value);select('')}}/>
 <select aria-label="Eletroposto" value={station} onChange={e=>{select(e.target.value);say('');fail('');pic('');style('lime')}}><option value="">Selecione entre {matches.length} pontos</option>{matches.map(s=><option key={s.id} value={s.id}>{s.name} · {s.city} · {s.address} · {s.id.slice(-5)}</option>)}</select></section>
 {station&&<div className="hub-columns" key={station}>
 <section><h2>2. Comércios parceiros</h2>
 <form onSubmit={e=>submit(e,true)}>
 <label>Nome do comércio<input name="name" required maxLength={100} placeholder="Ex. Café da Praça"/></label>
 <label>Onde usar<input name="address" required maxLength={200} placeholder="Endereço, loja ou balcão"/></label>
 <button className="btn btn-primary">Vincular comércio</button></form>
 {merchants.map(m=><div key={m.id} className="hub-line"><span><b>{m.name}</b><small>{m.address}</small></span><button className="btn" onClick={()=>save('merchant_save',{...m,active:!m.active},'Comércio atualizado.')}>{m.active?'Pausar':'Ativar'}</button><button className="btn" onClick={()=>{if(window.confirm('Excluir '+m.name+' deste eletroposto?'))void save('merchant_delete',{id:m.id},'Comércio excluído.')}}>Excluir</button></div>)}
 <h2>Ofertas deste ponto</h2>
 {!offers.length&&<p>Nenhuma oferta cadastrada.</p>}
 {offers.map(o=>{const x=r.rewards.find(i=>i.id===o.reward);return <div key={o.id} className="hub-line"><span><b>{x?.name}</b><small>{merchants.find(m=>m.id===o.merchant)?.name} · {x?.stock} restantes · até {untilLabel(o.until)} · {o.live?'Publicada':'Oculta'}</small></span><button className="btn" onClick={()=>save('offer_toggle',{id:o.id,active:x?.status!=='active'},'Oferta atualizada.')}>{x?.status==='active'?'Pausar':'Ativar'}</button><button className="btn" onClick={()=>{if(window.confirm('Excluir esta oferta? Se houver vales, ela será arquivada.'))void save('reward_delete',{id:o.reward},'Oferta excluída.')}}>Excluir</button></div>})}
 </section>
 <section><h2>3. Criar benefício</h2>
 <form onSubmit={e=>submit(e)}>
 <label>Comércio<select name="merchant" required><option value="">Escolha um parceiro ativo</option>{merchants.filter(m=>m.active).map(m=><option key={m.id} value={m.id}>{m.name} · {m.address}</option>)}</select></label>
 <label>Carteira aceita<select name="program" required><option value="">Escolha o programa</option>{r.programs.filter(p=>p.status==='active').map(p=><option value={p.id} key={p.id}>{p.name} · {r.companies.find(c=>c.id===p.company)?.name||'Geral'}</option>)}</select></label>
 <label>Título<input name="name" required maxLength={80} placeholder="Café duplo por conta da casa"/></label>
 <label>Descrição<input name="description" maxLength={200} placeholder="O que está incluído?"/></label>
 <Cover theme={theme} photo={photo} label={points.find(s=>s.id===station)?.name||'Eletroposto'}/>
 <label>Foto opcional · até 8 MB<input type="file" accept="image/png,image/jpeg,image/webp" onChange={async e=>{const file=e.target.files?.[0];pic('');if(file){wait(true);fail('');try{pic(await compress(file))}catch(err){fail(errorText(err))}finally{wait(false)}}}}/></label>
 <label>Estilo<select value={theme} onChange={e=>style(e.target.value)}>{Object.entries(themes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
 <div className="hub-pair"><label>Pontos<input type="number" name="points" min="0" required/></label><label>Quantidade<input name="stock" type="number" min="1" required/></label></div>
 <label>Resgatar até · horário de Brasília<input type="date" name="until" required/></label>
 <label>Regras de uso<textarea name="terms" required maxLength={800} placeholder="Horários, restrições, validade do código e como apresentar no balcão"/></label>
 <label>Quem financia<input name="financier" placeholder="Padrão do comércio parceiro"/></label>
 <label>Custo por resgate (R$)<input name="cost" type="number" step="0.01" min="0" defaultValue="0"/></label>
 <label><span><input type="checkbox" name="settle"/> Tem repasse contratado por vale utilizado</span></label>
 <button className="btn btn-primary">Publicar benefício neste ponto</button>
 </form></section></div>}
 </fieldset>
 <AllLoyaltyCards/>
 <section><h2>Balcão e acessos</h2><MerchantDesk manage/></section>
 {(error||hub.error||msg)&&<p className={error||hub.error?'error-box':'success-box'} role="status">{error||hub.error||msg}</p>}
 </div>
}
