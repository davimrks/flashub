import { useRef, useState } from 'react';
import { Link } from 'react-router';
import {
	ArrowDownLeft,
	ArrowRight,
	ArrowUpRight,
	ChevronDown,
	ChevronRight,
	Eye,
	EyeOff,
	ReceiptText,
	Zap,
	MapPin,
	CircleCheck,
} from 'lucide-react';

import { number, date, type EvRecord } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { directions, summarizeLedger, type Direction } from '@/lib/wallet-ledger';
import './wallets.css';
function tier(program: EvRecord | undefined, balance: number) {
	if (!program?.tiers) return null;
	const levels = String(program.tiers)
		.split('\n')
		.flatMap((entry) => {
			const [name, value] = entry.split(':');
			const threshold = Number(value);
			return name.trim() && Number.isFinite(threshold) ? [{ name: name.trim(), threshold }] : [];
		})
		.sort((a, b) => b.threshold - a.threshold);
	return levels.length ? levels.find((level) => balance >= level.threshold)?.name || 'Essencial' : null;
}

function CurrentLines() {
	return (
		<svg
			className="wallet-engraving"
			viewBox="0 0 320 300"
			aria-hidden="true"
			preserveAspectRatio="xMaxYMid slice"
		>
			{Array.from({ length: 29 }, (_, i) => (
				<path
					key={i}
					d={`M ${80 + i * 6} -20 C ${425 + i * 3} 70 ${-80 + i * 12} 196 ${240 + i * 6} 330`}
				/>
			))}
		</svg>
	);
}

export function DriverWallets({ workspace }: { workspace: WorkspaceData }) {
	const { wallets, programs, points } = workspace.records;
	const general = wallets.filter((w) => w.scope === 'general');
	const own = wallets.filter((w) => w.scope === 'operator');
	const balance = general.reduce((sum, w) => sum + Number(w.balance), 0);
	const [filter, setFilter] = useState('all');
	const [direction, setDirection] = useState<Direction>('Todas');
	const [hidden, hide] = useState(false);
	const ledger = useRef<HTMLElement>(null);
	const selected = wallets.some((w) => w.id === filter) ? filter : 'all';
	const accountName = (wallet: EvRecord) =>
		wallet.scope === 'general'
			? 'Flashub Rewards'
			: programs.find((p) => p.id === wallet.program)?.name || 'Carteira da operadora';
	const labels = new Map(wallets.map((w) => [w.id, accountName(w)]));
	const { rows, credits, debits } = summarizeLedger(points, selected, direction);
	const format = (value: number) => (hidden ? '••••' : number(value));
	const level = (wallet: EvRecord) =>
		tier(
			programs.find((p) => p.id === wallet.program),
			wallet.balance,
		);
	function select(id: string) {
		setFilter(id);
		setDirection('Todas');
	}
	function openLedger(id: string) {
		select(id);
		ledger.current?.focus({ preventScroll: true });
		if (ledger.current && ledger.current.getBoundingClientRect().top > window.innerHeight * 0.42) {
			ledger.current.scrollIntoView({
				block: 'start',
				behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
			});
		}
	}
	return (
		<div className="wallet-page">
			<header className="wallet-heading">
				<h1 className="page-title">Minhas carteiras</h1>
				<button
					type="button"
					aria-label={hidden ? 'Mostrar pontos' : 'Ocultar pontos'}
					title={hidden ? 'Mostrar pontos' : 'Ocultar pontos'}
					onClick={() => hide(!hidden)}
				>
					{hidden ? <EyeOff size={19} /> : <Eye size={19} />}
					<span>{hidden ? 'Mostrar' : 'Ocultar'} pontos</span>
				</button>
			</header>
			<div className="wallet-desktop">
				<div className="wallet-stack">
					<section className="flash-pass">
						<CurrentLines />
						<h2>
							<Zap size={22} fill="currentColor" />
							Flashub Rewards
						</h2>
						<span>Saldo geral</span>
						<strong>
							{format(balance)} <small>{balance === 1 ? 'ponto' : 'pontos'}</small>
						</strong>
						{general[0] && level(general[0]) && <b>{level(general[0])}</b>}
						<p>
							{general.length
								? 'Use seus pontos para personalizar a garagem, a capa e os emblemas.'
								: 'Participe do programa para ganhar pontos nas redes parceiras.'}
						</p>
						<div>
							<Link
								to={
									general.length ? '/motorista?aba=beneficios&tipo=general' : '/motorista?aba=programas'
								}
							>
								{general.length ? 'Ver benefícios' : 'Ver programa'}
								<ArrowRight size={17} />
							</Link>
							<button onClick={() => openLedger(general.length === 1 ? general[0].id : 'all')}>
								Ver extrato
							</button>
						</div>
					</section>
					<Link className="wallet-garage" to="/motorista?aba=perfil">
						Personalizar minha garagem
						<ChevronRight size={17} />
					</Link>
					<section className="wallet-networks">
						<h2>Por operadora</h2>
						<p>Cada saldo vale apenas na rede que o emitiu.</p>
						{own.length ? (
							own.map((w) => {
								const name = accountName(w);
								const status = level(w);
								return (
									<article key={w.id} className="network-pass" data-active={selected === w.id}>
										<button
											onClick={() => openLedger(w.id)}
											aria-label={'Ver extrato de ' + name}
											aria-pressed={selected === w.id}
										>
											<span className="wallet-monogram" data-tint={name.charCodeAt(0) % 4}>
												{name
													.split(/\s+/)
													.slice(0, 2)
													.map((word) => word[0])
													.join('')}
											</span>
											<span>
												<b>{name}</b>
												<small>{status ? status + ' · ' : ''}Ver extrato</small>
											</span>
											<strong>{format(w.balance)} pts</strong>
											{selected === w.id ? <CircleCheck size={17} /> : <ChevronRight size={17} />}
										</button>
										{w.company && (
											<Link
												to={
													'/motorista?aba=beneficios&tipo=operator&rede=' + encodeURIComponent(w.company)
												}
											>
												Benefícios da rede <ArrowUpRight size={15} />
											</Link>
										)}
									</article>
								);
							})
						) : (
							<Link className="wallet-garage" to="/motorista?aba=programas">
								Conhecer programas de pontos
								<ArrowRight size={17} />
							</Link>
						)}
					</section>
				</div>
				<section ref={ledger} tabIndex={-1} className="points-ledger" aria-label="Extrato de pontos">
					<header>
						<h2>Extrato de pontos</h2>
						<label>
							<select
								aria-label="Selecionar carteira"
								value={selected}
								onChange={(e) => select(e.target.value)}
							>
								<option value="all">Todas as carteiras</option>
								{wallets.map((w) => (
									<option value={w.id} key={w.id}>
										{accountName(w)}
									</option>
								))}
							</select>
							<ChevronDown size={16} />
						</label>
					</header>
					<div className="ledger-metrics">
						{(['Entradas', 'Saídas'] as const).map((title, index) => {
							const total = index ? debits : credits;
							return (
								<div key={title}>
									<span>
										{index ? <ArrowUpRight /> : <ArrowDownLeft />}
										{title}
									</span>
									<strong>
										{format(total)} <small>pts</small>
									</strong>
								</div>
							);
						})}
					</div>
					<div className="ledger-tabs" role="group" aria-label="Tipo de movimentação">
						{directions.map((key) => (
							<button key={key} aria-pressed={direction === key} onClick={() => setDirection(key)}>
								{key}
							</button>
						))}
					</div>
					<div aria-live="polite">
						{rows.length ? (
							rows.map((p) => {
								const credit = p.amount > 0;
								return (
									<div key={p.id} className="ledger-entry" data-credit={credit}>
										{credit ? <ArrowDownLeft /> : <ArrowUpRight />}
										<div>
											<b>{p.reason}</b>
											<p>
												{labels.get(p.wallet) || 'Carteira da operadora'} · {date(p.created)}
											</p>
											{p.expires && <p>Validade até {date(p.expires)}</p>}
										</div>
										<strong>
											{credit && !hidden ? '+' : ''}
											{format(p.amount)} pts
										</strong>
									</div>
								);
							})
						) : (
							<div className="ledger-blank">
								<ReceiptText size={30} />
								<h3>
									{direction === 'Todas'
										? 'Nenhuma movimentação ainda'
										: direction === 'Entradas'
											? 'Nenhuma entrada'
											: 'Nenhuma saída'}
								</h3>
								{direction !== 'Todas' || selected !== 'all' ? (
									<>
										<p>Não há registros para esta seleção.</p>
										<button onClick={() => select('all')}>Limpar filtros</button>
									</>
								) : (
									<>
										<p>
											Após a primeira recarga confirmada, acompanhe aqui os pontos recebidos e usados.
										</p>
										<Link to="/motorista?aba=mapa">
											<MapPin size={16} />
											Encontrar eletroposto
										</Link>
									</>
								)}
							</div>
						)}
					</div>
				</section>
			</div>
		</div>
	);
}
