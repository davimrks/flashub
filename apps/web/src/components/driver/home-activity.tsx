import { useState } from 'react';
import { ArrowUpRight, Zap } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { money, number, type EvRecord } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { NetworkMark } from './benefit-stations';
import { CurrentLines, operatorColor } from './reward-cards';
import './home-activity.css';

export function HomeActivity({
	records,
	programs,
	valid,
	open,
}: {
	records: WorkspaceData['records'];
	programs: EvRecord[];
	valid: EvRecord[];
	open: () => void;
}) {
	const latest = [...valid].sort((a, b) => Date.parse(b.occurred) - Date.parse(a.occurred));
	const energy = latest.reduce((sum, s) => sum + Number(s.kwh), 0);
	const total = latest.reduce((sum, s) => sum + Number(s.amount), 0);
	const recent = latest.slice(0, 12).reverse();
	const [selected, setSelected] = useState('');
	const [hover, setHover] = useState('');
	const active = recent.find((s) => s.id === (hover || selected)) ?? latest[0];
	const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
	const frequencies = Array<number>(7).fill(0);
	for (const session of latest) frequencies[new Date(session.occurred).getDay()]++;
	const peak = Math.max(...frequencies);
	const days = weekdays.filter((_, i) => frequencies[i] === peak);
	const max = Math.max(1, ...recent.map((s) => s.kwh));
	const stamp = (value: string) =>
		new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
	const name = (s: EvRecord) =>
		records.programs.find((p) => p.company === s.company && p.scope === 'operator')?.name || 'Operadora';
	return (
		<div className="home-activity">
			<section className="panel">
				<header>
					<h2>Programas para você</h2>
					<button onClick={open}>
						Ver todos <ArrowUpRight size={16} />
					</button>
				</header>
				{programs.slice(0, 4).map((p) => {
					const brand = records.brands?.find((b) => b.company === p.company);
					const wallet = records.wallets.find((w) => w.program === p.id);
					return (
						<button key={p.id} className="home-program" onClick={open}>
							{p.scope === 'general' ? (
								<span className="home-bolt">
									<Zap fill="currentColor" size={20} />
								</span>
							) : (
								<NetworkMark
									name={p.name || 'Operadora'}
									id={brand?.id}
									logo={brand?.logo}
									color={operatorColor(brand?.color, p.name || '')}
								/>
							)}
							<span>
								<b>{p.name}</b>
								<small>
									{number(p.points_per_kwh)} {p.points_per_kwh === 1 ? 'ponto' : 'pontos'} por kWh
								</small>
							</span>
							<strong>{wallet ? number(wallet.balance) + ' pts' : 'Participar'}</strong>
						</button>
					);
				})}
				{!programs.length && <p>Nenhum programa ativo no momento.</p>}
			</section>
			<section className="panel charge-summary">
				<header>
					<h2>Minhas recargas</h2>
					{!!latest.length && (
						<Dialog>
							<DialogTrigger>
								Detalhes <ArrowUpRight size={16} />
							</DialogTrigger>
							<DialogContent className="charge-detail">
								<DialogTitle>Recargas confirmadas</DialogTitle>
								<DialogDescription>
									{latest.length} recargas · {number(energy)} kWh · {money(total)}
								</DialogDescription>
								<ol>
									{latest.map((s) => (
										<li key={s.id}>
											<span>
												{name(s)}
												<small>{stamp(s.occurred)}</small>
											</span>
											<strong>
												{number(s.kwh)} kWh<small>{money(s.amount)}</small>
											</strong>
										</li>
									))}
								</ol>
							</DialogContent>
						</Dialog>
					)}
				</header>
				{latest.length ? (
					<>
						<div className="charge-totals">
							<strong>
								{number(energy)} <small>kWh</small>
							</strong>
							<span>
								{latest.length} {latest.length === 1 ? 'confirmada' : 'confirmadas'} · {money(total)}
							</span>
						</div>
						<div className="charge-inspector reward-surface" data-general="true" aria-live="polite">
							<CurrentLines />
							<span>
								{active.id === latest[0].id ? 'Última recarga' : 'Recarga'}
								<small>{stamp(active.occurred)}</small>
							</span>
							<b>{number(active.kwh)} kWh</b>
							<b>{money(active.amount)}</b>
						</div>
						<div
							className="charge-bars"
							role="group"
							aria-label="Energia por recarga"
							onMouseLeave={() => setHover('')}
						>
							{recent.map((s) => (
								<button
									key={s.id}
									aria-label={stamp(s.occurred) + ' · ' + number(s.kwh) + ' kWh · ' + money(s.amount)}
									aria-current={s.id === latest[0].id ? "true" : undefined}
									aria-pressed={s.id === active.id}
									onMouseEnter={() => setHover(s.id)}
									onClick={() => setSelected(s.id)}
									onFocus={() => {
										setHover('');
										setSelected(s.id);
									}}
								>
									<span style={{ height: Math.max(3, (100 * s.kwh) / max) + '%' }} />
								</button>
							))}
						</div>
						<small>
							{recent.length === 1
								? 'Energia da última recarga'
								: 'Energia por recarga · ' + recent.length + ' mais recentes'}
						</small>
						<dl className="charge-averages">
							<div>
								<dt>Média de energia</dt>
								<dd>{number(energy / latest.length)} kWh</dd>
							</div>
							<div>
								<dt>Gasto médio</dt>
								<dd>{money(total / latest.length)}</dd>
							</div>
							<div>
								<dt>{days.length === 1 ? 'Dia mais frequente' : 'Dias mais frequentes'}</dt>
								<dd>{days.length === 7 ? 'Todos os dias' : days.join(' · ')}</dd>
								<small>
									{peak} {peak === 1 ? 'recarga' : 'recargas'}
									{days.length > 1 ? ' por dia' : ''}
								</small>
							</div>
						</dl>
					</>
				) : (
					<p>A primeira recarga confirmada aparecerá aqui.</p>
				)}
			</section>
		</div>
	);
}
