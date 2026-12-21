import {BenefitsContent} from './benefits';
import { useAuth } from '@/hooks/use-auth';
import { VehicleEditor, fallbackCar } from './vehicle';
import { useEffect, useState } from 'react';
import { Link, useRevalidator, useSearchParams } from 'react-router';
import { Bell, ArrowUpRight, LogOut } from 'lucide-react';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { Brand } from '@/components/brand';
import { DriverHome } from '@/components/driver/driver-home';

import { DriverPrograms } from '@/components/driver/programs';
import { DriverProfile } from '@/components/driver/profile';
import { DriverRankings } from '@/components/driver/rankings';
import { DriverMap } from '@/components/driver/map-view';
import { driverNavigation } from '@/data/navigation';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { evAction,errorText } from '@/lib/ev';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import type { WorkspaceData } from '@/lib/workspace-data';
export function DriverView({workspace}:{workspace:WorkspaceData}) {
 const [needsCar, setNeedsCar] = useState(false);
 const user = workspace.user;
 useEffect(() => {
   let active = true;
   if (user?.role === 'driver') {
     evAction('vehicle_get').then(r => { if (active) setNeedsCar(!r.vehicle); })
       .catch(e => { if (active) setError(errorText(e)); });
   }
   return () => { active = false; };
 }, [user?.id, user?.role]);
 const [notifications,setNotifications]=useState(false);
 const [params,changeParams]=useSearchParams();
 const tab=params.get('aba')==='carteiras'?'programas':params.get('aba')==='premiacoes'?'rankings':driverNavigation.find(n=>n.id===params.get('aba'))?.id || 'inicio';
 const {logout}=useAuth();
 const setTab=(value:string,wallet?:string)=>{const next=new URLSearchParams(params);next.delete('carteira');if(wallet)next.set('carteira',wallet);next.delete('premio');next.delete('ponto');next.delete('tipo');next.delete('rede');next.delete('item');next.set('aba',value);changeParams(next);};const [error,setError]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);const [campaign,setCampaign]=useState('');const [profileView,setProfileView]=useState<string>('overview');const revalidator=useRevalidator();
 const form=useFormSubmission({submit:async(v)=>{setBusy(true);setError('');try{await evAction('join_campaign',{campaign,referral:v.referral,code:v.code});setCampaign('');setNotice('Você está participando! O benefício será liberado após uma recarga elegível.');revalidator.revalidate();}catch(e){setError(errorText(e));throw e;}finally{setBusy(false);}}});
 async function verify(){try{await pb.collection('users').requestVerification(workspace.user!.email);setNotice('Link enviado. Após confirmar, clique em Atualizar acesso.');}catch(e){setError(errorText(e));}}
 async function refresh(){setBusy(true);try{await pb.collection('users').authRefresh();revalidator.revalidate();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 if (needsCar) return <VehicleEditor required initial={fallbackCar} bundled={false} actual={false}
   onClose={logout} onSave={() => { setNeedsCar(false); setTab('perfil'); }} />;
 return <div className={`driver-shell ${tab === 'mapa' ? 'driver-shell-map' : ''}`}><header className="mb-7 flex items-center justify-between"><Link to="/motorista"><Brand dark/></Link><div className="flex items-center gap-1">{['admin','operator'].includes(workspace.user?.role||'')&&<Link to={workspace.user?.role==='admin'?'/admin':'/app/dashboard'} className="btn-quiet" aria-label="Ambiente de gestão"><ArrowUpRight size={17}/></Link>}<button className="btn-quiet relative !p-2" aria-label="Notificações" onClick={()=>setNotifications(true)}><Bell size={18}/>{workspace.records.notifications?.some(n=>!n.read)&&<span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary"/>}</button><Link to="/login" replace onClick={logout} title="Sair da conta" aria-label="Sair da conta" className="session-exit"><LogOut size={17}/><span>Sair</span></Link></div></header>{!workspace.user?.verified&&<details className="verify-note"><summary>Confirme seu e-mail para conectar benefícios</summary><p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">A confirmação protege suas recargas e carteiras.</p><div className="mt-3 flex gap-2"><button className="btn !py-2" onClick={verify}>Reenviar link</button><button className="btn !py-2" onClick={refresh} disabled={busy}>Atualizar acesso</button></div></details>}{(error||workspace.error)&&<p className="error-box mb-5" role="alert">{error||workspace.error}</p>}{notice&&<p className="success-box mb-5" role="status">{notice}</p>}
 {tab==='inicio'?<DriverHome workspace={workspace} onTab={(value,wallet)=>{if(value==='indicacoes'){setProfileView('referrals');setTab('perfil');}else setTab(value,wallet);}} onJoin={id=>{setTab('mapa');setError('');setCampaign(id);}} busy={busy}/>:tab==='mapa'?<>
 <DriverMap/>

 </>:tab==='beneficios'?<BenefitsContent workspace={workspace} onPrograms={()=>setTab('programas')}/>:tab==='programas'?<DriverPrograms key={params.get('carteira')} initialWallet={params.get('carteira') || 'all'} workspace={workspace} onConnect={()=>{setProfileView('connections');setTab('perfil');}}/>:tab==='rankings'?<DriverRankings key={params.get('premio')||'geral'} workspace={workspace}/>:<DriverProfile workspace={workspace} initialView={profileView as 'overview'|'connections'|'data'|'achievements'|'referrals'} onViewChange={setProfileView}/>}
 <nav className="driver-nav" aria-label="Navegação do motorista">{driverNavigation.map(n=><button className={tab===n.id?'selected':''} onClick={()=>setTab(n.id)} key={n.id} aria-current={tab===n.id?'page':undefined}><n.icon size={20} strokeWidth={1.7}/>{n.label}</button>)}</nav><Dialog open={notifications} onOpenChange={setNotifications}><DialogContent className="max-h-[85dvh] max-w-md overflow-y-auto rounded-xl bg-white"><DialogHeader><DialogTitle>Suas notificações</DialogTitle><DialogDescription>Acompanhe as novidades sobre seus pontos e benefícios.</DialogDescription></DialogHeader>{workspace.records.notifications?.length?workspace.records.notifications.map(n=><div className="border-b py-3" key={n.id}><p className="text-xs font-bold">{n.title}</p><p className="mt-1 text-[11px] text-muted-foreground">{n.body}</p></div>):<p className="py-5 text-center text-xs text-muted-foreground">Nenhuma notificação por enquanto.</p>}<button className="btn" onClick={async()=>{try{await evAction('notifications_read');await refresh();setNotifications(false);}catch(e){setError(errorText(e));}}}>Marcar como lidas</button></DialogContent></Dialog><Dialog open={!!campaign} onOpenChange={v=>{if(!v)setCampaign('');}}><DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto rounded-xl bg-white"><DialogHeader><DialogTitle>Participar da campanha</DialogTitle><DialogDescription>{workspace.records.campaigns.find(c=>c.id===campaign)?.name} · Confira se sua recarga atende às regras da campanha.</DialogDescription></DialogHeader><form onSubmit={form.onSubmit} className="grid gap-4"><input {...form.honeypotProps}/><label className="field">Cupom (opcional)<input name="code" placeholder="Código promocional"/></label><label className="field">Código de quem indicou (opcional)<input name="referral" defaultValue={params.get('indicacao')||''} placeholder="Código do amigo"/></label><p className="text-[10px] leading-relaxed text-muted-foreground">Indicações são válidas somente antes da primeira recarga e no mesmo operador.</p>{error&&<div className="error-box">{error}</div>}<button className="btn btn-primary" disabled={form.isSubmitting}>{form.isSubmitting?'Registrando...':'Confirmar participação'}</button></form></DialogContent></Dialog></div>;
}
