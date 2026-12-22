import { useState } from 'react';
import { Link } from 'react-router';
import { UsersRound, Megaphone, Gift, MapPin, FileUp, Sparkles, Zap, ArrowUpRight, ArrowRight } from 'lucide-react';
import { DashboardHeading } from '@/components/home/dashboard-heading';
import { MetricCards } from '@/components/home/metric-cards';
import { CustomerCharts } from '@/components/home/customer-charts';
import { CampaignResults } from '@/components/home/campaign-results';
import { metrics, number, date, money } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';

const QUICK = [
	{ to: '/app/crm', icon: UsersRound, title: 'CRM de motoristas', desc: 'Cadastre e segmente sua base' },
	{ to: '/app/campanhas', icon: Megaphone, title: 'Campanhas', desc: 'Ações de aquisição e fidelização' },
	{ to: '/app/fidelidade', icon: Gift, title: 'Fidelidade', desc: 'Programas e recompensas' },
	{ to: '/app/unidades', icon: MapPin, title: 'Unidades', desc: 'Pontos de recarga' },
	{ to: '/app/importacao', icon: FileUp, title: 'Importar recargas', desc: 'CSV de sessões' },
	{ to: '/app/copilot', icon: Sparkles, title: 'Flashub Copilot', desc: 'Inteligência artificial' },
];

export function Dashboard({ workspace, guest = false }: { workspace: WorkspaceData; guest?: boolean }) {
	const [days, setDays] = useState(() => {
		if (typeof window === 'undefined') return 30;
		const saved = Number(sessionStorage.getItem('fm-days'));
		return [30,90,365].includes(saved) ? saved : 30;
	});
	const r = workspace.records;
	const data = metrics(r.drivers, r.sessions, r.campaigns, r.points, r.redemptions, workspace.now, days);
	const recentSessions = [...r.sessions].sort((a, b) => b.occurred.localeCompare(a.occurred)).slice(0, 5);
	const activeCampaigns = r.campaigns.filter((c) => c.status === 'active');
	const next = !r.units.length
		? { title: 'Cadastre a primeira unidade', description: 'Vincule as recargas ao ponto onde elas aconteceram.', to: '/app/unidades', action: 'Ver unidades' }
		: !r.sessions.length
			? { title: 'Importe as primeiras recargas', description: 'Confira os registros antes de confirmar o lote.', to: '/app/importacao', action: 'Importar recargas' }
			: { title: data.inactive ? `${number(data.inactive)} motoristas inativos` : 'Confira a atividade da rede', description: data.inactive ? 'Consulte o histórico no CRM para acompanhar esses motoristas.' : 'Veja quem recarregou e quando foi a última visita.', to: '/app/crm', action: 'Abrir CRM' };

	function exportReport() {
		const rows = [['Indicador', 'Valor'], ['Motoristas', data.total], ['Novos clientes', data.newClients], ['Recorrentes', data.recurring], ['Inativos', data.inactive], ['Reativados', data.reactivated], ['Campanhas ativas', data.active], ['Pontos distribuídos', data.distributed], ['Resgates', data.redeemed], ['Custo incentivos', data.cost], ['Receita associada', data.revenue]];
		const blob = new Blob(['\ufeff' + rows.map((row) => row.join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'flashub-indicators.csv';
		a.click();
		URL.revokeObjectURL(url);
	}

	return (
		<>
			<DashboardHeading guest={guest} days={days} onDays={value=>{setDays(value);sessionStorage.setItem('fm-days',String(value))}} onExport={exportReport} company={workspace.company?.name} />
			{workspace.error && <div className="error-box mb-5">{workspace.error}</div>}
			<section className="dashboard-next" aria-labelledby="dashboard-next-title">
				<div>
					<h2 id="dashboard-next-title">{next.title}</h2>
					<p>{next.description}</p>
				</div>
				<Link className="btn btn-primary" to={next.to}>{next.action} <ArrowRight size={16} aria-hidden="true" /></Link>
			</section>
			<MetricCards data={data} />

			<div className="dashboard-bottom mb-6">
				<section className="panel">
					<div className="panel-head">
						<h2 className="section-title">Atividade recente</h2>
						<Link to="/app/crm" className="flex items-center gap-1 text-[10px] font-bold text-muted-foreground">Ver tudo <ArrowUpRight size={13} /></Link>
					</div>
					{recentSessions.length ? (
						<div className="px-5 pb-4">
							{recentSessions.map((s) => (
								<div className="hub-activity-item" key={s.id}>
									<span className="hub-activity-dot"><Zap size={16} /></span>
									<div className="hub-activity-main">
										<strong>{date(s.occurred)}</strong>
										<small>{number(s.kwh)} kWh · {money(s.amount)} · {s.status === 'confirmed' ? 'Confirmada' : 'Cancelada'}</small>
									</div>
									<span className="hub-activity-meta">{s.status === 'confirmed' ? 'Recarga' : 'Estornada'}</span>
								</div>
							))}
						</div>
					) : (
						<div className="empty">
							<span className="icon-box"><Zap size={20} /></span>
							<h3>Sem recargas recentes</h3>
							<p>As recargas importadas aparecerão aqui assim que forem confirmadas.</p>
						</div>
					)}
					{activeCampaigns.length > 0 && (
						<div className="border-t border-border px-5 py-4">
							<p className="eyebrow mb-3">Campanhas ativas</p>
							{activeCampaigns.slice(0, 3).map((c) => (
								<Link to="/app/campanhas" key={c.id} className="hub-activity-item">
									<span className="hub-activity-dot"><Megaphone size={16} /></span>
									<div className="hub-activity-main">
										<strong>{c.name}</strong>
										<small>{c.audience || 'Público participante'}</small>
									</div>
									<ArrowRight size={14} className="text-muted-foreground" />
								</Link>
							))}
						</div>
					)}
				</section>

				<section className="panel">
					<div className="panel-head"><h2 className="section-title">Acesso rápido</h2></div>
					<div className="grid grid-cols-2 gap-2.5 p-4">
						{QUICK.map((q) => (
							<Link to={guest ? '/login' : q.to} key={q.to} className="hub-quick-card !min-h-0 !p-3.5">
								<span className="hub-quick-icon"><q.icon size={17} strokeWidth={1.7} /></span>
								<h3 className="!text-[12px]">{q.title}</h3>
								<p className="!text-[10px]">{q.desc}</p>
							</Link>
						))}
					</div>
				</section>
			</div>

			<CustomerCharts data={data} drivers={r.drivers} now={workspace.now} days={days} />
			<CampaignResults campaigns={r.campaigns} participations={r.participations} data={data} />
		</>
	);
}
