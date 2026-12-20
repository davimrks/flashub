import { UsersRound, Repeat2, Megaphone, Coins } from 'lucide-react';
import { number } from '@/lib/ev';
import type { metrics } from '@/lib/ev';

type Metrics = ReturnType<typeof metrics>;

export function MetricCards({ data }: { data: Metrics }) {
	const cards = [
		{ label: 'Motoristas cadastrados', value: data.total, detail: `${number(data.newClients)} novos no período`, icon: UsersRound, accent: false },
		{ label: 'Clientes recorrentes', value: data.recurring, detail: '2 ou mais recargas · ativos', icon: Repeat2, accent: false },
		{ label: 'Campanhas ativas', value: data.active, detail: 'Campanhas em andamento', icon: Megaphone, accent: false },
		{ label: 'Pontos distribuídos', value: data.distributed, detail: 'Concessões no período', icon: Coins, accent: true },
	];
	return (
		<div className="stat-grid mb-6">
			{cards.map((c) => (
				<article className={`panel stat-card ${c.accent ? 'network-points' : ''}`} key={c.label}>
					<div className="flex items-center justify-between gap-2">
						<span className="text-[11px] font-semibold text-muted-foreground">{c.label}</span>
						<span className={`flex h-8 w-8 items-center justify-center rounded-lg ${c.accent ? 'bg-[#e6f2c8] text-[#708b29]' : 'bg-secondary/70 text-muted-foreground'}`}>
							<c.icon size={16} strokeWidth={1.7} />
						</span>
					</div>
					<div className="stat-value">{number(c.value)}</div>
					<div className="mt-3 text-[9px] text-muted-foreground">{c.detail}</div>
				</article>
			))}
		</div>
	);
}
