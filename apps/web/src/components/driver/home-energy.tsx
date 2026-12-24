import { useState } from 'react';
import { ArrowRight, Gift, Trophy, Zap } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { money, number, type EvRecord } from '@/lib/ev';

const zone = 'America/Sao_Paulo';
const short = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: zone });
const tick = (v: string) => short.format(new Date(v)).replace(' de ', ' ').replace('.', '');
const stamp = (v: string) => new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: zone });
const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const ahead = [
	[Zap, 'Seus kWh aparecem aqui', 'Data, energia e valor de cada recarga'],
	[Gift, 'Os pontos viram benefícios', 'Você troca por ofertas nos comércios parceiros'],
	[Trophy, 'Você entra no ranking', 'Compare suas recargas com as de outros motoristas'],
] as const;

export function HomeEnergy({ programs, charges }: { programs: EvRecord[]; charges: EvRecord[] }) {
	const [selected, setSelected] = useState('');
	const [hover, setHover] = useState('');
	if (!charges.length)
		return (
			<section className="home-energy">
				<header><h2>Depois da primeira recarga</h2></header>
				{ahead.map(([Icon, title, text]) => (
					<div className="home-row" key={title}>
						<span className="network-mark home-ahead" aria-hidden="true"><Icon size={19} /></span>
						<span><b>{title}</b><small>{text}</small></span>
					</div>
				))}
			</section>
		);

	const latest = [...charges].sort((a, b) => Date.parse(b.occurred) - Date.parse(a.occurred));
	const recent = latest.slice(0, 12).reverse();
	const energy = latest.reduce((sum, s) => sum + Number(s.kwh), 0);
	const total = latest.reduce((sum, s) => sum + Number(s.amount), 0);
	const active = recent.find((s) => s.id === (hover || selected)) ?? latest[0];
	const max = Math.max(1, ...recent.map((s) => s.kwh));
	const times = Array<number>(7).fill(0);
	for (const s of latest) times[new Date(s.occurred).getDay()]++;
	const days = weekdays.filter((_, i) => times[i] === Math.max(...times));
	const name = (s: EvRecord) => programs.find((p) => p.company === s.company && p.scope === 'operator')?.name || 'Operadora';
	return (
		<section className="home-energy charge-summary">
			<header>
				<h2>Sua energia</h2>
				<Dialog>
					<DialogTrigger className="home-link">Ver histórico <ArrowRight size={18} aria-hidden="true" /></DialogTrigger>
					<DialogContent className="charge-detail">
						<DialogTitle>Recargas confirmadas</DialogTitle>
						<DialogDescription>{latest.length} {latest.length === 1 ? 'recarga' : 'recargas'} · {number(energy)} kWh · {money(total)}</DialogDescription>
						<dl className="charge-averages">
							<div><dt>Média de energia</dt><dd>{number(energy / latest.length)} kWh</dd></div>
							<div><dt>Gasto médio</dt><dd>{money(total / latest.length)}</dd></div>
							<div><dt>{days.length === 1 ? 'Dia mais frequente' : 'Dias mais frequentes'}</dt><dd>{days.length === 7 ? 'Todos os dias' : days.join(', ')}</dd></div>
						</dl>
						<ol>
							{latest.map((s) => (
								<li key={s.id}>
									<span>{name(s)}<small>{stamp(s.occurred)}</small></span>
									<strong>{number(s.kwh)} kWh<small>{money(s.amount)}</small></strong>
								</li>
							))}
						</ol>
					</DialogContent>
				</Dialog>
			</header>
			<div className="charge-now" aria-live="polite">
				<strong>{number(active.kwh)} <small>kWh</small></strong>
				<p><b>{active.id === latest[0].id ? 'Última recarga' : 'Recarga'}</b> em {stamp(active.occurred)}, {money(active.amount)}<br />{number(energy)} kWh em {latest.length} {latest.length === 1 ? 'recarga' : 'recargas'} no total</p>
			</div>
			<div className="charge-bars" role="group" aria-label={'Energia por recarga, ' + recent.length + ' mais recentes'} data-many={recent.length > 6 || undefined} onMouseLeave={() => setHover('')}>
				{recent.map((s) => (
					<button
						key={s.id}
						aria-label={stamp(s.occurred) + ' · ' + number(s.kwh) + ' kWh · ' + money(s.amount)}
						aria-current={s.id === latest[0].id ? 'true' : undefined}
						aria-pressed={s.id === active.id}
						onMouseEnter={() => setHover(s.id)}
						onClick={() => setSelected(s.id)}
						onFocus={() => {
							setHover('');
							setSelected(s.id);
						}}
					>
						<span style={{ height: Math.max(3, (100 * s.kwh) / max) + '%' }} />
						<small aria-hidden="true">{tick(s.occurred)}</small>
					</button>
				))}
			</div>
		</section>
	);
}
