import type { RecordModel } from 'pocketbase';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
export type EvRecord = RecordModel & { name?: string };
export const money = (v: number) => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v || 0);
export const number = (v: number) => new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}).format(v || 0);
export const date = (v: string) => v ? new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(v)) : '—';
export async function evAction(action: string, data: Record<string,unknown> = {}) {
  return pb.send<Record<string,unknown>>('/api/ev/action', { method:'POST', body:{action,...data}, requestKey:null });
}
export function errorText(error: unknown): string {
  const e = error as {response?:{message?:string;data?:Record<string,{message?:string}>};message?:string;status?:number};
  if(e.status === 0) return 'Não foi possível conectar. Verifique sua conexão e tente novamente.';
  const message=e.response?.message || e.message || '';
  if (e.status===400 && /authenticate|credentials/i.test(message)) return 'E-mail ou senha incorretos. Verifique seus dados.';
  if (/Failed to create record|Failed to update record|Something went wrong/i.test(message)) return 'Não foi possível salvar. Confira os campos e se já existe um registro com esse identificador.';
  if (/not found/i.test(message)) return 'Registro não encontrado ou indisponível para sua conta.';
  if (/forbidden|not allowed/i.test(message)) return 'Sua conta não tem permissão para esta operação.';
  if (/network|fetch/i.test(message)) return 'Falha de conexão. Tente novamente.';
  if (e.status===429) return 'Muitas solicitações. Aguarde um pouco e tente novamente.';
  if (e.status===401) return 'Sua sessão expirou. Entre na sua conta novamente.';
  return message || 'Não foi possível concluir a operação.';
}
export function metrics(drivers: EvRecord[], sessions: EvRecord[], campaigns: EvRecord[], points: EvRecord[], redemptions: EvRecord[], now: number, days=30) {
  const valid=sessions.filter(s=>s.status==='confirmed');
  const since=now-days*86400000;const period=valid.filter(s=>new Date(s.occurred).getTime()>=since);
  const stats=drivers.map((d): EvRecord & {total:number;value:number;last:string|undefined;gap:number;segment:string}=>{
    const own=valid.filter(s=>s.driver===d.id).sort((a,b)=>a.occurred.localeCompare(b.occurred));const last=own.at(-1)?.occurred;
    const gap=last?(now-new Date(last).getTime())/86400000:Infinity;
    return {...d,total:own.length,value:own.reduce((t,s)=>t+Number(s.amount||0),0),last,gap,segment:own.length===0?'Sem recarga':gap>=60?'Inativos':gap>=30?'Em risco':own.length===1?'Primeira recarga':'Recorrentes'};
  });
  return {stats,total:drivers.length,newClients:drivers.filter(d=>new Date(d.created).getTime()>=since).length,recurring:stats.filter(d=>d.total>=2&&d.gap<60).length,inactive:stats.filter(d=>d.total>0&&d.gap>=60).length,reactivated:new Set(period.filter(s=>s.reactivated).map(s=>s.driver)).size,active:campaigns.filter(c=>c.status==='active').length,distributed:points.filter(p=>p.amount>0&&new Date(p.created).getTime()>=since).reduce((t,p)=>t+Number(p.amount),0),redeemed:redemptions.filter(r=>r.status!=='reversed'&&new Date(r.created).getTime()>=since).length,cost:redemptions.filter(r=>r.status!=='reversed'&&new Date(r.created).getTime()>=since).reduce((t,r)=>t+Number(r.cost),0)+period.filter(s=>s.campaign).reduce((t,s)=>t+Number(s.campaign_cost||0),0),revenue:period.filter(s=>s.campaign).reduce((t,s)=>t+Number(s.amount||0),0),period,valid};
}
