import {useEffect,useState} from 'react';
import {pocketbaseClient as pb} from '@/lib/pocketbase-client';
import {errorText,type EvRecord} from '@/lib/ev';
import {cars} from '../driver/vehicle';
import {inspectModel} from '../driver/vehicle-asset';

export function CarCatalog(){
 const [key,select]=useState(''),[rows,update]=useState<EvRecord[]>([]),[materials,set]=useState<string[]>([]);
 const [busy,wait]=useState(false),[issue,error]=useState(''),[notice,say]=useState('');
 const old=rows.find(x=>x.model_key===key);
 async function reload(){
  try{update(await pb.collection('vehicle_models').getFullList<EvRecord>())}catch(e){error(errorText(e))}
 }
 useEffect(()=>{void reload()},[]);
 return <details className="panel p-5 mb-5">
 <summary className="cursor-pointer font-bold">Carros 3D · {rows.length} modelos instalados</summary>
 <p className="my-3 text-sm">Use um GLB autorizado por marca e modelo, com frente em +Z e eixo vertical +Y. Até 12 MB, sem Draco e com texturas incluídas.</p>
 <form className="car-form" onSubmit={async e=>{
 e.preventDefault();const form=e.currentTarget;
 if(busy)return;
 wait(true);error('');say('');
 try{
 const body=new FormData(form),asset=body.get('asset') as File;
 if(asset.size)inspectModel(await asset.arrayBuffer());else body.delete('asset');
 const collection=pb.collection('vehicle_models');
 if(old)await collection.update(old.id,body);else await collection.create(body);
 await reload();say('Modelo salvo. Abra a garagem para conferir.');select('');set([])
 }catch(e){error(errorText(e))}finally{wait(false)}
 }}>
 <label>Carro<select name="model_key" required value={key} onChange={e=>{select(e.target.value);set([]);error('');say('')}}><option value="">Escolha o veículo</option>{cars.map(([brand,name])=><option key={name}>{brand} {name}</option>)}</select></label>
 {key&&<div className="car-form" key={key}>
 <label>{old?'Substituir '+old.asset:'Arquivo 3D'}<input type="file" name="asset" accept=".glb" required={!old} onChange={async e=>{
 const input=e.currentTarget,file=input.files?.[0];set([]);error('');if(!file)return;
 wait(true);try{if(file.size>12000000)throw Error('Limite de 12 MB.');set(inspectModel(await file.arrayBuffer()))}catch(e){error(errorText(e));input.value=''}finally{wait(false)}
 }}/></label>
 <label>Material da pintura<select name="paint" defaultValue={old?.paint||''} key={materials.join(',')}><option value="">Manter cores do arquivo</option>
 {[...new Set(materials.length?materials:old?.paint?[old.paint]:[])].map(m=><option key={m}>{m}</option>)}</select></label>
 <label>Rotação em graus<input type="number" name="yaw" min="-180" max="180" defaultValue={old?.yaw||0}/></label>
 <button className="btn btn-primary" disabled={busy}>Salvar modelo</button></div>}
 {issue&&<p className="error-box" role="alert">{issue}</p>}{notice&&<p role="status">{notice}</p>}
 </form></details>
}
