import { useState } from 'react';
import { ArrowRight, Zap } from 'lucide-react';
import { number } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { NetworkMark } from './benefit-stations';
import { WalletDeckControls, useWalletSwipe } from './wallet-deck-controls';
import { CurrentLines, ink, operatorColor } from './reward-cards';

export function WalletDeck({
	records,
	open,
}: {
	records: WorkspaceData['records'];
	open: (wallet?: string) => void;
}) {
	const [index, setIndex] = useState(0);
	const general = records.wallets.filter((w) => w.scope === 'general');
	const cards = [
		{
			id: general.length === 1 ? general[0].id : undefined,
			name: 'Flashub Rewards',
			color: '#d4ee88',
			brand: undefined,
			balance: general.reduce((sum, w) => sum + Number(w.balance), 0),
		},
		...records.wallets
			.filter((w) => w.scope === 'operator')
			.map((w) => {
				const brand = records.brands?.find((b) => b.company === w.company);
				const name =
					records.programs.find((p) => p.id === w.program)?.name || brand?.name || 'Carteira da operadora';
				return { id: w.id, name, brand, balance: w.balance, color: operatorColor(brand?.color, name) };
			}),
	];
	const count = cards.length;
	const current = index % count;
	const { id, name, color, brand, balance } = cards[current];
	const move = (step: number) => setIndex((current + count + step) % count);
	const { handlers, offset, transform } = useWalletSwipe(count, move);
	const next = cards[(current + (offset > 0 ? count - 1 : 1)) % count];
	return (
		<section
			className="wallet-deck"
			data-dragging={offset !== 0}
			{...handlers}
			aria-label="Minhas carteiras"
			aria-roledescription="carrossel"
		>
			{count > 1 && <div className="deck-back" style={{ backgroundColor: next.color }} />}
			<div
				className="reward-surface home-rewards" data-general={current===0}
				style={{
					...(current ? { background: color, color: ink(color) } : {}),
					transform,
				}}
			>
				<CurrentLines />
				<header>
					<h2>
						{current === 0 ? (
							<Zap size={21} fill="currentColor" />
						) : (
							<NetworkMark name={name} id={brand?.id} logo={brand?.logo} color={color} />
						)}{' '}
						{name}
					</h2>
					<WalletDeckControls count={count} current={current} move={move} />
				</header>
				<div aria-live="polite" aria-atomic="true">
					<div key={current} className="deck-balance">
						<span className="sr-only">{name}</span>
						<p>{current ? 'Saldo da operadora' : 'Saldo da carteira geral'}</p>
						<strong>
							{number(balance)} <small>pontos</small>
						</strong>
						{!current && !general.length && <p>Ganhe pontos com recargas nas redes participantes.</p>}
					</div>
				</div>
				<button className="rewards-action" onClick={() => open(id)}>
					{current || general.length ? 'Ver programas' : 'Participar'} <ArrowRight size={17} />
				</button>
			</div>
		</section>
	);
}
