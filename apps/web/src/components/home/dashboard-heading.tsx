import { Link } from 'react-router';
import { ArrowDownToLine, CalendarDays, Plus } from 'lucide-react';

export function DashboardHeading({ guest, days, onDays, onExport, name, company }: { guest: boolean; days: number; onDays: (v: number) => void; onExport: () => void; name?: string; company?: string | null }) {
	const first = name?.split(' ')[0];
	return (
		<>
			<div className="hub-head-row">
				<div className="hub-greeting">
					<span className="eyebrow">PAINEL DO OPERADOR</span>
					<h1>{first ? `Olá, ${first}` : 'Visão geral'}<span className="text-[#85a327]">.</span></h1>
					<p>{company ? `Confira as recargas, os pontos e as campanhas de ${company}.` : 'Escolha um período para consultar os resultados da rede.'}</p>
				</div>
				<div className="hub-head-actions">
					<label className="btn !py-2">
						<CalendarDays size={14} />
						<select aria-label="Período dos indicadores" className="bg-transparent text-[11px] outline-none" value={days} onChange={(e) => onDays(Number(e.target.value))}>
							<option value={30}>Últimos 30 dias</option>
							<option value={90}>Últimos 90 dias</option>
							<option value={365}>Últimos 12 meses</option>
						</select>
					</label>
					<button className="btn" onClick={onExport}><ArrowDownToLine size={14} /> Exportar</button>
					<Link className="btn btn-primary" to="/app/campanhas"><Plus size={15} /> Nova campanha</Link>
				</div>
			</div>
			{guest && (
				<div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#dce6c9] bg-[#f0f5e7] px-5 py-3.5">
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
