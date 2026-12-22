import { redirect } from 'react-router';
import { requireAuth } from '@/lib/require-auth';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import { evAction } from '@/lib/ev';
import type { EvRecord } from '@/lib/ev';
export const workspaceCollections=['drivers','sessions','campaigns','units','segments','coupons','programs','wallets','points','rewards','redemptions','referrals','participations','missions','audit_logs','chargers','integrations'] as const;
export type WorkspaceData={needsVehicle?:boolean;user:EvRecord|null;company:EvRecord|null;now:number;error:string|null;records:Record<string,EvRecord[]>};
export function blankWorkspace():WorkspaceData{return {user:null,company:null,now:1794836119000,error:null,records:Object.fromEntries(workspaceCollections.map(c=>[c,[]]))};}
export async function loadWorkspace():Promise<WorkspaceData> {
 const initial=requireAuth() as EvRecord;
 const refreshed=await pb.collection('users').authRefresh().catch(()=>null);
 const user=(refreshed?.record||initial) as EvRecord;
 if(!pb.authStore.isValid)throw redirect('/login');
 if(user.role==='admin')throw redirect('/admin');
 if(user.role==='merchant')throw redirect('/comercio');
 if(user.role!=='operator')throw redirect('/motorista');
 const data=blankWorkspace();data.user=user;data.now=Date.now();
 if(user.company)data.company=await pb.collection('companies').getOne<EvRecord>(user.company);
 if(data.company && data.company.status !== 'active')return data;
 if(!user.company){data.error='Sua conta ainda não está vinculada a um operador. Solicite a associação à administração.';return data;}
 try {
 const rows=await Promise.all(workspaceCollections.map(c=>pb.collection(c).getFullList<EvRecord>({sort:'-created'})));
 workspaceCollections.forEach((c,i)=>{data.records[c]=rows[i];});
 }catch{data.error='Não foi possível carregar os registros. Verifique a conexão ou as permissões e tente novamente.';}
 return data;
}
export async function loadDriver():Promise<WorkspaceData> {
 const initial=requireAuth() as EvRecord;const refreshed=await pb.collection('users').authRefresh().catch(()=>null);const user=(refreshed?.record||initial) as EvRecord;
 if(user.role==='merchant')throw redirect('/comercio');
 const data=blankWorkspace();data.user=user;data.now=Date.now();
 try {if(user.verified)await evAction('enroll');
 const names=['drivers','sessions','campaigns','coupons','programs','wallets','points','rewards','redemptions','referrals','participations','missions','notifications'];
 const vehicle=user.role==='driver'?evAction('vehicle_get').then(result=>!result.vehicle).catch(()=>undefined):undefined;
 const brands=evAction('operator_brands').then(result=>result.brands as EvRecord[]).catch(()=>[]);
 const rows=await Promise.all(names.map(c=>pb.collection(c).getFullList<EvRecord>({sort:'-created'})));names.forEach((c,i)=>{data.records[c]=rows[i];});
 data.records.brands=await brands;
 data.needsVehicle=await vehicle;
 }catch{data.error='Não foi possível carregar seus dados. Tente novamente após confirmar o e-mail.';}
 return data;
}
