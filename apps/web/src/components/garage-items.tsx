import './garage-finishes.css';
import {finish,gateMap,surfaceUrl} from './driver/finishes';
import './driver/progression.css';
import { crest } from '@/lib/crest';
import { LevelCrest } from './driver/level-crest';
import {useCallback,useEffect,useState,type CSSProperties} from 'react';
import {Bolt,Shield,Leaf,Crown,Star,Flame,Gem,Warehouse,Layers,Lightbulb,Image,ShieldCheck} from 'lucide-react';
import {evAction,errorText} from '@/lib/ev';

export const categories={light:'Iluminação',badge:'Emblema',cover:'Capa',texture:'Ambientes',gate:'Portão'};
export type Kind=keyof typeof categories;
export const kinds=Object.keys(categories) as Kind[];
export const icons={bolt:Bolt,shield:Shield,leaf:Leaf,crown:Crown,star:Star,flame:Flame,gem:Gem};
export const categoryIcons={light:Lightbulb,badge:ShieldCheck,cover:Image,texture:Layers,gate:Warehouse};
export const designs:Record<Kind,Record<string,string>>={
 gate:{wood:'Madeira',stone:'Ardósia',cement:'Concreto'},
 texture:{panels:'Concreto e painéis',loft:'Ardósia e madeira',gallery:'Mármore e madeira',factory:'Concreto e tijolo'},
 light:{solid:'Luz ambiente'},
 badge:{bolt:'Pulso',shield:'Guardião',leaf:'Folha',crown:'Coroa',star:'Estrela',flame:'Chama',gem:'Cristal'},
 cover:{circuit:'Circuito',horizon:'Horizonte',orbit:'Órbita',grid:'Grade',wave:'Ondas'}
};
export type Item={id:string;kind:Kind;name:string;cost:number;design:string;color:string;active:boolean;owned?:boolean;equipped?:boolean;locked?:boolean;version:number};
export function standard(kind:Kind):Item{
 if(kind==='texture'||kind==='gate')return {id:'',kind,design:'studio',name:'Sem textura',color:'#b4bdc3',cost:0,owned:true,active:true,version:0};
 const design=Object.keys(designs[kind])[0];
 return {id:'',kind,design,name:kind==='light'?'Lima':designs[kind][design],color:'#d4ee88',cost:0,owned:true,active:true,version:0};
}
/** What the garage wears: the equipped item of each kind, or the one it came with. */
export const wornBy=(items:Item[])=>kinds.map(k=>items.find(i=>i.kind===k&&i.equipped)??standard(k));
export type Inventory={items:Item[];balance:number};
export function useInventory(manage=false){
 const [data,setData]=useState<Inventory>({items:[],balance:0});
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const reload=useCallback(async()=>{
  setLoading(true);setError('');
  try{setData(await evAction('garage_list',{manage}) as unknown as Inventory)}
  catch(e){setError(errorText(e))}finally{setLoading(false)}
 },[manage]);
 useEffect(()=>{void reload()},[reload]);
 return {...data,loading,error,reload,setData};
}
export function Visual({item}:{item:Item}){
 if((item.kind==='gate'||item.kind==='texture')&&!item.id&&item.design==='studio')return <span className="finish-swatch plain-swatch" aria-label="Sem textura"/>;
 if(item.kind==='gate')return <span className="finish-swatch gate-swatch" style={{backgroundImage:'url('+surfaceUrl(gateMap(item.design))+')',backgroundColor:item.color}}/>;
 if(item.kind==='texture'){
  const [base,wall,label]=finish(item.design);
  return <span className="finish-swatch" role="img" aria-label={label} style={{'--coat':item.color} as CSSProperties}>
   {[wall,base].map(name=><span key={name} style={{backgroundImage:'url('+surfaceUrl(name)+')'}}/>)}
  </span>
 }
 const Icon=icons[item.design as keyof typeof icons]||Lightbulb;
 return <span className={'item-visual finish-'+item.design} style={{'--tint':item.color} as CSSProperties}>{item.kind!=='cover'&&<Icon size={23}/>}</span>
}
/** The driver card: photo with the crest, name, level and the bar of XP, on the chosen cover. */
export function Identity({items,name,photo,xp}:{xp?:{level:number;earned:number;required:number};photo?:string;items:Item[];name:string}){
 const cover=items.find(i=>i.kind==='cover')||standard('cover');
 const badge=items.find(i=>i.kind==='badge')||standard('badge');
 const portrait=photo?<img alt="" src={photo}/>:<span>{name.slice(0,1).toUpperCase()}</span>;
 return <div className="driver-identity" style={{'--tint':cover.color} as CSSProperties}><span className={'identity-pattern finish-'+cover.design} aria-hidden="true"/><span className="identity-photo">{xp?<LevelCrest level={xp.level}>{portrait}</LevelCrest>:portrait}</span><div><b>{name}</b><small>{xp?'Nível '+xp.level+', '+crest(xp.level).name:'Motorista'}</small>{xp&&<i className="identity-bar" aria-hidden="true"><i style={{transform:'scaleX('+Math.min(1,xp.earned/xp.required)+')'}}/></i>}</div><Visual item={badge}/></div>;
}
