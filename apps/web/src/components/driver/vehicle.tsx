import {VehicleReference} from './vehicle-reference';
import {useState} from 'react';
import {Dialog,DialogContent,DialogDescription,DialogTitle} from '../ui/dialog';
import {errorText,evAction} from '@/lib/ev';

export const bodies={hatch:'Hatch',sedan:'Sedã',suv:'SUV',pickup:'Picape'};
export type Vehicle={brand:string;model:string;body:keyof typeof bodies;color:string};
export const fallbackCar:Vehicle={brand:'',model:'',body:'sedan',color:'#c1d4de'};
// Stylized silhouettes. Multipliers are relative to the base mesh.
export const cars=[
 ['BYD','Dolphin Mini','hatch',.76,.84,.97,.27,.12],
 ['BYD','Dolphin','hatch',.85,.9,1,.18,.04],
 ['BYD','Seal','sedan',1,.96,.91,0,-.12],
 ['BYD','Yuan Plus','suv',.91,.96,1.07,.14,.07],
 ['BYD','Yuan Pro','suv',.85,.93,1.06,.21,.08],
 ['BYD','Song Plus','suv',.97,.99,1.1,.11,-.05],
 ['BYD','Shark','pickup',1.08,1.04,1.16,0,.06],
 ['GWM','Ora 03','hatch',.84,.91,1,.19,.02],
 ['GWM','Ora 5','suv',.91,.93,1.04,.17,.025],
 ['GWM','Haval H6','suv',.96,.98,1.1,.12,.06],
 ['Volvo','EX30','suv',.84,.93,1.02,.17,.03],
 ['Tesla','Model 3','sedan',.96,.94,.9,0,-.05],
 ['Renault','Kwid E-Tech','hatch',.74,.8,.96,.25,.1]
] as const;
export const variant=(v:Vehicle)=>cars.find(c=>c[0]===v.brand&&c[1]===v.model);
export function VehicleEditor({initial,onClose,onSave,actual,bundled}:{bundled:boolean;actual:boolean;initial:Vehicle;onClose:()=>void;onSave:(v:Vehicle)=>void}){
 const [v,set]=useState(initial),[manual,custom]=useState(!!initial.brand&&!variant(initial));
 const [busy,wait]=useState(false),[error,fail]=useState('');
 const input=(k:keyof Vehicle,value:string)=>set({...v,[k]:value});
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose()}}><DialogContent className="car-dialog">
 <DialogTitle>Meu carro</DialogTitle><DialogDescription>{actual&&v.model===initial.model&&v.brand===initial.brand?'Modelo 3D do catálogo da garagem.':bundled&&v.model===initial.model&&v.brand===initial.brand?'Modelo 3D local com proporções aproximadas e pintura personalizada.':'A garagem usa uma miniatura aproximada quando não há modelo instalado.'}</DialogDescription>
 <form className="car-form" onSubmit={async e=>{e.preventDefault();wait(true);try{const result=await evAction('vehicle_save',v);onSave(result.vehicle as Vehicle)}catch(err){fail(errorText(err))}finally{wait(false)}}}>
 <label>Marca<select required value={manual?'other':v.brand} onChange={e=>{const other=e.target.value==='other';custom(other);set({...v,brand:other?'':e.target.value,model:''})}}>
 <option value="">Escolha a marca</option>{[...new Set(cars.map(c=>c[0]))].map(b=><option key={b}>{b}</option>)}<option value="other">Outra marca ou modelo</option></select></label>
 {manual?<><label>Fabricante<input required maxLength={40} value={v.brand} onChange={e=>input('brand',e.target.value)}/></label><label>Modelo<input required maxLength={60} value={v.model} onChange={e=>input('model',e.target.value)}/></label>
 <label>Carroceria aproximada<select value={v.body} onChange={e=>input('body',e.target.value)}>{Object.entries(bodies).map(([k,n])=><option key={k} value={k}>{n}</option>)}</select></label></>:<label>Modelo<select required disabled={!v.brand} value={v.model} onChange={e=>{const model=e.target.value;set({...v,model,body:variant({...v,model})?.[2]||'sedan'})}}>
 <option value="">Escolha o modelo</option>{cars.filter(c=>c[0]===v.brand).map(c=><option key={c[1]} value={c[1]}>{c[1]} · {bodies[c[2]]}</option>)}</select></label>}
 <VehicleReference vehicle={v} key={v.brand+v.model}/>
 <label>Pintura · {v.color}<input type="color" value={v.color} onChange={e=>input('color',e.target.value)}/></label>
 <div className="car-paints">{Object.entries({Branco:'#f3f4f4',Prata:'#a8b3be',Preto:'#171a20',Azul:'#216ccd',Vermelho:'#bc2138',Verde:'#428079',Rosa:'#e897b6'}).map(([label,color])=><button key={label} type="button" aria-label={label} aria-pressed={v.color===color} style={{backgroundColor:color}} onClick={()=>input('color',color)}/>)}</div>
 {error&&<p role="alert">{error}</p>}<button disabled={busy} className="btn btn-primary">{busy?'Salvando…':'Salvar na garagem'}</button>
 </form></DialogContent></Dialog>
}
