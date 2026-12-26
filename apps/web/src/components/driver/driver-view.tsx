import {BenefitsContent} from './benefits';
import { useAuth } from '@/hooks/use-auth';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useRevalidator, useSearchParams } from 'react-router';
import { Bell, ArrowUpRight, CarFront, X } from 'lucide-react';
import { Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog';
import { Brand } from '@/components/brand';
import { AccountMenu } from '@/components/driver/account-menu';
import { avatarUrl } from '@/components/driver/driver-photo';
import { DriverHome } from '@/components/driver/driver-home';

import { DriverPrograms } from '@/components/driver/programs';
import { areaUrl, DriverProfile, type ProfileArea } from '@/components/driver/profile';
import { DriverNotices } from '@/components/driver/notices';
import { Unlock } from '@/components/driver/unlock';
import { useMedals, useNotices } from '@/components/driver/use-profile';
import type { Landing } from '@/components/driver/achievements';
import type { AchievementEntry } from '@/lib/achievements';
import { joinWaiting, keepInvite } from '@/lib/invites';
import { backTo, groupNotices, type Notice } from '@/lib/notices';
import { DriverContests } from '@/components/driver/contests';
import { DriverRankings } from '@/components/driver/rankings';
import { DriverMap } from '@/components/driver/map-view';
import { DriverNav } from '@/components/driver/driver-nav';
import { driverNavigation } from '@/data/navigation';
import { useFormSubmission } from '@/hooks/use-form-submission';
import { evAction,errorText } from '@/lib/ev';
import { pocketbaseClient as pb } from '@/lib/pocketbase-client';
import type { WorkspaceData } from '@/lib/workspace-data';
export function DriverView({workspace}:{workspace:WorkspaceData}) {
 const [params,changeParams]=useSearchParams();
 const tab=params.get('aba')==='carteiras'?'programas':params.get('aba')==='premiacoes'?'rankings':params.get('aba')==='avisos'?'avisos':driverNavigation.find(n=>n.id===params.get('aba'))?.id || 'inicio';
 /** Contests are the dark side of Rankings. An old address of a prize opens there too. */
 const contests=tab==='rankings'&&(params.get('ver')==='disputas'||params.has('premio')||params.get('aba')==='premiacoes');
 const {logout}=useAuth();
 const location=useLocation(),navigate=useNavigate(),bell=useRef<HTMLAnchorElement>(null);
 /** The screen the notices were opened from. Without one, the way out is the home. */
 const cameFrom=(location.state as {from?:string}|null)?.from;
 const leaveNotices=()=>{bell.current?.focus({preventScroll:true});if(typeof cameFrom==='string')void navigate(-1);else void navigate('/motorista');};
 const setTab=(value:string,wallet?:string)=>{const next=new URLSearchParams(params);next.delete('carteira');if(wallet)next.set('carteira',wallet);next.delete('premio');next.delete('ver');next.delete('ponto');next.delete('tipo');next.delete('rede');next.delete('item');next.delete('oferta');next.delete('codigo');next.delete('carimbo');next.delete('cartao');next.delete('veiculo');next.delete('area');next.delete('garagem');next.delete('foco');next.set('aba',value);changeParams(next);};const [error,setError]=useState('');const [notice,setNotice]=useState('');const [busy,setBusy]=useState(false);const [campaign,setCampaign]=useState('');const revalidator=useRevalidator();
 const setArea=(area:ProfileArea|null)=>changeParams(new URLSearchParams(areaUrl(area).split('?')[1]));
 const medals=useMedals(true);
 const notices=useNotices(workspace.records.notifications as unknown as Notice[]|undefined,()=>void revalidator.revalidate());
 const unread=useMemo(()=>groupNotices(notices.list).filter(n=>!n.read).length,[notices.list]);
 const [landing,setLanding]=useState<Landing|null>(null);
 const [replay,setReplay]=useState<AchievementEntry|null>(null);
 // Links from before the invitation page carry the code of who invited.
 const oldInvite=params.get('indicacao');
 const [joined,setJoined]=useState('');
 useEffect(()=>{
  if(oldInvite)keepInvite(oldInvite);
  void joinWaiting().then(message=>{if(message){setNotice(message);setJoined(message);}});
 },[oldInvite]);
 const signal=notices.list.filter(n=>n.kind==='referral').map(n=>n.id).join()+joined;
 const form=useFormSubmission({submit:async(v)=>{setBusy(true);setError('');try{await evAction('join_campaign',{campaign,referral:v.referral,code:v.code});setCampaign('');setNotice('Você está participando! O benefício será liberado após uma recarga elegível.');revalidator.revalidate();}catch(e){setError(errorText(e));throw e;}finally{setBusy(false);}}});
 async function verify(){try{await pb.collection('users').requestVerification(workspace.user!.email);setNotice('Link enviado. Após confirmar, clique em Atualizar acesso.');}catch(e){setError(errorText(e));}}
 async function refresh(){setBusy(true);try{await pb.collection('users').authRefresh();revalidator.revalidate();}catch(e){setError(errorText(e));}finally{setBusy(false);}}
 function joinCampaign(id:string){if(workspace.needsVehicle){changeParams({aba:'perfil',veiculo:'1'});return;}setTab('mapa');setError('');setCampaign(id);}
 const carReminder=workspace.needsVehicle&&<aside className="driver-car-prompt" aria-label="Cadastro do veículo">
   <CarFront size={21} aria-hidden="true"/><div><b>Cadastre seu carro na Garagem</b><p>Com o carro salvo, você pode participar de programas e resgatar benefícios.</p></div>
   <Link className="btn" to="/motorista?aba=perfil&veiculo=1">Cadastrar carro <ArrowUpRight size={15}/></Link>
 </aside>;
 return <div className={`driver-shell ${tab === 'mapa' ? 'driver-shell-map' : tab === 'beneficios' ? 'driver-shell-benefits' : contests ? 'driver-shell-contests on-dark' : ''}`}><header className="mb-7 flex items-center justify-between"><Link to="/motorista"><Brand animated/></Link><div className="flex items-center gap-1">{['admin','operator'].includes(workspace.user?.role||'')&&<Link to={workspace.user?.role==='admin'?'/admin':'/app/dashboard'} className="btn-quiet" aria-label="Ambiente de gestão"><ArrowUpRight size={17}/></Link>}<Link ref={bell} className="btn-quiet pf-bell" to="/motorista?aba=avisos" state={{from:location.search}} onClick={e=>{if(tab==='avisos'){e.preventDefault();leaveNotices();}}} aria-label={tab==='avisos'?'Fechar avisos':unread?'Avisos, '+unread+' para ver':'Avisos'} aria-current={tab==='avisos'?'page':undefined}>{tab==='avisos'?<X size={21}/>:<><Bell key={notices.ring} data-ring={notices.ring||undefined} size={20}/>{unread>0&&<b aria-hidden="true">{unread>99?'99+':unread}</b>}</>}</Link><AccountMenu name={workspace.user?.name||''} photo={avatarUrl(workspace.user)} onLeave={logout}/></div></header>{!workspace.user?.verified&&tab!=='beneficios'&&<details className="verify-note"><summary>Confirme seu e-mail para conectar benefícios</summary><p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">A confirmação protege suas recargas e carteiras.</p><div className="mt-3 flex gap-2"><button className="btn !py-2" onClick={verify}>Reenviar link</button><button className="btn !py-2" onClick={refresh} disabled={busy}>Atualizar acesso</button></div></details>}{(error||workspace.error)&&<p className="error-box mb-5" role="alert">{error||workspace.error}</p>}{notice&&<p className="success-box mb-5" role="status">{notice}</p>}
 {tab!=='mapa'&&tab!=='beneficios'&&tab!=='inicio'&&tab!=='avisos'&&carReminder}
 {tab==='inicio'?<DriverHome workspace={workspace} reminder={carReminder} onTab={(value,wallet)=>{if(value==='indicacoes')setArea('referrals');else setTab(value,wallet);}} onJoin={joinCampaign} busy={busy}/>:tab==='mapa'?<>
 <DriverMap/>

 </>:tab==='beneficios'?<BenefitsContent workspace={workspace} onPrograms={()=>setTab('programas')} onVerify={verify}/>:tab==='programas'?<DriverPrograms key={params.get('carteira')} stamping={params.has('carimbo')} loyaltyCard={params.get('cartao')||''} initialWallet={params.get('carteira') || 'all'} workspace={workspace} joining={busy} onJoinCampaign={joinCampaign} onConnect={()=>setArea('connections')}/>:tab==='rankings'?<>
  <nav className="rank-parts" aria-label="Partes do ranking">
   <Link to="/motorista?aba=rankings" aria-current={contests?undefined:'page'}>Ranking livre<small>Recompensas a definir</small></Link>
   <Link to="/motorista?aba=rankings&ver=disputas" aria-current={contests?'page':undefined}>Disputas<small>Com prêmio, entra quem quiser</small></Link>
  </nav>
  {contests?<DriverContests workspace={workspace} onData={()=>setArea('data')}/>:<DriverRankings workspace={workspace} onData={()=>setArea('data')}/>}
 </>:tab==='avisos'?<DriverNotices notices={notices} error={!!workspace.error} back={backTo(cameFrom)} onBack={leaveNotices}/>:<DriverProfile workspace={workspace} medals={medals} signal={signal} onArea={setArea} landing={landing} onLanded={()=>setLanding(null)} onReplay={setReplay}/>}
 <DriverNav tab={tab} onTab={setTab}/><Unlock medals={medals} replay={replay} onReplayed={()=>setReplay(null)} onShelf={spot=>{setLanding(spot);setArea('achievements');}}/><Dialog open={!!campaign} onOpenChange={v=>{if(!v)setCampaign('');}}><DialogContent className="max-w-md max-h-[85dvh] overflow-y-auto rounded-xl bg-card"><DialogHeader><DialogTitle>Participar da campanha</DialogTitle><DialogDescription>{workspace.records.campaigns.find(c=>c.id===campaign)?.name} · Confira se sua recarga atende às regras da campanha.</DialogDescription></DialogHeader><form onSubmit={form.onSubmit} className="grid gap-4"><input {...form.honeypotProps}/><label className="field">Cupom (opcional)<input name="code" placeholder="Código promocional"/></label><label className="field">Código de um convite antigo (opcional)<input name="referral" defaultValue={params.get('indicacao')||''} placeholder="Código do amigo"/></label><p className="text-[10px] leading-relaxed text-muted-foreground">Quem criou a conta pelo link de um amigo não precisa de código.</p>{error&&<div className="error-box">{error}</div>}<button className="btn btn-primary" disabled={form.isSubmitting}>{form.isSubmitting?'Registrando...':'Confirmar participação'}</button></form></DialogContent></Dialog></div>;
}
