import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import type { WorkspaceData } from '@/lib/workspace-data';
import { ProfileOverview, type ProfileView } from '@/components/driver/profile-overview';
import { ProfileDataForm } from '@/components/driver/profile-data';
import { DriverAchievements } from '@/components/driver/achievements';
import { DriverReferrals } from '@/components/driver/referrals';
import { DriverConnections } from '@/components/driver/connections';

function DetailShell({ title, subtitle, onBack, children }: { title: string; subtitle: string; onBack: () => void; children: React.ReactNode }) {
	return (
		<div>
			<button className="profile-back" onClick={onBack}>
				<ArrowLeft size={16} /> Voltar ao perfil
			</button>
			<h1 className="page-title">{title}</h1>
			<p className="page-subtitle mb-6">{subtitle}</p>
			{children}
		</div>
	);
}

export function DriverProfile({ workspace, initialView, onViewChange }: { workspace: WorkspaceData; initialView?: ProfileView; onViewChange?: (v: ProfileView) => void }) {
	const [view, setView] = useState<ProfileView>(initialView ?? 'overview');
	const navigate = (next:ProfileView) => {
  setView(next);
  onViewChange?.(next);
  window.scrollTo({top:0});
 };
 const back = ()=>navigate('overview');
 const pages = [['overview','Garagem'],['data','Dados pessoais'],['achievements','Conquistas'],['referrals','Indicações'],['connections','Conexões']] as const;
 const [params] = useSearchParams();
 const showGarage = params.get('veiculo') === '1';
 useEffect(() => { if (showGarage) setView('overview'); }, [showGarage]);
 function content(){

	if (showGarage) return <ProfileOverview workspace={workspace} onNavigate={navigate} />;
	if (view === 'data') return <ProfileDataForm workspace={workspace} onBack={back} />;
	if (view === 'connections') return <DriverConnections workspace={workspace} onBack={back} />;
	if (view === 'achievements')
		return (
			<DetailShell title="Minhas conquistas" subtitle="Veja o que falta para ganhar a próxima medalha." onBack={back}>
				<DriverAchievements />
			</DetailShell>
		);
	if (view === 'referrals')
		return (
			<DetailShell title="Minhas indicações" subtitle="Convide amigos e acompanhe o status de cada indicação." onBack={back}>
				<DriverReferrals workspace={workspace} />
			</DetailShell>
		);
	return <ProfileOverview workspace={workspace} onNavigate={navigate} />;
 }
 const help = <nav className={'flex flex-wrap gap-x-6 py-3 text-sm font-semibold'+(showGarage||view==='overview'?' px-6':'')} aria-label="Ajuda">{[['/duvidas#conta','Dúvidas'],['/privacidade','Privacidade'],['/termos','Termos de uso']].map(([to,label])=><Link key={to} to={to} className="flex min-h-11 items-center underline underline-offset-4">{label}</Link>)}</nav>;
 if(showGarage || view==="overview")return <>{content()}{help}</>;
 return <div className="account-space"><nav aria-label="Meu perfil"><select aria-label="Ir para outra área do perfil" value={view} onChange={e=>navigate(e.target.value as ProfileView)}>{pages.map(([key,title])=><option key={key} value={key}>{title}</option>)}</select>{pages.map(([key,title])=><button key={key} aria-current={view===key?"page":undefined} onClick={()=>navigate(key)}>{title}</button>)}</nav>{content()}{help}</div>;
}
