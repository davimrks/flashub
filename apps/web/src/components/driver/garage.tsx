import { drives } from '@/lib/rankings';
import {GarageReference} from './vehicle-reference';
import {loadCar} from './vehicle-asset';
import {useRevalidator,useSearchParams} from 'react-router';
import {VehicleEditor,modelLabel,fallbackCar,retiredVehicle,type Vehicle} from './vehicle';
import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode,type RefObject} from 'react';
import {Plus,Minus,CarFront,ShoppingBag,Medal,UserRound,UsersRound,RotateCcw,Palette,Plug,ChevronLeft} from 'lucide-react';
import {evAction,errorText} from '@/lib/ev';
import {crest} from '@/lib/crest';
import {wornBy,Identity,type useInventory,type Item,type Kind,type Inventory} from '../garage-items';
import {GarageShop,sameItem,type ShopMode,type Scene} from './garage-shop';
import type {ProfileArea} from './profile';
import type {Medals} from './use-profile';
import {calm} from './use-profile';

const stops=[
 {view:'referrals',name:'Indicações',icon:UsersRound},
 {view:'achievements',name:'Conquistas',icon:Medal},
 {view:'data',name:'Meu perfil',icon:UserRound},
 {view:'connections',name:'Conexões',icon:Plug},
 {view:'loja',name:'Loja',icon:ShoppingBag},
 {view:'colecao',name:'Personalizar',icon:Palette}
] as const;

/** Where each object is in the picture that stands in for the 3D, as fractions of it. */
export const photoSpots:Record<ProfileArea,{x:number;y:number;side:'l'|'r';zoom:number}>={
 connections:{x:.122,y:.54,side:'r',zoom:2},referrals:{x:.283,y:.35,side:'r',zoom:2},
 data:{x:.5,y:.6,side:'l',zoom:1.5},achievements:{x:.722,y:.36,side:'l',zoom:2.1}
};
function PhotoGarage({area}:{area:ProfileArea|null}){
 const spot=area&&photoSpots[area];
 return <img className="garage-photo" src="/garagem.webp" alt="" style={spot?{'--x':spot.x,'--y':spot.y,'--zoom':spot.zoom,'--at':spot.side==='r'?.27:.73} as CSSProperties:undefined}/>;
}

export function Garage({onNavigate,name,photo,area,title,lead,news,medals,space,thumb,inventory,shop,onShop}:{
 /** The shop or the collection, open beside the garage. */
 shop:ShopMode|null;onShop:(mode:ShopMode|null)=>void;inventory:ReturnType<typeof useInventory>;
 photo:string;onNavigate:(view:ProfileArea|null)=>void;name:string;
 /** The object the camera is close to. */
 area:ProfileArea|null;title:ReactNode;lead:ReactNode;news:Partial<Record<ProfileArea,string>>;medals:Medals;
 space:RefObject<HTMLDivElement|null>;thumb:RefObject<HTMLCanvasElement|null>;
}){
 const section=useRef<HTMLElement>(null);
 const curtain=useRef<HTMLDivElement>(null);
 const host=useRef<HTMLDivElement>(null);
 const world=useRef<Scene|null>(null);
 const [actual,loaded]=useState(false);
 const [localPreview,setLocalPreview]=useState(false);
 const [author,setAuthor]=useState('');
 const [ready,setReady]=useState(false);
 const [fallback,setFallback]=useState(false);
 const [trying,tryOn]=useState<Item|null>(null);
 const [category,setCategory]=useState<Kind|'all'>('all');
 /** Kind touched last: the camera and the driver card answer to it. */
 const [near,setNear]=useState<Kind|''>('');
 const [done,setDone]=useState('');
 const [stop,setStop]=useState(0);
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
 useEffect(()=>{
  let active=true;
  evAction('vehicle_get').then(result=>{if(active)setCar(result.vehicle as Vehicle||fallbackCar)}).catch(()=>{if(active){setNotice('Não foi possível ler o carro salvo.');setCar(fallbackCar)}});
  return ()=>{active=false}
 },[]);
 useEffect(()=>{
  if(!requested||inventory.loading)return;
  const item=inventory.items.find(i=>i.id===requested);
  const next=new URLSearchParams(params);next.delete('item');
  if(item){
   setCategory(item.kind);setNear(item.kind);tryOn(item.owned?null:item);
   next.set('aba','perfil');next.delete('area');next.set('garagem',item.owned?'colecao':'loja');
  }else setNotice('Item indisponível.');
  change(next,{replace:true});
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
 const {items}=inventory;
 const equipped=wornBy(items);
 const visible=equipped.map(i=>trying?.kind===i.kind?trying:i);
 const tone=visible.find(i=>i.kind==='light')!.color;
 const revalidator=useRevalidator();
 useEffect(()=>{
  if(!car)return;
  setReady(false);setFallback(false);
  let disposed=false;const request=new AbortController();loaded(false);
  const container=host.current;
  Promise.all([import('./garage-scene'),car.brand&&!retiredVehicle(car)?loadCar(car,request.signal).catch(()=>{if(!disposed)setNotice('Não foi possível carregar o modelo 3D. Recarregue a página.');return undefined}):undefined]).then(([{garageScene},asset])=>{
   if(!host.current||disposed)return;
   world.current=garageScene(host.current,Array.from(host.current.querySelectorAll('button')),'#d4ee88',asset,setStop);loaded(!!asset);setLocalPreview(!!asset?.userData.localPreview);setAuthor(asset?.userData.creator||'');
   if(aim.current)world.current.focus(aim.current,0,true);
   setReady(true);
  }).catch(()=>{if(!disposed){container?.querySelector('canvas')?.remove();setFallback(true)}});
  return ()=>{disposed=true;request.abort();world.current?.dispose();world.current=null};
 },[car]);
 useEffect(()=>{world.current?.color(tone)},[tone,ready]);
 const place=useRef(area);
 // ---- In the shop the camera goes to the gate when a gate is the subject.
 const target=area||(shop&&near==='gate'?'gate' as const:null);
 const aim=useRef(target);
 aim.current=target;
 const was=useRef(shop);
 useLayoutEffect(()=>{
  if(!shop){tryOn(null);setNear('');setCategory('all');setDone('');setIssue('')}
  if(was.current===shop)return;
  const el=section.current!;
  if(shop&&!was.current)el.querySelector<HTMLElement>('.garage-back')?.focus({preventScroll:true});
  else if(!shop&&!place.current)el.querySelector<HTMLElement>('[data-stop='+was.current+']')?.focus({preventScroll:true});
  was.current=shop;
 },[shop]);
 useEffect(()=>{if(!place.current)world.current?.focus(shop&&near==='gate'?'gate':null,0,calm())},[shop,near]);
 // ---- One scene, two sizes: the whole garage, or the top of the screen of one object.
 const tall=useRef(0);
 useEffect(()=>{
  const el=section.current!;
  const watch=new ResizeObserver(()=>{if(!place.current&&!el.dataset.shop)tall.current=el.clientHeight});
  watch.observe(el);
  return ()=>watch.disconnect();
 },[]);
 useLayoutEffect(()=>{
  const from=place.current;
  place.current=area;
  if(from===area)return;
  const el=section.current!,box=host.current!,scene=world.current,still=calm();
  // From an object straight to the shop, the picture is simply there.
  if(el.dataset.shop){scene?.focus(null,0,true);return}
  // Whoever uses the keyboard goes on from the new place.
  (area?el.querySelector<HTMLElement>('.garage-say h1'):el.querySelector<HTMLElement>('[data-stop='+from+']'))?.focus({preventScroll:true});
  if(!scene||still||!!from===!!area){scene?.focus(area,0,still);return}
  const move={duration:720,easing:'cubic-bezier(.65,0,.35,1)'};
  const small=area?el.clientHeight:0,big=tall.current;
  if(!area){
   scene.focus(null);
   curtain.current?.animate([{transform:'none',visibility:'visible'},{transform:'translateY(100%)',visibility:'visible'}],move);
   return;
  }
  if(big<=small){scene.focus(area);return}
  // The canvas keeps its size while the content rises over it. It is only resized at the end.
  el.dataset.moving='';box.style.height=big+'px';
  scene.focus(area,small);
  const rise=space.current?.animate([{transform:'translateY('+(big-small)+'px)'},{transform:'none'}],move);
  const settle=()=>{window.clearTimeout(timer);delete el.dataset.moving;box.style.height='';world.current?.land()};
  const timer=window.setTimeout(settle,750);
  return ()=>{settle();rise?.cancel()};
 },[area,space]);
 const [dressed,dress]=useState(0);
 useEffect(()=>{if(ready&&area&&thumb.current)world.current?.postcard(thumb.current)},[ready,area,tone,dressed,thumb]);
 // On a phone, pulling the top down goes back to the garage.
 useEffect(()=>{
  const el=section.current;
  if(!el||!area)return;
  let start=0,moved=0,began=0;
  const down=(e:TouchEvent)=>{start=e.touches.length===1&&window.scrollY<=0?e.touches[0].clientY:0;moved=0;began=performance.now()};
  const drag=(e:TouchEvent)=>{
   if(!start)return;
   moved=e.touches[0].clientY-start;
   if(moved<=0){if(moved<-8)start=0;return}
   e.preventDefault();
   world.current?.pull(.34*(1-Math.exp(-moved/150)));
  };
  const up=()=>{
   if(!start)return;
   start=0;
   if(moved>90||(moved>28&&moved/(performance.now()-began)>.5))onNavigate(null);
   else if(moved>0)world.current?.focus(area);
  };
  el.addEventListener('touchstart',down,{passive:true});el.addEventListener('touchmove',drag,{passive:false});el.addEventListener('touchend',up);el.addEventListener('touchcancel',up);
  return ()=>{el.removeEventListener('touchstart',down);el.removeEventListener('touchmove',drag);el.removeEventListener('touchend',up);el.removeEventListener('touchcancel',up)};
 });
 const door=visible.find(i=>i.kind==='gate')!;
 const surface=visible.find(i=>i.kind==='texture')!;
 useEffect(()=>{
  if(!ready||inventory.loading||!world.current)return;
  let canceled=false;
  void world.current.finish(surface.design,surface.color,door.design,door.color).then(ok=>{
    if(!canceled)dress(n=>n+1);
    if(!canceled&&!ok)setNotice('Não foi possível carregar as texturas. A garagem continua disponível.');
  });
  return ()=>{canceled=true};
 },[surface.design,surface.color,door.design,door.color,ready,inventory.loading]);
 /** Wears an item that is already owned, or redeems it first. What was tried stays on until the answer. */
 async function apply(item:Item){
  if(busy)return;
  setBusy(true);setIssue('');setDone('');
  try{
   inventory.setData(await evAction(item.owned?'garage_equip':'garage_redeem',{item:item.id,kind:item.kind,version:item.version,cost:item.cost}) as unknown as Inventory);
   if(!item.owned){setDone(item.name);revalidator.revalidate()}
  }catch(e){setIssue(errorText(e));await inventory.reload()}
  finally{tryOn(null);setBusy(false)}
 }
 function pick(item:Item){
  setNear(item.kind);setIssue('');setDone('');
  if(item.owned&&equipped.some(i=>sameItem(i,item)))return;
  tryOn(item);
  if(item.owned)void apply(item);
 }
 const level=medals.status?.xp;
 function garageStatus(){
  if(notice)return notice;
  if(retired)return 'Seu modelo saiu do catálogo. O cadastro foi preservado.';
  if(!ready)return '';
  if(localPreview)return 'Prévia não comercial · Ddiaz Design · CC BY-NC-SA 4.0';
  if(!car?.brand)return 'Cadastre o carro para vê-lo aqui.';
  if(author)return '3D por '+author+' · CC BY 4.0';
  if(actual)return 'Modelo 3D do catálogo';
  return 'O modelo 3D do '+modelLabel(car.brand,car.model)+' ainda não está disponível.';
 }
 const subject=trying||(near?visible.find(i=>i.kind===near):undefined);
 return <div className="garage-room" data-shop={shop||undefined}>
 <section ref={section} className="garage-stage on-dark" data-area={area||undefined} data-shop={shop||undefined} data-side={area?photoSpots[area].side:undefined} style={{'--finish':tone} as CSSProperties} aria-label="Minha garagem">
  {(fallback||(area&&!ready))&&<PhotoGarage area={area}/>}
  <div className={'garage-world '+(ready?'loaded':'')} ref={host}>
   {!ready&&!(shop&&fallback)&&<p role="status">{fallback?'Visualização 3D indisponível. Use os atalhos abaixo.':'Montando a garagem…'}</p>}
   {stops.map(({view,name,icon:Icon})=>{
    const small=view==='loja'?(inventory.loading||inventory.error?'':items.some(i=>i.active&&!i.owned)?'Prove antes de pegar':'Você já tem tudo'):view==='colecao'?'':news[view];
    return <button data-stop={view} key={view} onClick={()=>view==='loja'||view==='colecao'?onShop(view):onNavigate(view)}><Icon size={18}/><span><b>{name}</b>{small&&<small>{small}</small>}</span></button>;
   })}
  </div>
  <div className="garage-curtain" ref={curtain} aria-hidden="true"/>
  {area&&<div className="garage-say" key={area}><h1 tabIndex={-1}>{title}</h1><p>{lead}</p></div>}
  {shop?<>
   <div className="garage-trying"><button className="garage-back" onClick={()=>onShop(null)}><ChevronLeft size={19} aria-hidden="true"/>Garagem</button><h1 role="status">{trying&&!trying.owned?'Provando: '+trying.name:subject?'Em uso: '+subject.name:'Sua garagem agora'}</h1></div>
   <div className="garage-card" data-hot={near==='badge'||near==='cover'||undefined}><Identity items={visible} name={name} photo={photo} xp={level}/></div>
  </>:<>
  <header className="garage-hud">
   <div className="pass-launch"><Identity items={visible} name={name} photo={photo} xp={level}/><button aria-label={(level?'Nível '+level.level+', brasão de '+crest(level.level).name+'. ':'')+'Abrir meu perfil'} onClick={()=>onNavigate('data')}/></div>
  </header>
  <footer className="garage-foot">
   <div><h1 className="duo">{ready&&!car?.brand?<>Sua garagem <em>espera um carro.</em></>:<>Minha <em>garagem.</em></>}</h1>
    <div className="garage-car"><button className="btn" onClick={()=>editCar(true)} disabled={!car}><CarFront size={18} aria-hidden="true"/><span>{retired?'Escolher outro carro':car?.brand?car.brand+' '+modelLabel(car.brand,car.model)+(car.drive?', '+drives[car.drive].toLowerCase():''):'Cadastrar carro'}</span></button>{car&&<GarageReference preview={localPreview} installed={!!author} vehicle={car}/>}</div>
    <p role="status">{garageStatus()}</p></div>
   <div className="garage-dots" role="group" aria-label="Lado da garagem">{['Ver o lado esquerdo','Ver o carro','Ver o lado direito'].map((label,i)=><button key={label} aria-label={label} aria-pressed={i-1===stop} onClick={()=>world.current?.go(i-1)}><i/></button>)}</div>
   {ready&&<div className="car-controls"><button className="btn" aria-label="Afastar" onClick={()=>world.current?.zoom(.88)}><Minus size={17}/></button><button className="btn" aria-label="Aproximar" onClick={()=>world.current?.zoom(1.14)}><Plus size={17}/></button><button className="btn" aria-label="Restaurar ângulo da garagem" onClick={()=>world.current?.reset()}><RotateCcw size={17}/></button></div>}
  </footer>
  </>}
  {editing&&car&&<VehicleEditor installed={actual} initial={car} onClose={closeEditor} onSave={v=>{setAuthor('');setLocalPreview(false);setCar(v);closeEditor();if(!requestedCar)revalidator.revalidate();setNotice('Carro salvo na garagem.')}}/>}
 </section>
 {shop&&<GarageShop mode={shop} onMode={mode=>{tryOn(null);setIssue('');setDone('');setNear(category==='all'?'':category);onShop(mode)}} inventory={inventory} worn={equipped} trying={trying} category={category} onCategory={k=>{setCategory(k);setNear(k==='all'?'':k);setDone('')}} onPick={pick} onDrop={()=>{tryOn(null);setNear('');setIssue('')}} onRedeem={()=>trying&&void apply(trying)} busy={busy} issue={issue} done={done} scene={world} ready={ready}/>}
 </div>;
}
