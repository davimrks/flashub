import { useWalletLedger } from './wallets';
import { CurrentLines, ink, operatorColor } from './reward-cards';
import { NetworkMark } from './benefit-stations';
import { WalletDeckControls, useWalletSwipe } from './wallet-deck-controls';
import { useEffect, useId, useRef, useState } from 'react';
import { Link, useRevalidator } from 'react-router';
import { ArrowRight, Check, ChevronDown, ChevronRight, Gift, Pin, Plug, ReceiptText, Search, Sparkles, Zap } from 'lucide-react';
import { EmptyState } from '@/components/empty-state';
import { evAction, errorText, number } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';

export function DriverPrograms({
	initialWallet,
	workspace,
	onConnect,
}: {
	initialWallet: string;
	workspace: WorkspaceData;
	onConnect: () => void;
}) {
	const r = workspace.records;
	const initialAccount = r.wallets.find(w => w.id === initialWallet);
	const initialArchived = initialAccount?.scope === 'operator' &&
		!r.programs.some(p => p.id === initialAccount.program && p.status === 'active');
	const { hidden, format, level, select, ledger, selected, privacy, statement, accountName } = useWalletLedger(workspace, initialWallet);
	const revalidator = useRevalidator();
	const [busy, setBusy] = useState('');
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [expanded, setExpanded] = useState(initialArchived);
	const [scrollRequest, requestScroll] = useState(initialArchived ? 1 : 0);
	const [active, setActive] = useState(initialAccount?.program || '');
	const details = useRef<HTMLDivElement>(null);
	const detailsId = useId();
	const [query, setQuery] = useState('');
	const [mine, setMine] = useState(false);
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

	const general = r.programs.find(p => p.scope === 'general' && p.status === 'active');
	const operatorPrograms = r.programs.filter(p => p.scope === 'operator' && p.status === 'active');
	const generalWallets = r.wallets.filter(w => w.scope === 'general');
	const generalWallet = generalWallets[0];
	const archived = r.wallets.filter(w => w.scope === 'operator' && !operatorPrograms.some(p => p.id === w.program));
	const byProgram = new Map(r.wallets.filter(w => w.user === workspace.user?.id).map(w => [w.program, w]));
	const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
	const operatorCards = operatorPrograms.map(program => {
		const wallet = byProgram.get(program.id);
		const brand = r.brands?.find(b => b.company === program.company);
		const name = program.name || 'Programa da operadora';
		return {
			id: program.id, program, wallet, brand, name, general: false,
			color: operatorColor(brand?.color, name), balance: Number(wallet?.balance || 0),
			description: brand?.description?.trim() || 'Use os pontos desta carteira nos benefícios da rede.',
		};
	}).filter(card => (!mine || card.wallet) && normalize([card.name, card.brand?.name].join(' ')).includes(normalize(query)))
		.sort((a, b) =>
			Number(pinned.includes(b.id)) - Number(pinned.includes(a.id)) ||
			(order === 'balance' ? b.balance - a.balance : 0) ||
			a.name.localeCompare(b.name, 'pt-BR'),
		);
	const generalCard = general || generalWallet ? {
		id: general?.id || generalWallet.program, program: general, wallet: generalWallet,
		brand: undefined, name: 'Flashub Rewards', general: true, color: '#c2ef32',
		balance: generalWallets.reduce((sum, w) => sum + Number(w.balance || 0), 0),
		description: generalWallet ? 'Suas recargas nas redes participantes somam pontos aqui.' : 'Ganhe pontos nas redes participantes com uma única adesão.',
	} : null;
	const cards = generalCard ? [generalCard, ...operatorCards] : operatorCards;
	const matching = cards.findIndex(card => card.id === active);
	const current = matching >= 0 ? matching : generalCard && operatorCards.length && (query || mine) ? 1 : 0;
	const card = cards[current];
	function move(step: number) {
		setActive(cards[(current + cards.length + step) % cards.length].id);
	}
	const { handlers, offset, transform } = useWalletSwipe(cards.length, move);
	const next = cards[(current + (offset > 0 ? cards.length - 1 : 1)) % cards.length];

	useEffect(() => {
		if (!expanded || !scrollRequest) return;
		let canceled = false;
		const frame = requestAnimationFrame(async () => {
			const transitions = details.current?.getAnimations() || [];
			await Promise.allSettled(transitions.map(animation => animation.finished));
			const target = ledger.current;
			if (canceled || !target) return;
			target.focus({ preventScroll: true });
			target.scrollIntoView({
				block: 'start',
				behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
			});
		});
		return () => {
			canceled = true;
			cancelAnimationFrame(frame);
		};
	}, [expanded, ledger, scrollRequest]);

	function openLedger(id: string) {
		select(id);
		setExpanded(true);
		requestScroll(n => n + 1);
	}
	function pin(id: string) {
		const nextPinned = pinned.includes(id) ? pinned.filter(key => key !== id) : [...pinned, id];
		setPinned(nextPinned);
		try {
			localStorage.setItem(preference, nextPinned.join(','));
		} catch {
			setNotice('Preferência de fixação salva nesta sessão.');
		}
	}
	async function join(programId: string) {
		setBusy(programId);
		setError('');
		setNotice('');
		try {
			await evAction('program_join', { program: programId });
			setNotice('Você já participa deste programa.');
			revalidator.revalidate();
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}

	return (
		<div className="wallet-page">
			<div className="program-bar">
				<header className="wallet-heading"><h1 className="page-title">Programas</h1>{privacy}</header>
				<nav className="program-tools" aria-label="Atalhos dos programas">
					<button type="button" className="program-ledger-shortcut" onClick={() => openLedger(selected)}>
						<ReceiptText size={22} aria-hidden="true" />
						<span><strong>Extrato de pontos</strong><small>Entradas e saídas por carteira</small></span>
						<ChevronRight size={19} aria-hidden="true" />
					</button>
					<Link to="/motorista?aba=beneficios"><Gift size={17} aria-hidden="true" /> Benefícios</Link>
					<button type="button" onClick={onConnect}><Plug size={17} aria-hidden="true" /> Conexões</button>
				</nav>
			</div>
			{error && <p className="error-box mb-4" role="alert">{error}</p>}
			{notice && <p className="success-box mb-4" role="status">{notice}</p>}
			<div className="wallet-desktop" data-expanded={expanded}>
				<div className="wallet-stack">
					{operatorPrograms.length > 1 && (
						<div className="program-catalog-tools">
							<label className="sort-programs">Ordenar operadoras
								<select value={order} onChange={e => {
									setOrder(e.target.value);
									try {
										localStorage.setItem(preference + ':order', e.target.value);
									} catch {
										setNotice('Ordem alterada apenas nesta sessão.');
									}
								}}>
									<option value="balance">Maior saldo</option>
									<option value="name">Nome de A a Z</option>
								</select>
							</label>
						</div>
					)}
					{operatorPrograms.length > 4 && (
						<div className="program-search">
							<label><Search size={18} /><input aria-label="Buscar programa ou operadora" placeholder="Buscar programa ou operadora" type="search" value={query} onChange={e => {
								setQuery(e.target.value);
								setActive('');
							}} /></label>
							<button aria-pressed={mine} onClick={() => { setMine(!mine); setActive('');}}>{mine && <Check size={15} />} Só os meus</button>
						</div>
					)}
					{card ? (
						<section className="wallet-deck program-deck" data-dragging={offset !== 0} {...handlers} aria-label="Carteiras e programas" aria-roledescription="carrossel">
							{cards.length > 1 && <div className="deck-back" style={{ backgroundColor: next.color }} />}
							<div className="reward-surface program-card" data-general={card.general} style={{ ...(card.general ? {} : { background: card.color, color: ink(card.color) }), transform }}>
								<CurrentLines />
								<header className="program-card-heading">
									<h2>{card.general ? <Zap size={21} fill="currentColor" aria-hidden="true" /> : <NetworkMark name={card.name} id={card.brand?.id} logo={card.brand?.logo} color={card.color} />}{card.name}</h2>
									<WalletDeckControls count={cards.length} current={current} move={move} />
								</header>
								<div className="program-card-balance" aria-live="polite" aria-atomic="true">
									<span className="sr-only">{card.name}</span>
									<p>{card.general ? 'Saldo geral' : 'Saldo da operadora'}</p>
									<strong>{format(card.balance)} <small>{!hidden && card.balance === 1 ? 'ponto' : 'pontos'}</small></strong>
								</div>
								<div id={detailsId} ref={details} className="program-card-details" data-expanded={expanded} inert={!expanded}>
									<div className="program-details-clip">
										<div className="program-details-inner">
											{(!card.general || card.wallet) && <div className="program-membership">
												{card.wallet && <span>{level(card.wallet) || 'Participando'}</span>}
												{!card.general && <button type="button" className="pin-program" aria-pressed={pinned.includes(card.id)} onClick={() => pin(card.id)}><Pin size={15} /> {pinned.includes(card.id) ? 'Fixado' : 'Fixar'}</button>}
											</div>}
											<dl className="program-terms">
												<div><dt>A cada kWh</dt><dd>{card.program?.points_per_kwh == null ? '—' : number(card.program.points_per_kwh) + (Number(card.program.points_per_kwh) === 1 ? ' ponto' : ' pontos')}</dd></div>
												<div><dt>Validade</dt><dd>{!card.program ? '—' : card.program.validity_days ? card.program.validity_days + (Number(card.program.validity_days) === 1 ? ' dia' : ' dias') : 'Sem expiração'}</dd></div>
											</dl>
											<p>{card.description}</p>
											{card.wallet ? (
												<div className="program-detail-actions">
													<Link to={card.general ? '/motorista?aba=beneficios&tipo=general' : '/motorista?aba=beneficios&tipo=operator&rede=' + encodeURIComponent(card.wallet.company || card.program?.company || '')}>Ver benefícios</Link>
													<button className="rewards-action" onClick={() => openLedger(card.general && generalWallets.length > 1 ? 'all' : card.wallet?.id || 'all')}>Ver extrato <ArrowRight size={16} /></button>
												</div>
											) : card.program && (
												<button className="rewards-action" disabled={!!busy} onClick={() => join(card.id)}>{busy === card.id ? 'Participando…' : 'Participar'} <ArrowRight size={16} /></button>
											)}
										</div>
									</div>
								</div>
								<button type="button" className="rewards-action program-detail-toggle" aria-expanded={expanded} aria-controls={detailsId} onClick={() => {
									requestScroll(0);
									setExpanded(!expanded);
								}}>
									{expanded ? 'Recolher detalhes' : 'Ver detalhes'} <ChevronDown size={19} aria-hidden="true" />
								</button>
							</div>
						</section>
					) : !operatorPrograms.length && <EmptyState title="Nenhum programa disponível" description="Os programas aparecerão aqui quando estiverem ativos." />}
					{operatorPrograms.length > 0 && !operatorCards.length && <button className="btn mt-4" onClick={() => { setQuery(''); setMine(false); }}>Nenhuma operadora encontrada. Limpar filtros</button>}
					{archived.length > 0 && (
						<section className="mt-5">
							<h2>Carteiras de programas inativos</h2>
							{archived.map(w => <button className="btn w-full" key={w.id} onClick={() => openLedger(w.id)}>{accountName(w)} · {format(w.balance)} pts · Ver extrato</button>)}
						</section>
					)}
				</div>
				{statement}
			</div>
			{r.campaigns.some(c => c.status === 'active') && <section className="panel mt-6 p-5"><h2 className="flex items-center gap-2 text-sm font-bold"><Sparkles size={14} /> Campanhas ativas</h2><p className="mt-2 text-sm text-muted-foreground">Veja os bônus por tempo limitado no Início.</p></section>}
		</div>
	);
}
