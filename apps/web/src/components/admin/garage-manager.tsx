import {CarCatalog} from './car-catalog';
import {useState} from 'react';
import {Check,Plus,Pencil} from 'lucide-react';
import {categories,designs,standard,Visual,kinds,useInventory,type Item,type Kind} from '../garage-items';
import {evAction,errorText,number} from '@/lib/ev';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';

export function GarageManager(){
 const {items,loading,error,reload}=useInventory(true);
 const [draft,setDraft]=useState<Item|null>(null);
 const [busy,setBusy]=useState(false);
 const [issue,setIssue]=useState('');
 const [notice,setNotice]=useState('');
 function open(item:Item){setDraft(item);setIssue('');setNotice('')}
 async function save(){
  if(!draft||busy)return;
  setBusy(true);setIssue('');
  try{
   await evAction('garage_save',{...draft,name:draft.name.trim()});
   setNotice(draft.active?'Item publicado na garagem.':'Item salvo fora da loja. Quem já o resgatou mantém o acesso.');
   setDraft(null);await reload();
  }catch(e){setIssue(errorText(e))}finally{setBusy(false)}
 }
 return <>
  <CarCatalog/>
  <button className="btn btn-primary mb-5" onClick={()=>open({...standard('light'),active:false,name:'',color:'#a582ff'})}><Plus size={16}/>Cadastrar item</button>
  {notice&&<p role="status" className="success-box mb-4">{notice}</p>}
  {loading?<p>Carregando catálogo…</p>:error?<div role="alert">{error} <button onClick={reload} className="btn">Tentar de novo</button></div>:kinds.map(kind=><section className="panel mb-5 garage-group" key={kind}>
   <div className="panel-head"><h2 className="section-title">{categories[kind]}</h2></div>
   {items.filter(item=>item.kind===kind).map(item=><div className="garage-product" key={item.id}>
    <Visual item={item}/><div><b>{item.name}</b><small>{item.active?'À venda':item.locked?'Fora da loja':'Rascunho'} · {designs[kind][item.design]}</small></div>
    <strong>{item.cost?number(item.cost)+' pts':'Grátis'}</strong>
    <button className="btn" aria-label={'Editar '+item.name} onClick={()=>open(item)}><Pencil size={15}/><span>Editar</span></button>
   </div>)}
  </section>)}
  <Dialog open={!!draft} onOpenChange={v=>{if(!v&&!busy)setDraft(null)}}>
   {draft&&<DialogContent className="management-editor max-h-[90dvh] overflow-y-auto">
    <DialogTitle>{draft.id?'Editar item':'Cadastrar item'}</DialogTitle>
    <DialogDescription>{draft.locked?'Este visual já foi resgatado. Nome, preço e disponibilidade podem mudar sem afetar quem o adquiriu.':'Escolha um modelo e uma cor. O valor será debitado uma única vez do Flashub Rewards.'}</DialogDescription>
    <form className="grid gap-4" onSubmit={e=>{e.preventDefault();void save()}}>
     <div className="garage-product"><Visual item={draft}/><b>{draft.name||'Novo item'}</b><strong>{number(draft.cost)} pts</strong></div>
     <label className="field">Nome<input required maxLength={60} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
     <label className="field">Categoria<select disabled={draft.locked} value={draft.kind} onChange={e=>{const kind=e.target.value as Kind;setDraft({...draft,kind,design:Object.keys(designs[kind])[0],color:kind==="texture"?"#ffffff":draft.color})}}>{kinds.map(k=><option value={k} key={k}>{categories[k]}</option>)}</select></label>
     <div className="grid grid-cols-2 gap-3">
      <label className="field">Modelo<select disabled={draft.locked} value={draft.design} onChange={e=>setDraft({...draft,design:e.target.value})}>{Object.entries(designs[draft.kind]).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
      <label className="field">Cor<input type="color" disabled={draft.locked} value={draft.color} onChange={e=>setDraft({...draft,color:e.target.value})}/></label>
     </div>
     <label className="field">Preço em pontos (0 para grátis)<input type="number" required min={0} step={1} defaultValue={draft.cost} onChange={e=>setDraft({...draft,cost:Number(e.target.value)})}/></label>
     <label className="flex items-center gap-3"><input className="size-5" type="checkbox" checked={draft.active} onChange={e=>setDraft({...draft,active:e.target.checked})}/>Disponível para resgate</label>
     {issue&&<p role="alert" className="error-box">{issue}</p>}
     <button disabled={busy||!draft.name.trim()} className="btn btn-primary"><Check size={16}/>{busy?'Salvando…':draft.active?'Salvar e publicar':'Salvar fora da loja'}</button>
    </form>
   </DialogContent>}
  </Dialog>
 </>;
}
