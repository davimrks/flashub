import { RewardsCard, NetworkMark, networkTint } from './reward-cards';
import { useState } from 'react';
import { Link, useRevalidator } from 'react-router';
import { Gift, Check, ArrowRight, Plug, Sparkles, Search, ChevronRight } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';

import { evAction, errorText, number } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';

export function DriverPrograms({
	workspace,
	onConnect,
}: {
	workspace: WorkspaceData;
	onConnect: () => void;
}) {
	const r = workspace.records;
	const revalidator = useRevalidator();
	const [busy, setBusy] = useState('');
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');

	const general = r.programs.find((p) => p.scope === 'general' && p.status === 'active');
	const operatorPrograms = r.programs.filter((p) => p.scope === 'operator' && p.status === 'active');
	const generalWallet = r.wallets.find((w) => w.scope === 'general');
	const enrolled = !!generalWallet;
	const generalBalance = r.wallets
		.filter((w) => w.scope === 'general')
		.reduce((t, w) => t + Number(w.balance || 0), 0);

	const [query, setQuery] = useState('');
	const [mine, setMine] = useState(false);
	const byProgram = new Map(
		r.wallets.filter((w) => w.user === workspace.user?.id).map((w) => [w.program, w]),
	);
	const normalize = (s: string) =>
		s
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.trim();
	const visiblePrograms = operatorPrograms
		.filter(
			(p) =>
				operatorPrograms.length <= 4 ||
				((!mine || byProgram.has(p.id)) && normalize(p.name || '').includes(normalize(query))),
		)
		.sort(
			(a, b) =>
				Number(byProgram.has(b.id)) - Number(byProgram.has(a.id)) ||
				(a.name || '').localeCompare(b.name || '', 'pt-BR'),
		);
	async function joinGeneral() {
		if (!general) return;
		setBusy('general');
		setError('');
		setNotice('');
		try {
			await evAction('program_join', { program: general.id });
			setNotice(
				'Você está participando do Flashub Rewards! Suas próximas recargas elegíveis pontuarão automaticamente.',
			);
			revalidator.revalidate();
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}

	async function joinOperator(programId: string) {
		setBusy(programId);
		setError('');
		setNotice('');
		try {
			await evAction('program_join', { program: programId });
			setNotice('Vínculo criado! Você agora participa deste programa do operador.');
			revalidator.revalidate();
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}

	return (
		<>
			<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
				<h1 className="page-title">Programas</h1>
				<Link className="btn" to="/motorista?aba=beneficios">
					<Gift size={16} />
					Explorar benefícios
					<ArrowRight size={16} />
				</Link>
			</div>

			{error && <p className="error-box mb-4">{error}</p>}
			{notice && (
				<p className="success-box mb-4" role="status">
					{notice}
				</p>
			)}

			{general && (
				<RewardsCard className="program-rewards">
					<div className="program-overview">
						<div>
							<span>Saldo geral</span>
							<strong>
								{number(generalBalance)} <small>{generalBalance === 1 ? 'ponto' : 'pontos'}</small>
							</strong>
						</div>
						<div>
							<span>A cada kWh</span>
							<b>
								{number(general.points_per_kwh)}{' '}
								{Number(general.points_per_kwh) === 1 ? 'ponto' : 'pontos'}
							</b>
						</div>
						<div>
							<span>Validade</span>
							<b>{general.validity_days ? general.validity_days + ' dias' : 'Sem expiração'}</b>
						</div>
					</div>
					<footer>
						<p>
							{enrolled
								? 'Suas recargas nas redes participantes somam pontos aqui.'
								: 'Ganhe pontos nas redes participantes com uma única adesão.'}
						</p>
						{enrolled ? (
							<span>
								<Check size={18} />
								Participando
							</span>
						) : (
							<button className="rewards-action" disabled={!!busy} onClick={joinGeneral}>
								{busy === 'general' ? 'Participando…' : 'Participar'}
								<ArrowRight size={16} />
							</button>
						)}
					</footer>
				</RewardsCard>
			)}

			<section className="program-directory">
				<header>
					<h2>
						Programas por operadora <small>{operatorPrograms.length}</small>
					</h2>
					{operatorPrograms.some((p) => !byProgram.has(p.id)) && (
						<button className="connection-link" onClick={onConnect}>
							<Plug size={16} />
							Minhas conexões
						</button>
					)}
				</header>
				{operatorPrograms.length > 4 && (
					<div className="program-search">
						<label>
							<Search size={18} />
							<input
								aria-label="Buscar programa ou operadora"
								placeholder="Buscar programa ou operadora"
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
							/>
						</label>
						<button aria-pressed={mine} onClick={() => setMine(!mine)}>
							{mine && <Check size={15} />}Só os meus
						</button>
					</div>
				)}
				{operatorPrograms.length === 0 ? (
					<EmptyState
						title="Nenhum programa disponível"
						description="Os programas das operadoras aparecerão aqui quando estiverem ativos."
					/>
				) : visiblePrograms.length === 0 ? (
					<button
						className="connection-link"
						onClick={() => {
							setMine(false);
							setQuery('');
						}}
					>
						Nenhum resultado. Limpar filtros
					</button>
				) : (
					<div className="program-list">
						{visiblePrograms.map((p) => {
							const wallet = byProgram.get(p.id);
							const name = p.name || 'Programa da operadora';
							return (
								<article className="network-program" data-tint={networkTint(name)} key={p.id}>
									<NetworkMark name={name} />
									<div className="program-identity">
										<h3>{name}</h3>
										<span>
											{number(p.points_per_kwh)} {Number(p.points_per_kwh) === 1 ? 'pt' : 'pts'}/kWh ·{' '}
											{p.validity_days ? p.validity_days + ' dias de validade' : 'Sem expiração'}
										</span>
									</div>
									<footer>
										{wallet ? (
											<>
												<span>
													<Check size={15} />
													Participando
												</span>
												<strong>{number(wallet.balance)} pts</strong>
											</>
										) : (
											<span>Disponível</span>
										)}
										{wallet ? (
											<button aria-label={'Ver conexões de ' + name} onClick={onConnect}>
												Conexões
												<ChevronRight size={16} />
											</button>
										) : (
											<button disabled={!!busy} onClick={() => joinOperator(p.id)}>
												{busy === p.id ? 'Vinculando…' : 'Participar'}
												<ArrowRight size={16} />
											</button>
										)}
									</footer>
								</article>
							);
						})}
					</div>
				)}
			</section>
			{/* ===== Campaigns reminder ===== */}
			{r.campaigns.filter((c) => c.status === 'active').length > 0 && (
				<section className="panel mt-6 p-5">
					<div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
						<Sparkles size={14} /> Campanhas ativas
					</div>
					<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
						Veja no Início as campanhas que oferecem pontos extras por tempo limitado.
					</p>
				</section>
			)}
		</>
	);
}
