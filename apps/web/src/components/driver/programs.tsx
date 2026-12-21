import { useWalletLedger } from './wallets';
import { RewardsCard, OperatorCard } from './reward-cards';
import { useEffect, useRef, useState } from 'react';
import { Link, useRevalidator } from 'react-router';
import {
	Pin,
	ReceiptText,
	Gift,
	Check,
	ArrowRight,
	Plug,
	Sparkles,
	Search,
	ChevronRight,
} from 'lucide-react';
import { EmptyState } from '@/components/empty-state';

import { evAction, errorText, number } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';

export function DriverPrograms({
	initialWallet,
	workspace,
	onConnect,
}: {
	workspace: WorkspaceData;
	initialWallet: string;
	onConnect: () => void;
}) {
	const r = workspace.records;
	const { hidden, format, level, openLedger, selected, privacy, statement, accountName } = useWalletLedger(
		workspace,
		initialWallet,
	);
	const page = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (initialWallet === 'all') return;
		const frame = requestAnimationFrame(() => {
			const card = page.current?.querySelector<HTMLElement>(
				'.operator-card[data-selected="true"],[data-archived-target="true"]',
			);
			card?.scrollIntoView({ block: 'center', behavior: 'instant' });
		});
		return () => cancelAnimationFrame(frame);
	}, [initialWallet]);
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

	const archived = r.wallets.filter(
		(w) => w.scope === 'operator' && !operatorPrograms.some((p) => p.id === w.program),
	);
	const [query, setQuery] = useState('');
	const preference = 'flashub:programs:' + workspace.user?.id;
	const [order, setOrder] = useState(() => {
		try {
			return localStorage.getItem(preference + ':order') === 'name' ? 'name' : 'balance';
		} catch {
			return 'balance';
		}
	});
	const [pinned, setPinned] = useState<string[]>(() => {
		try {
			return (localStorage.getItem(preference) || '').split(',').filter(Boolean);
		} catch {
			return [];
		}
	});
	function pin(id: string) {
		const next = pinned.includes(id) ? pinned.filter((key) => key !== id) : [...pinned, id];
		setPinned(next);
		try {
			localStorage.setItem(preference, next.join(','));
		} catch {
			setNotice('Fixado apenas nesta sessão.');
		}
	}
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
				((!mine || byProgram.has(p.id)) &&
					normalize([p.name, r.brands?.find((b) => b.company === p.company)?.name].join(' ')).includes(
						normalize(query),
					)),
		)
		.sort(
			(a, b) =>
				Number(pinned.includes(b.id)) - Number(pinned.includes(a.id)) ||
				(order === 'balance'
					? (byProgram.get(b.id)?.balance || 0) - (byProgram.get(a.id)?.balance || 0)
					: 0) ||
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
		<div className="wallet-page" ref={page}>
			<div className="program-bar">
				<header className="wallet-heading">
					<h1 className="page-title">Programas</h1>
					{privacy}
				</header>
				<nav className="program-tools" aria-label="Atalhos dos programas">
          <button type="button" className="program-ledger-shortcut" onClick={() => openLedger(selected)}>
					<ReceiptText size={22} aria-hidden="true" />
					<span>
						<strong>Extrato de pontos</strong>
						<small>Entradas e saídas por carteira</small>
					</span>
					<ChevronRight size={19} aria-hidden="true" />
				</button>
          <Link to="/motorista?aba=beneficios">
            <Gift size={17} aria-hidden="true" />
            Benefícios
          </Link>
          <button type="button" onClick={onConnect}>
            <Plug size={17} aria-hidden="true" />
            Conexões
          </button>
        </nav>
			</div>
			{error && <p className="error-box mb-4">{error}</p>}
			{notice && (
				<p className="success-box mb-4" role="status">
					{notice}
				</p>
			)}

			{(general || enrolled) && (
				<RewardsCard className="program-rewards">
					<div className="program-overview">
						<div>
							<span>Saldo geral {generalWallet && level(generalWallet) && ' · ' + level(generalWallet)}</span>
							<strong>
								{format(generalBalance)} <small>{!hidden && generalBalance === 1 ? 'ponto' : 'pontos'}</small>
							</strong>
						</div>
						<div>
							<span>A cada kWh</span>
							<b>
								{general ? number(general.points_per_kwh) : '—'}{' '}
								{general && (Number(general.points_per_kwh) === 1 ? 'ponto' : 'pontos')}
							</b>
						</div>
						<div>
							<span>Validade</span>
							<b>
								{!general ? '—' : general.validity_days ? general.validity_days + ' dias' : 'Sem expiração'}
							</b>
						</div>
					</div>
					<footer>
						<p>
							{enrolled
								? 'Suas recargas nas redes participantes somam pontos aqui.'
								: 'Ganhe pontos nas redes participantes com uma única adesão.'}
						</p>
						{enrolled ? (
							<span className="program-joined">
								<Link to="/motorista?aba=beneficios&tipo=general">Ver benefícios</Link>
								<button
									className="rewards-action"
									onClick={() =>
										openLedger(
											r.wallets.filter((w) => w.scope === 'general').length === 1 ? generalWallet.id : 'all',
										)
									}
								>
									Ver extrato <ArrowRight size={16} />
								</button>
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

			<div className="wallet-desktop">
				<div className="wallet-stack">
					<section className="program-directory">
						<header>
							<h2>
								Programas por operadora <small>{operatorPrograms.length}</small>
							</h2>
							<label className="sort-programs">
								Ordenar por
								<select
									value={order}
									onChange={(e) => {
										setOrder(e.target.value);
										try {
											localStorage.setItem(preference + ':order', e.target.value);
										} catch {
											setNotice('Ordem alterada apenas nesta sessão.');
										}
									}}
								>
									<option value="balance">Maior saldo</option>
									<option value="name">Nome de A a Z</option>
								</select>
							</label>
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
										<OperatorCard
											pin={
												<button
													className="pin-program"
													aria-label={'Fixar ' + name}
													aria-pressed={pinned.includes(p.id)}
													onClick={() => pin(p.id)}
												>
													<Pin size={16} fill={pinned.includes(p.id) ? 'currentColor' : 'none'} />
													{pinned.includes(p.id) ? 'Fixado' : 'Fixar'}
												</button>
											}
											key={p.id}
											name={name}
											program={p}
											brand={r.brands?.find((b) => b.company === p.company)}
											label={wallet ? level(wallet) || 'Participando' : undefined}
											selected={wallet && selected === wallet.id}
											balance={wallet ? format(wallet.balance) : '0'}
										>
											{wallet ? (
												<div className="operator-actions">
													<Link
														to={
															'/motorista?aba=beneficios&tipo=operator&rede=' +
															encodeURIComponent(wallet.company || p.company)
														}
													>
														Benefícios <ArrowRight size={15} />
													</Link>
													<button
														aria-label={'Ver extrato de ' + name}
														onClick={() => openLedger(wallet.id)}
														aria-pressed={selected === wallet.id}
													>
														Ver extrato <ChevronRight size={16} />
													</button>
												</div>
											) : (
												<button disabled={!!busy} onClick={() => joinOperator(p.id)}>
													{busy === p.id ? 'Vinculando…' : 'Participar'}
													<ArrowRight size={16} />
												</button>
											)}
										</OperatorCard>
									);
								})}
							</div>
						)}
					</section>
					{archived.length > 0 && (
						<section className="mt-5">
							<h2>Carteiras de programas inativos</h2>
							{archived.map((w) => (
								<button
									className="btn w-full"
									data-archived-target={selected === w.id}
									key={w.id}
									onClick={() => openLedger(w.id)}
								>
									{accountName(w)} · {format(w.balance)} pts · Ver extrato
								</button>
							))}
						</section>
					)}
					{r.campaigns.filter((c) => c.status === 'active').length > 0 && (
						<section className="panel mt-6 p-5">
							<div className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-muted-foreground">
								<Sparkles size={14} /> Campanhas ativas
							</div>
							<p className="mt-3 text-xs leading-relaxed text-muted-foreground">
								Veja os bônus por tempo limitado no Início.
							</p>
						</section>
					)}
				</div>
				{statement}
			</div>
		</div>
	);
}
