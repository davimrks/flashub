import { DriverPass } from './driver-pass';
import { drives } from '@/lib/rankings';
import {GarageReference} from './vehicle-reference';
import {loadCar} from './vehicle-asset';
import {useSearchParams} from 'react-router';
import {VehicleEditor,modelLabel,fallbackCar,retiredVehicle,type Vehicle} from './vehicle';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {useRevalidator} from 'react-router';
import {Plus,Minus,CarFront,ShoppingBag,Check,Medal,UserRound,UsersRound,RotateCcw,Coins,Palette,Plug,ChevronLeft} from 'lucide-react';
import {evAction,errorText,number} from '@/lib/ev';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {categories,categoryIcons,kinds,standard,Identity,Visual,useInventory,type Item,type Kind,type Inventory} from '../garage-items';
import type {ProfileView} from './profile-overview';
import type {garageScene} from './garage-scene';

const stops=[
 {view:'referrals',name:'Indicações',icon:UsersRound},
 {view:'achievements',name:'Conquistas',icon:Medal},
 {view:'data',name:'Meu perfil',icon:UserRound},
 {view:'connections',name:'Conexões',icon:Plug}
] as const;

export function Garage({onNavigate,name,photo}:{photo:string;onNavigate:(view:ProfileView)=>void;name:string}){
 const host=useRef<HTMLDivElement>(null);
 const world=useRef<ReturnType<typeof garageScene>|null>(null);
 const [actual,loaded]=useState(false);
 const [localPreview,setLocalPreview]=useState(false);
 const [author,setAuthor]=useState('');
 const [bundled,setBundled]=useState(false);
 const [ready,setReady]=useState(false);
 const [fallback,setFallback]=useState(false);
 const [allKinds,showAll]=useState(true);
 const [shop,setShop]=useState(false);
 const [open,setOpen]=useState(false);
 const [preview,setPreview]=useState<Item|null>(null);
 const [kind,setKind]=useState<Kind>('light');
 const [busy,setBusy]=useState(false);
 const [issue,setIssue]=useState('');
 const [notice,setNotice]=useState('');
 useEffect(()=>{
  if(!notice)return;
  const timer=window.setTimeout(()=>setNotice(''),5000);
  return ()=>window.clearTimeout(timer);
 },[notice]);
 const [car,setCar]=useState<Vehicle|null>(null),[editing,editCar]=useState(false);
 const retired = car && retiredVehicle(car);
 const [params,change]=useSearchParams();
 const requested=params.get('item');
 const requestedCar=params.get('veiculo')==='1';
 const openedFromLink=useRef(false);
 const inventory=useInventory();
 useEffect(()=>{
  let active=true;
  evAction('vehicle_get').then(result=>{if(active)setCar(result.vehicle as Vehicle||fallbackCar)}).catch(()=>{if(active){setNotice('Não foi possível ler o carro salvo.');setCar(fallbackCar)}});
  return ()=>{active=false}
 },[]);
 useEffect(()=>{
  if(!requested||inventory.loading)return;
  const item=inventory.items.find(i=>i.id===requested);
  if(item){showAll(false);setShop(!item.owned);setKind(item.kind);setPreview(item.owned?null:item);setOpen(true)}
  else setNotice('Item indisponível.');
  const next=new URLSearchParams(params);next.delete('item');change(next,{replace:true});
 },[requested,inventory.loading,inventory.items,params,change]);
 useEffect(()=>{
  if(!requestedCar){
    openedFromLink.current=false;
    return;
  }
  if(car && !openedFromLink.current){
    openedFromLink.current=true;
    editCar(true);
  }
 },[requestedCar,car]);
 const closeEditor=()=>{
  editCar(false);
  if(requestedCar){
    const next=new URLSearchParams(params);
    next.delete('veiculo');
    change(next,{replace:true});
  }
 };
 const {items,balance}=inventory;
 const equipped=kinds.map(k=>items.find(i=>i.kind===k&&i.equipped)??standard(k));
 const wearing=(item:Item)=>equipped.some(i=>i.kind===item.kind&&i.id===item.id);
 const visible=equipped.map(i=>preview?.kind===i.kind?preview:i);
 const tone=visible.find(i=>i.kind==='light')!.color;
 const revalidator=useRevalidator();
 useEffect(()=>{
  if(!car)return;
  setReady(false);setFallback(false);
  let disposed=false;const request=new AbortController();loaded(false);
  const container=host.current;
  Promise.all([import('./garage-scene'),car.brand&&!retiredVehicle(car)?loadCar(car,request.signal).catch(()=>{if(!disposed)setNotice('Modelo detalhado indisponível. Exibindo miniatura.');return undefined}):undefined]).then(([{garageScene},asset])=>{
   if(!host.current||disposed)return;
   world.current=garageScene(host.current,Array.from(host.current.querySelectorAll('button')),'#d4ee88',car,asset);loaded(!!asset);setLocalPreview(!!asset?.userData.localPreview);setAuthor(asset?.userData.creator||'');setBundled(!!asset?.userData.bundled);
   setReady(true);
  }).catch(()=>{if(!disposed){container?.querySelector('canvas')?.remove();setFallback(true)}});
  return ()=>{disposed=true;request.abort();world.current?.dispose();world.current=null};
 },[car]);
 useEffect(()=>{world.current?.color(tone)},[tone,ready]);
 const sample=useRef<HTMLCanvasElement>(null);
 const door=visible.find(i=>i.kind==='gate')!;
 const surface=visible.find(i=>i.kind==='texture')!;
 useEffect(()=>{
  if(!ready||inventory.loading||!world.current)return;
  let canceled=false;
  void world.current.finish(surface.design,surface.color,door.design,door.color,sample.current).then(ok=>{
    if(!canceled&&!ok)setNotice('Não foi possível carregar as texturas. A garagem continua disponível.');
  });
  return ()=>{canceled=true};
 },[surface.design,surface.color,door.design,door.color,ready,inventory.loading]);
 async function apply(item:Item){
  if(busy)return;
  setBusy(true);setIssue('');
  try{
   const result=await evAction(item.owned?'garage_equip':'garage_redeem',{item:item.id,kind:item.kind,version:item.version,cost:item.cost}) as unknown as Inventory;
   inventory.setData(result);setPreview(null);if(!item.owned)setOpen(false);
   setNotice(item.name+(item.owned?' em uso.':' resgatado e aplicado à sua garagem.'));
   if(!item.owned)revalidator.revalidate();
  }catch(e){setIssue(errorText(e));await inventory.reload();setPreview(null)}
  finally{setBusy(false)}
 }
 function showMode(store:boolean){
  showAll(true);setShop(store);setOpen(true);setPreview(null);setIssue('');setNotice('');
  if(store)setKind(items.find(i=>i.active&&!i.owned)?.kind||'light');
 }
 const catalog=shop?items.filter(i=>i.active).sort((a,b)=>Number(!!a.owned)-Number(!!b.owned)):[...kinds.map(k=>standard(k)),...items.filter(i=>i.owned)];
 const choices=allKinds?catalog:catalog.filter(i=>i.kind===kind);
 const missing=preview&&!preview.owned?preview.cost-balance:0;
 function garageStatus(){
  if(notice)return notice;
  if(retired)return 'Seu modelo saiu do catálogo. O cadastro foi preservado.';
  if(!ready)return fallback?'Use os atalhos para acessar a garagem.':'Perfil do motorista';
  if(localPreview)return 'Prévia não comercial · Ddiaz Design · CC BY-NC-SA 4.0';
  if(!car?.brand)return 'Arraste para girar · Use + e − para o zoom';
  if(author)return '3D por '+author+' · CC BY 4.0';
  if(actual&&!bundled)return 'Modelo 3D do catálogo';
  return 'Miniatura aproximada · Toque no nome do carro para editar';
 }
 return <section className="garage-stage on-dark" style={{'--finish':tone} as CSSProperties} aria-label="Minha garagem">
  <div className={'garage-world '+(ready?'loaded':'')} ref={host}>
   {!ready&&<p role="status">{fallback?'Visualização 3D indisponível. Use os atalhos abaixo.':'Montando a garagem…'}</p>}
   {stops.map(({view,name,icon:Icon})=><button data-stop={view} key={view} onClick={()=>onNavigate(view)}><Icon size={16}/>{name}</button>)}
  </div>
  <header className="garage-hud">
   <DriverPass items={visible} name={name} photo={photo} tone={tone} car={car} navigate={onNavigate}/>
   <div className="garage-tools">
    <button className="btn shop-launch" onClick={()=>showMode(true)}><ShoppingBag size={18}/>Loja</button>
    <button className="btn btn-primary" onClick={()=>showMode(false)}><Palette size={18}/>Personalizar</button>
   </div>
  </header>
  <div className="car-launch flex items-center rounded-xl"><button className="btn min-w-0 truncate" onClick={()=>editCar(true)} disabled={!car}><CarFront size={18}/>{retired?'Escolher outro carro':car?.brand?car.brand+' '+modelLabel(car.brand,car.model)+(car.drive?' · '+drives[car.drive]:''):'Cadastrar carro'}</button>{car&&<GarageReference preview={localPreview} installed={!!author} vehicle={car}/>}</div>
  {editing&&car&&<VehicleEditor actual={actual&&(!bundled||!!author)} bundled={bundled&&!author} initial={car} onClose={closeEditor} onSave={v=>{setAuthor('');setLocalPreview(false);setCar(v);closeEditor();if(!requestedCar)revalidator.revalidate();setNotice('Carro salvo na garagem.')}}/>}
  <footer className="garage-foot">
   <div><h1 className="duo">{ready&&!car?.brand?<>Sua garagem <em>espera um carro.</em></>:<>Minha <em>garagem.</em></>}</h1><p role="status">{garageStatus()}</p></div>
   {ready&&<div className="car-controls"><button className="btn" aria-label="Afastar" onClick={()=>world.current?.zoom(.88)}><Minus size={17}/></button><button className="btn" aria-label="Aproximar" onClick={()=>world.current?.zoom(1.14)}><Plus size={17}/></button><button className="btn" aria-label="Restaurar ângulo da garagem" onClick={()=>world.current?.reset()}><RotateCcw size={17}/></button></div>}
  </footer>
  <Dialog open={open} onOpenChange={v=>{if(!busy){setOpen(v);setPreview(null);setIssue('')}}}>
   <DialogContent className="garage-shop boutique">
    <DialogTitle>{shop?<span className="shop-title"><ShoppingBag size={23}/>Loja da garagem</span>:"Personalizar garagem"}</DialogTitle>
    <DialogDescription>{shop?'Experimente antes de resgatar. Cada item é seu para sempre.':'Toque em Usar para aplicar na hora.'}</DialogDescription>
    {shop&&<div className="style-funds"><Coins size={17}/>Saldo disponível <b>{inventory.loading?'…':number(balance)+' pts'}</b></div>}
    {preview?.kind==="texture"||preview?.kind==="gate"?<div className="surface-sample"><Visual item={preview}/><canvas data-kind={preview.kind} key={preview.id} hidden ref={sample} aria-label="Prévia do ambiente na sua garagem"/><small>Prévia · {preview.kind==='gate'?'portão':'paredes e piso'}</small></div>:preview&&<Identity items={visible} name={name} photo={photo}/>}
    {issue&&<div className="error-box" role="alert">{issue}</div>}
    {inventory.error?<div role="alert">{inventory.error} <button className="btn" onClick={inventory.reload}>Atualizar</button></div>:preview?<div className="style-confirm">
     <button className="btn-quiet" disabled={busy} onClick={()=>setPreview(null)}><ChevronLeft size={16}/>Voltar aos itens</button>
     <div className="garage-product"><Visual item={preview}/><div><b>{preview.name}</b><small>{categories[preview.kind]}</small></div><strong>{preview.owned?'Já é seu':number(preview.cost)+' pts'}</strong></div>
     <p>{shop&&!preview.owned&&"O item será aplicado ao confirmar. "}{preview.owned?'Troque quando quiser, sem gastar pontos.':missing>0?'Faltam '+number(missing)+' pontos para resgatar.':'Depois do resgate, seu saldo será de '+number(balance-preview.cost)+' pontos.'}</p>
     <button className="btn btn-primary" disabled={busy||missing>0} onClick={()=>apply(preview)}>{busy?'Salvando…':preview.owned?'Usar agora':preview.cost?'Confirmar resgate · '+number(preview.cost)+' pts':'Resgatar grátis'}</button>
    </div>:<>
     <div className="style-tabs"><button aria-pressed={allKinds} onClick={()=>showAll(true)}>Todos</button>{kinds.map(k=>{const Icon=categoryIcons[k];return <button key={k} aria-pressed={!allKinds&&kind===k} onClick={()=>{showAll(false);setKind(k)}}><Icon size={16}/>{categories[k]}</button>})}</div>
     {inventory.loading?<p>Carregando itens…</p>:<div className="style-items">
      {choices.map(i=><button className="shop-tile" key={i.kind+i.id} disabled={busy||wearing(i)} onClick={()=>{setKind(i.kind);setIssue('');if(i.owned)void apply(i);else setPreview(i)}}>
       <div className={"skin-scene skin-"+i.kind}><Visual item={i}/></div><div><b>{i.name}</b><small>{categories[i.kind]+(!i.id?' · Padrão':'')}</small></div>
       {wearing(i)?<strong><Check size={16}/>Em uso</strong>:<strong>{i.owned?'Usar':i.cost?number(i.cost)+' pts':'Grátis'}</strong>}
      </button>)}
      {!choices.length&&<p>{catalog.length?'Nenhum item nesta categoria.':'A loja ainda não tem itens publicados.'}</p>}
     </div>}
    </>}
    {!preview&&<button className="btn mode-switch" onClick={()=>showMode(!shop)}>{shop?<><Palette size={16}/>Minha coleção</>:<><ShoppingBag size={16}/>Abrir loja</>}</button>}
   </DialogContent>
  </Dialog>
 </section>;
}
