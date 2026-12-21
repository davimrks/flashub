import { ArrowUpRight, Zap } from 'lucide-react';
import { Dialog, DialogTrigger, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { money, number, type EvRecord } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { NetworkMark } from './benefit-stations';
import { operatorColor } from './reward-cards';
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
						<div className="charge-bars" aria-hidden="true">
							{recent.map((s) => (
								<span
									key={s.id}
									title={stamp(s.occurred) + ' · ' + number(s.kwh) + ' kWh'}
									style={{ height: (100 * s.kwh) / max + '%' }}
								/>
							))}
						</div>
						<small>
							{recent.length === 1
								? 'Energia da última recarga'
								: 'Energia por recarga · ' + recent.length + ' mais recentes'}
						</small>
						<p>
							Última em {stamp(latest[0].occurred)} · {number(latest[0].kwh)} kWh
						</p>
					</>
				) : (
					<p>A primeira recarga confirmada aparecerá aqui.</p>
				)}
			</section>
		</div>
	);
}
