import './garage-finishes.css';
import {finish,surfaceUrl} from './driver/finishes';
import { LevelCrest } from './driver/level-crest';
import {useCallback,useEffect,useState,type CSSProperties} from 'react';
import {Bolt,Shield,Leaf,Crown,Star,Flame,Gem,Layers,Lightbulb,Image,ShieldCheck} from 'lucide-react';
import {evAction,errorText} from '@/lib/ev';

export const categories={light:'Iluminação',badge:'Emblema',cover:'Capa',texture:'Ambientes'};
export type Kind=keyof typeof categories;
export const kinds=Object.keys(categories) as Kind[];
export const icons={bolt:Bolt,shield:Shield,leaf:Leaf,crown:Crown,star:Star,flame:Flame,gem:Gem};
export const categoryIcons={light:Lightbulb,badge:ShieldCheck,cover:Image,texture:Layers};
export const designs:Record<Kind,Record<string,string>>={
 texture:{loft:'Ardósia e madeira',gallery:'Mármore e madeira',factory:'Concreto e tijolo'},
 light:{solid:'Luz ambiente'},
 badge:{bolt:'Pulso',shield:'Guardião',leaf:'Folha',crown:'Coroa',star:'Estrela',flame:'Chama',gem:'Cristal'},
 cover:{circuit:'Circuito',horizon:'Horizonte',orbit:'Órbita',grid:'Grade',wave:'Ondas'}
};
export type Item={id:string;kind:Kind;name:string;cost:number;design:string;color:string;active:boolean;owned?:boolean;equipped?:boolean;locked?:boolean;version:number};
export function standard(kind:Kind):Item{
 if(kind==='texture')return {id:'',kind,design:'studio',name:'Estúdio',color:'#b4bdc3',cost:0,owned:true,active:true,version:0};
 const design=Object.keys(designs[kind])[0];
 return {id:'',kind,design,name:kind==='light'?'Lima':designs[kind][design],color:'#d4ee88',cost:0,owned:true,active:true,version:0};
}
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
 if(item.kind==='texture'){
  const [base,wall,label]=finish(item.design);
  return <span className="finish-swatch" role="img" aria-label={label} style={{'--coat':item.color} as CSSProperties}>
   {[wall,base].map(name=><span key={name} style={{backgroundImage:'url('+surfaceUrl(name)+')'}}/>)}
  </span>
 }
 const Icon=icons[item.design as keyof typeof icons]||Lightbulb;
 return <span className={'item-visual finish-'+item.design} style={{'--tint':item.color} as CSSProperties}>{item.kind!=='cover'&&<Icon size={23}/>}</span>
}
export function Identity({items,name,photo,onPhoto,level}:{level?:number;photo?:string;onPhoto?:()=>void;items:Item[];name:string}){
 const cover=items.find(i=>i.kind==='cover')||standard('cover');
 const badge=items.find(i=>i.kind==='badge')||standard('badge');
 const portrait=photo?<img alt="Foto do motorista" src={photo}/>:<span>{name.slice(0,1).toUpperCase()}</span>;
 const face=level?<LevelCrest level={level}>{portrait}</LevelCrest>:portrait;
 return <div className="driver-identity" style={{'--tint':cover.color} as CSSProperties}><span className={'identity-pattern finish-'+cover.design} aria-hidden="true"/>{onPhoto?<button className="identity-photo" aria-label="Editar foto de perfil" onClick={onPhoto}>{face}</button>:<span className="identity-photo">{face}</span>}<div><b>{name}</b><small>{level?'Nível '+level+' · '+badge.name:photo?badge.name:'Adicionar foto'}</small></div><Visual item={badge}/></div>;
}
