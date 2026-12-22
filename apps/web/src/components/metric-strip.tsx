import type { LucideIcon } from 'lucide-react';
import { number } from '@/lib/ev';
import './metric-strip.css';

type Metric = {
	label: string;
	value: number;
	detail?: string;
	icon: LucideIcon;
};

export function MetricStrip({ metrics, label }: { metrics: Metric[]; label: string }) {
	return (
		<dl className="metric-strip" aria-label={label}>
			{metrics.map(({ label, value, detail, icon: Icon }) => (
				<div className="metric-cell" key={label}>
					<dt><Icon size={16} aria-hidden="true" /> {label}</dt>
					<dd>{number(value)}</dd>
					{detail && <dd className="metric-detail">{detail}</dd>}
				</div>
			))}
		</dl>
	);
}
