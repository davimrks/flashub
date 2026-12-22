import { UsersRound, Repeat2, Megaphone, Coins } from 'lucide-react';
import { number } from '@/lib/ev';
import type { metrics } from '@/lib/ev';
import { MetricStrip } from '@/components/metric-strip';

type Metrics = ReturnType<typeof metrics>;

export function MetricCards({ data }: { data: Metrics }) {
	const cards = [
		{ label: 'Motoristas cadastrados', value: data.total, detail: `${number(data.newClients)} novos no período`, icon: UsersRound },
		{ label: 'Clientes recorrentes', value: data.recurring, detail: '2 ou mais recargas · ativos', icon: Repeat2 },
		{ label: 'Campanhas ativas', value: data.active, icon: Megaphone },
		{ label: 'Pontos distribuídos', value: data.distributed, detail: 'Concessões no período', icon: Coins },
	];
	return <MetricStrip label="Indicadores da operadora" metrics={cards} />;
}
