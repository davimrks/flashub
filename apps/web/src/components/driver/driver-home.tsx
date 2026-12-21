import { RewardsCard } from './reward-cards';
import { Gift, ArrowRight, Repeat2, Flag, Check, Wallet, UserRoundPlus } from 'lucide-react';
import { HomeActivity } from './home-activity';
import { MapPreview } from '@/components/driver/map-preview';
import { number, date } from '@/lib/ev';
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
	const memberships = new Set(r.wallets.map((w) => w.program));
	const programs = r.programs
		.filter((p) => p.status === 'active')
		.sort(
			(a, b) =>
				Number(b.scope === 'general') - Number(a.scope === 'general') ||
				Number(memberships.has(b.id)) - Number(memberships.has(a.id)) ||
				(a.name || '').localeCompare(b.name || '', 'pt-BR'),
		);
	const ownDrivers = r.drivers.filter((d) => d.user === workspace.user?.id);
	const mine = new Set(ownDrivers.map((d) => d.id));
	const valid = r.sessions.filter((s) => s.status === 'confirmed' && mine.has(s.driver));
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
			destination: 'programas',
			icon: Wallet,
		},
		{
			label: 'Indicações',
			value: number(referrals.length),
			destination: 'indicacoes',
			icon: UserRoundPlus,
		},
		{
			label: 'Programas disponíveis',
			value: number(programs.length),
			destination: 'programas',
			icon: Gift,
		},
	];

	return (
		<div className="driver-home">
			<header className="home-intro">
				<h1>Olá, {workspace.user?.name?.trim().split(' ')[0] || 'motorista'}</h1>
				<button onClick={() => onTab('beneficios')}>
					<Gift size={18} /> Explorar benefícios <ArrowRight size={16} />
				</button>
			</header>
			<div className="home-grid">
				<MapPreview onOpen={() => onTab('mapa')} />
				<div className="home-summary">
					<RewardsCard className="home-rewards">
						<p>Saldo da carteira geral</p>
						<strong>
							{number(general)} <small>pontos</small>
						</strong>
						{!enrolledGeneral && <p>Ganhe pontos com recargas de todas as operadoras.</p>}
						<button className="rewards-action" onClick={() => onTab('programas')}>
							{enrolledGeneral ? 'Ver programas' : 'Participar'} <ArrowRight size={17} />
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

			<HomeActivity records={r} programs={programs} valid={valid} open={() => onTab('programas')} />
			{activeCampaigns.length > 0 && (
				<section className="mt-6">
					<h2 className="section-title mb-4">Bônus por tempo limitado</h2>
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
										<p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">{c.eligibility}</p>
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
				</section>
			)}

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
