import { Clock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { AppShell } from '@/components/app-shell';
import type { WorkspaceData } from '@/lib/workspace-data';

export function PendingApproval({ workspace }: { workspace: WorkspaceData }) {
	const suspended=workspace.company?.status==='suspended';
	return (
		<AppShell company={workspace.company}>
			<div className="panel mx-auto max-w-xl p-10 text-center">
				<span className="icon-box mx-auto mb-5 !h-14 !w-14 !rounded-2xl bg-accent text-accent-foreground">
					<Clock size={26} />
				</span>
				<h1 className={suspended ? 'text-2xl font-extrabold tracking-tight' : 'duo text-3xl'}>
					{suspended ? 'Acesso da operadora suspenso' : <>Sua rede está <em>em análise.</em></>}
				</h1>
				<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
					{suspended ? 'Entre em contato com a gestão do Flashub para revisar o acesso desta empresa.' : <>Recebemos a solicitação de cadastro de{' '}
					<strong className="text-foreground">{workspace.company?.name}</strong>.
					Nossa administração está validando as informações. Assim que o acesso
					for liberado, o responsável receberá a confirmação no e-mail cadastrado
					e este painel ficará disponível.</> }
				</p>
				<div className="mt-6 flex items-center justify-center gap-2 text-[10px] font-semibold text-muted-foreground">
					<ShieldCheck size={14} className="text-primary" />
					{suspended ? 'Operações da rede pausadas' : 'Validação de documentação e dados da empresa em andamento'}
				</div>
				<Link to="/login" className="btn mt-7">
					Voltar para o início
				</Link>
			</div>
		</AppShell>
	);
}
