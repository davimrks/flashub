import { Popover, PopoverTrigger, PopoverContent } from '../ui/popover';
import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import {
	ArrowDownLeft,
	ArrowUpRight,
	ChevronDown,
	Check,
	WalletCards,
	Zap,
	Eye,
	EyeOff,
	ReceiptText,
	MapPin,
} from 'lucide-react';

import { number, date, type EvRecord } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { directions, summarizeLedger, type Direction } from '@/lib/wallet-ledger';
import { operatorColor } from './reward-cards';
import './wallets.css';

const PREVIEW_ROWS = 4;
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

export function useWalletLedger(workspace: WorkspaceData, initialWallet: string) {
	const { wallets, programs, points } = workspace.records;

	const [picker, setPicker] = useState(false);
	const [filter, setFilter] = useState(initialWallet);
	const [direction, setDirection] = useState<Direction>('Todas');
	const [hidden, hide] = useState(false);
	const [expanded, setExpanded] = useState(false);
	const rowsId = useId();
	const ledger = useRef<HTMLElement>(null);
	const selected = wallets.some((w) => w.id === filter) ? filter : 'all';
	const accountName = (wallet: EvRecord) =>
		wallet.scope === 'general'
			? 'Flashub Rewards'
			: programs.find((p) => p.id === wallet.program)?.name || 'Carteira da operadora';
	const options = [
		{
			id: 'all',
			title: 'Todas as carteiras',
			color: '#c2ef32',
			detail: wallets.length + ' ' + (wallets.length === 1 ? 'carteira' : 'carteiras'),
		},
		...wallets.map((w) => ({
			id: w.id,
			title: accountName(w),
			color:
				w.scope === 'general'
					? '#c2ef32'
					: operatorColor(
							workspace.records.brands?.find((b) => b.company === w.company)?.color,
							accountName(w),
						),
			detail: (hidden ? '••••' : number(w.balance)) + ' pts',
		})),
	];
	const current = options.find((o) => o.id === selected) || options[0];
	const labels = new Map(wallets.map((w) => [w.id, accountName(w)]));
	const { rows, credits, debits } = summarizeLedger(points, selected, direction);
	const hasMore = rows.length > PREVIEW_ROWS;
	const visibleRows = expanded ? rows : rows.slice(0, PREVIEW_ROWS);
	const format = (value: number) => (hidden ? '••••' : number(value));
	const level = (wallet: EvRecord) =>
		tier(
			programs.find((p) => p.id === wallet.program),
			wallet.balance,
		);
	function select(id: string) {
		setExpanded(false);
		setFilter(id);
		setDirection('Todas');
	}
	function openLedger(id: string) {
		select(id);
		ledger.current?.focus({ preventScroll: true });
		if (
			ledger.current &&
			(ledger.current.getBoundingClientRect().top > window.innerHeight * 0.42 ||
				ledger.current.getBoundingClientRect().top < 0)
		) {
			ledger.current.scrollIntoView({
				block: 'start',
				behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
			});
		}
	}
	return {
		hidden,
		format,
		level,
		openLedger,
		selected,
		accountName,
		privacy: (
			<button
				type="button"
				aria-label={hidden ? 'Mostrar pontos' : 'Ocultar pontos'}
				title={hidden ? 'Mostrar pontos' : 'Ocultar pontos'}
				onClick={() => hide(!hidden)}
			>
				{hidden ? <EyeOff size={19} /> : <Eye size={19} />}
				<span>{hidden ? 'Mostrar' : 'Ocultar'} pontos</span>
			</button>
		),
		statement: (
			<section ref={ledger} tabIndex={-1} className="points-ledger" aria-label="Extrato de pontos">
				<header>
					<h2>
						<ReceiptText aria-hidden="true" size={20} /> Extrato de pontos
					</h2>
					<span className="ledger-count">
						{rows.length} {rows.length === 1 ? 'registro' : 'registros'}
					</span>
				</header>
				<Popover open={picker} onOpenChange={setPicker}>
					<PopoverTrigger asChild>
						<button className="account-picker" aria-label={'Selecionar carteira, ' + current.title}>
							<WalletCards size={20} style={{ color: current.color }} />
							<span>{current.title}</span>
							<small>{current.detail}</small>
							<ChevronDown size={18} />
						</button>
					</PopoverTrigger>
					<PopoverContent align="start" aria-label="Selecionar carteira" className="account-options">
						{options.map((option) => (
							<button
								key={option.id}
								aria-pressed={selected === option.id}
								onClick={() => {
									select(option.id);
									setPicker(false);
								}}
							>
								{option.id === 'all' ? (
									<WalletCards size={18} />
								) : (
									<Zap size={18} color={option.color} fill={option.color} />
								)}
								<span>{option.title}</span>
								<small>{option.detail}</small>
								{selected === option.id && <Check size={18} />}
							</button>
						))}
					</PopoverContent>
				</Popover>
				<div className="ledger-metrics">
					{(['Entradas', 'Saídas'] as const).map((title, index) => {
						const total = index ? debits : credits;
						return (
							<button
								type="button"
								key={title}
								aria-pressed={direction === title}
								onClick={() => {
									setDirection(direction === title ? 'Todas' : title);
									setExpanded(false);
								}}
							>
								<span>
									{index ? <ArrowUpRight /> : <ArrowDownLeft />}
									{title}
								</span>
								<strong>
									{format(total)} <small>pts</small>
								</strong>
							</button>
						);
					})}
				</div>
				<div className="ledger-tabs" role="group" aria-label="Tipo de movimentação">
					{directions.map((key) => (
						<button
							key={key}
							aria-pressed={direction === key}
							onClick={() => {
								setDirection(key);
								setExpanded(false);
							}}
						>
							{key}
						</button>
					))}
				</div>
				<div id={rowsId} aria-live="polite" className="ledger-rows" key={selected + direction}>
					{rows.length ? (
						visibleRows.map((p) => {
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
									<p>Após a primeira recarga confirmada, acompanhe aqui os pontos recebidos e usados.</p>
									<Link to="/motorista?aba=mapa">
										<MapPin size={16} />
										Encontrar eletroposto
									</Link>
								</>
							)}
						</div>
					)}
				</div>
				{hasMore && (
					<footer className="ledger-more">
						<p>
							Mostrando {visibleRows.length} de {rows.length} movimentações
						</p>
						<button
							type="button"
							aria-expanded={expanded}
							aria-controls={rowsId}
							onClick={(event) => {
								const control = event.currentTarget;
								setExpanded(!expanded);
								if (expanded) requestAnimationFrame(() => control.scrollIntoView({ block: 'nearest' }));
							}}
						>
							{expanded ? 'Mostrar só as recentes' : 'Ver extrato completo'} <ChevronDown size={17} />
						</button>
					</footer>
				)}
			</section>
		),
	};
}
