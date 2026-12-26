import { useRevalidator } from 'react-router';
import { AppShell } from '@/components/app-shell';
import { Dashboard } from '@/components/home/dashboard';
import { Crm } from '@/components/workspace/crm';
import { Segments } from '@/components/workspace/segments';
import { Campaigns } from '@/components/workspace/campaigns';
import { Coupons } from '@/components/workspace/coupons';
import { Loyalty } from '@/components/workspace/loyalty';
import { ContestManager } from '@/components/contests/manager';
import { NetworkManager } from '@/components/networks/manager';
import { ModuleHeading } from '@/components/module-heading';
import { Referrals } from '@/components/workspace/referrals';
import { Units } from '@/components/workspace/units';
import { ImportSessions } from '@/components/workspace/import-sessions';
import { Copilot } from '@/components/workspace/copilot';
import { Settings } from '@/components/workspace/settings';
import { PendingApproval } from '@/components/workspace/pending-approval';
import type { WorkspaceData } from '@/lib/workspace-data';
export function WorkspaceView({module='dashboard',workspace}:{module?:string;workspace:WorkspaceData}) {
 const revalidator=useRevalidator();
 if(workspace.company && workspace.company.status !== 'active')return <PendingApproval workspace={workspace}/>;
 const section=module==='crm'?<Crm workspace={workspace}/>:module==='segmentos'?<Segments workspace={workspace}/>:module==='campanhas'?<Campaigns workspace={workspace}/>:module==='cupons'?<Coupons workspace={workspace}/>:module==='fidelidade'?<Loyalty workspace={workspace}/>:module==='conexao'?<><ModuleHeading eyebrow="Gestão" title="Conexão da rede" description="As recargas dos seus clientes entram sozinhas e viram pontos."/><NetworkManager/></>:module==='disputas'?<><ModuleHeading eyebrow="Crescimento" title="Disputas" description="Crie competições com prêmio para quem recarrega na sua rede, confira o resultado e marque os pagamentos."/><ContestManager/></>:module==='indicacoes'?<Referrals workspace={workspace}/>:module==='unidades'?<Units workspace={workspace}/>:module==='importacao'?<ImportSessions workspace={workspace}/>:module==='copilot'?<Copilot workspace={workspace}/>:module==='configuracoes'?<Settings workspace={workspace}/>:<Dashboard workspace={workspace}/>;
 return <AppShell company={workspace.company}>{workspace.error&&<div className="error-box mb-5">{workspace.error} <button className="ml-2 font-bold underline" onClick={()=>revalidator.revalidate()}>Tentar novamente</button></div>}{section}</AppShell>;
}
