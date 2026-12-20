import { redirect } from 'react-router';
import { requireAuth } from '@/lib/require-auth';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import type { EvRecord } from '@/lib/ev';
export type AdminData={user:EvRecord;error:string|null;records:Record<string,EvRecord[]>};
export async function loadAdmin():Promise<AdminData>{const initial=requireAuth() as EvRecord;const refreshed=await pb.collection('users').authRefresh().catch(()=>null);const user=(refreshed?.record||initial) as EvRecord;if(user.role!=='admin')throw redirect(user.role==='operator'?'/app/dashboard':'/motorista');const records:Record<string,EvRecord[]>={};let error=null;try{const names=['companies','users','units','drivers','sessions','wallets','points','programs','rewards','redemptions','audit_logs','settings','campaigns','achievements','user_achievements','station_operators','map_stations','station_price_history','ocpi_connections','station_imports'];const rows=await Promise.all(names.map(c=>pb.collection(c).getFullList<EvRecord>({sort:'-created'})));names.forEach((n,i)=>{records[n]=rows[i];});}catch{error='Não foi possível carregar os registros administrativos.';}return {user,error,records};}
