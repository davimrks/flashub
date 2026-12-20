import {useEffect,useState} from 'react';
import {Camera} from 'lucide-react';
import {POCKETBASE_API_URL} from '@/lib/pocketbase-client';
import type {EvRecord} from '@/lib/ev';
import './driver-photo.css';

export const avatarUrl=(user?:EvRecord|null)=>user?.avatar?POCKETBASE_API_URL+'/api/files/users/'+user.id+'/'+encodeURIComponent(user.avatar):'';

export async function portrait(value:FormDataEntryValue|FormDataEntryValue[]|undefined){
 if(!(value instanceof File)||!value.size)return undefined;
 if(!['image/jpeg','image/png','image/webp'].includes(value.type)||value.size>8_000_000)throw Error('Escolha uma foto JPG, PNG ou WebP de até 8 MB.');
 const image=await createImageBitmap(value).catch(()=>{throw Error('Não foi possível abrir a foto. Escolha outra imagem.')});
 const side=Math.min(image.width,image.height);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=Math.min(640,side);
 const ctx=canvas.getContext('2d')!;
 ctx.fillStyle='#152423';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,canvas.width,canvas.height);
 image.close();
 return new Promise<File>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(new File([blob],'perfil.jpg',{type:'image/jpeg'})):reject(Error('Falha ao preparar a foto.')),'image/jpeg',.9))
}
export function DriverPhoto({current='',required=true}:{current?:string;required?:boolean}){
 const [file,pick]=useState<File>(),[preview,set]=useState('');
 useEffect(()=>{if(!file){set('');return}const url=URL.createObjectURL(file);set(url);return ()=>URL.revokeObjectURL(url)},[file]);
 return <label className="driver-photo">
 <span>{preview||current?<img alt="Prévia da foto" src={preview||current}/>:<Camera size={27}/>}</span>
 <span><b>Foto de perfil {required&&!current?'· obrigatória':''}</b><small>JPG, PNG ou WebP até 8 MB. Centralize o rosto.</small>
 <strong>{current||preview?'Trocar foto':'Escolher foto'}</strong></span>
 <input type="file" name="avatar" accept="image/jpeg,image/png,image/webp" required={required&&!current} onChange={e=>pick(e.target.files?.[0])}/>
 </label>
}
