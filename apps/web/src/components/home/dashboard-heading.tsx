import { Link } from 'react-router';
import { ArrowDownToLine, CalendarDays, Plus } from 'lucide-react';

export function DashboardHeading({ guest, days, onDays, onExport, company }: { guest: boolean; days: number; onDays: (v: number) => void; onExport: () => void; company?: string | null }) {
	return (
		<>
			<div className="hub-head-row">
				<div className="hub-greeting">
					{company && <p className="hub-company">{company}</p>}
					<h1 className="duo">Quem <em>voltou à sua rede?</em></h1>
					<p>Acompanhe as recargas, os pontos e as campanhas no período selecionado.</p>
				</div>
				<div className="hub-head-actions">
					<label className="dashboard-period">
						<CalendarDays size={16} aria-hidden="true" />
						<select aria-label="Período dos indicadores" className="bg-transparent text-[11px] outline-none" value={days} onChange={(e) => onDays(Number(e.target.value))}>
							<option value={30}>Últimos 30 dias</option>
							<option value={90}>Últimos 90 dias</option>
							<option value={365}>Últimos 12 meses</option>
						</select>
					</label>
					<button className="btn" onClick={onExport}><ArrowDownToLine size={14} /> Exportar</button>
					<Link className="btn" to="/app/campanhas"><Plus size={15} /> Nova campanha</Link>
				</div>
			</div>
			{guest && (
				<div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-secondary px-5 py-3.5">
					<div className="flex items-center gap-3">
						<div>
							<p className="text-xs font-bold">Um espaço pronto para os seus dados.</p>
							<p className="mt-1 text-[10px] text-muted-foreground">Nenhum dado demonstrativo. Entre na sua conta para cadastrar motoristas e iniciar o piloto.</p>
						</div>
					</div>
					<Link to="/login" className="btn btn-primary !text-[11px]">Acessar minha empresa</Link>
				</div>
			)}
		</>
	);
}
