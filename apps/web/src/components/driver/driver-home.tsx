import { RewardsCard } from './reward-cards';
import { Zap, Gift, ArrowRight, Repeat2, Flag, Check, Wallet, UserRoundPlus } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { MapPreview } from '@/components/driver/map-preview';
import { number, date, money } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';

export function DriverHome({
	workspace,
	onTab,
	onJoin,
	busy,
}: {
	workspace: WorkspaceData;
	onTab: (v: string) => void;
	onJoin: (id: string) => void;
	busy: boolean;
}) {
	const r = workspace.records;
	const general = r.wallets
		.filter((w) => w.scope === 'general')
		.reduce((t, w) => t + Number(w.balance || 0), 0);
	const enrolledGeneral = r.wallets.some((w) => w.scope === 'general');
	const own = r.wallets.filter((w) => w.scope === 'operator');
	const valid = r.sessions.filter((s) => s.status === 'confirmed');
	const ownDrivers = r.drivers.filter((d) => d.user === workspace.user?.id);
	const referrals = r.referrals.filter((x) => ownDrivers.some((d) => d.id === x.referrer));
	const activeCampaigns = r.campaigns.filter(
		(c) =>
			c.status === 'active' &&
			(!c.starts || new Date(c.starts).getTime() <= workspace.now) &&
			(!c.ends || new Date(c.ends).getTime() >= workspace.now),
	);

	const indicators = [
		{ label: 'Recargas confirmadas', value: number(valid.length), destination: 'mapa', icon: Repeat2 },
		{
			label: 'Carteiras de operadores',
			value: number(own.length),
			destination: 'carteiras',
			icon: Wallet,
		},
		{
			label: 'Indicações',
			value: number(referrals.length),
			destination: 'indicacoes',
			icon: UserRoundPlus,
		},
		{
			label: 'Campanhas disponíveis',
			value: number(activeCampaigns.length),
			destination: 'programas',
			icon: Gift,
		},
	];

	return (
		<div className="driver-home">
			<div className="home-grid">
				<MapPreview onOpen={() => onTab('mapa')} />
				<div className="home-summary">
					<RewardsCard className="home-rewards">
						<p>Saldo da carteira geral</p>
						<strong>
							{number(general)} <small>pontos</small>
						</strong>
						{!enrolledGeneral && <p>Ganhe pontos com recargas de todas as operadoras.</p>}
						<button className="rewards-action" onClick={() => onTab('carteiras')}>
							{enrolledGeneral ? 'Ver carteiras' : 'Participar'} <ArrowRight size={17} />
						</button>
					</RewardsCard>
					<section className="activity-ledger panel">
						<h2 className="section-title">Sua atividade</h2>
						{indicators.map(({ label, value, destination, icon: Icon }) => (
							<button key={label} onClick={() => onTab(destination)} aria-label={label + ' · ' + value}>
								<Icon size={17} />
								<span>{label}</span>
								<strong>{value}</strong>
								<ArrowRight size={15} />
							</button>
						))}
					</section>
				</div>
			</div>

			<div className="dashboard-bottom mt-6">
				<div>
					<div className="mb-4 flex items-center justify-between">
						<h2 className="section-title">Campanhas para você</h2>
						<span className="text-[10px] text-muted-foreground">
							{activeCampaigns.length} disponíveis
						</span>
					</div>
					{activeCampaigns.length ? (
						<div className="grid gap-4 sm:grid-cols-2">
							{activeCampaigns.map((c) => {
								const joined = r.participations.find((p) => p.campaign === c.id);
								return (
									<article key={c.id} className="panel p-5">
										<span className="badge badge-green">{number(c.reward_points)} pontos extras</span>
										<h3 className="mt-4 text-base font-extrabold tracking-tight">{c.name}</h3>
										<p className="mt-2 text-xs leading-relaxed text-muted-foreground">
											{c.description || 'Participe e ganhe benefícios após uma recarga elegível.'}
										</p>
										<p className="mt-3 text-[10px] text-muted-foreground">
											{c.ends ? `Até ${date(c.ends)}` : 'Confira as condições do operador'} · Carteira do
											operador
										</p>
										{c.eligibility && (
											<p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
												{c.eligibility}
											</p>
										)}
										<button
											className={`btn mt-4 w-full ${joined ? '' : 'btn-primary'}`}
											disabled={busy || !!joined}
											onClick={() => onJoin(c.id)}
										>
											{joined ? (
												<>
													<Check size={14} />
													{joined.status === 'converted' ? 'Benefício concedido' : 'Participando'}
												</>
											) : (
												'Quero participar'
											)}
										</button>
									</article>
								);
							})}
						</div>
					) : (
						<section className="panel">
							<EmptyState
								title="Nenhuma campanha ativa"
								description="As campanhas dos operadores participantes aparecerão aqui quando estiverem ativas."
							/>
						</section>
					)}
				</div>

				<section className="panel">
					<div className="panel-head">
						<h2 className="section-title">Minhas recargas</h2>
					</div>
					{r.sessions.length ? (
						<div className="divide-y">
							{r.sessions.slice(0, 6).map((s) => (
								<div className="flex items-center gap-3 p-4" key={s.id}>
									<span className="icon-box">
										<Zap size={17} />
									</span>
									<div className="flex-1">
										<strong className="text-xs">{date(s.occurred)}</strong>
										<p className="mt-1 text-[10px] text-muted-foreground">
											{number(s.kwh)} kWh · {s.status === 'confirmed' ? 'Confirmada' : 'Cancelada'}
										</p>
									</div>
									<strong className="text-xs">{money(s.amount)}</strong>
								</div>
							))}
						</div>
					) : (
						<EmptyState
							title="Nenhuma recarga registrada"
							description="Suas recargas aparecem aqui quando a operadora confirmar os dados."
						/>
					)}
				</section>
			</div>

			{r.missions.length > 0 && (
				<section className="mt-6">
					<h2 className="section-title mb-4">Missões e desafios</h2>
					<div className="grid gap-4 sm:grid-cols-2">
						{r.missions
							.filter((m) => m.status === 'active')
							.map((m) => {
								const count = valid.filter((s) => s.company === m.company).length;
								return (
									<div key={m.id} className="panel p-5">
										<div className="flex justify-between">
											<Flag size={18} className="text-[#789529]" />
											<span className="badge badge-green">+{m.points} pts</span>
										</div>
										<h3 className="mt-3 font-extrabold">{m.name}</h3>
										<p className="mt-2 text-xs text-muted-foreground">{m.description}</p>
										<div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
											<div
												className="h-full bg-primary"
												style={{
													width: `${Math.min(100, m.target_sessions ? (count / m.target_sessions) * 100 : 0)}%`,
												}}
											/>
										</div>
										<p className="mt-2 text-[10px] text-muted-foreground">
											{Math.min(count, m.target_sessions)} de {m.target_sessions} recargas · bônus único
										</p>
									</div>
								);
							})}
					</div>
				</section>
			)}
		</div>
	);
}
