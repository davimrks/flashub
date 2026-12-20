import {useEffect,useState} from 'react';
import {Gift,MapPin,Coffee,Citrus,Car,Croissant} from 'lucide-react';
import {evAction,errorText} from '@/lib/ev';
import './hub.css';

export type Merchant={id:string;name:string;station:string;place:string;city:string;street:string;active:boolean;address:string};
export type Offer={id:string;reward:string;merchant:string;theme:string;photo:string;until:string;terms:string;live:boolean};
export const themes={lime:'Elétrico',sky:'Oceano',sun:'Solar',iris:'Aurora'};
export function useHub(manage=false){
 const [data,set]=useState<{operators:{id:string;name:string}[];merchants:Merchant[];offers:Offer[]}>({operators:[],merchants:[],offers:[]});
 const [error,fail]=useState(''),[busy,wait]=useState(true),[rev,refresh]=useState(0);
 useEffect(()=>{let active=true;wait(true);fail('');
 evAction('hub_list',{manage}).then(result=>{if(active)set(result as unknown as typeof data)}).catch(e=>{if(active)fail(errorText(e))}).finally(()=>{if(active)wait(false)});
 return ()=>{active=false}},[manage,rev]);
 return {...data,error,busy,reload:()=>refresh(i=>i+1)};
}
export function Cover({theme='lime',photo,label,title=''}:{theme?:string;photo?:string;label:string;title?:string}){
 const Icon=/café|cappuccino|espresso/i.test(title)?Coffee:/suco|vitamina/i.test(title)?Citrus:/lavagem|estética automotiva/i.test(title)?Car:/pão|pães|sanduíche/i.test(title)?Croissant:Gift;
 return <div className={'perk-cover '+theme}>{photo?<img src={photo} alt="" loading="lazy"/>:<Icon size={75} strokeWidth={1.4}/>}<span><MapPin size={14}/>{label}</span></div>
}
export const untilLabel=(v:string)=>v.split('-').reverse().join('/');
