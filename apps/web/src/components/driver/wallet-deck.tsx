import { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { number } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { NetworkMark } from './benefit-stations';
import { CurrentLines, ink, operatorColor } from './reward-cards';

export function WalletDeck({ records, open }: { records: WorkspaceData['records']; open: () => void }) {
	const [index, setIndex] = useState(0);
	const general = records.wallets.filter((w) => w.scope === 'general');
	const cards = [
		{
			name: 'Flashub Rewards',
			color: '#c2ef32',
			brand: undefined,
			balance: general.reduce((sum, w) => sum + Number(w.balance), 0),
		},
		...records.wallets
			.filter((w) => w.scope === 'operator')
			.map((w) => {
				const brand = records.brands?.find((b) => b.company === w.company);
				const name =
					records.programs.find((p) => p.id === w.program)?.name || brand?.name || 'Carteira da operadora';
				return { name, brand, balance: w.balance, color: operatorColor(brand?.color, name) };
			}),
	];
	const count = cards.length;
	const current = index % count;
	const { name, color, brand, balance } = cards[current];
	const next = cards[(current + 1) % count];
	const move = (step: number) => setIndex((current + count + step) % count);
	return (
		<section className="wallet-deck" aria-label="Minhas carteiras" aria-roledescription="carrossel">
			{count > 1 && <div className="deck-back" style={{ backgroundColor: next.color }} />}
			<div
				className="reward-surface home-rewards"
				style={current ? { background: color, color: ink(color) } : undefined}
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
					{count > 1 && (
						<div className="deck-controls">
							<button aria-label="Carteira anterior" onClick={() => move(-1)}>
								<ChevronLeft size={19} />
							</button>
							<span>
								{current + 1}/{count}
							</span>
							<button aria-label="Próxima carteira" onClick={() => move(1)}>
								<ChevronRight size={19} />
							</button>
						</div>
					)}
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
				<button className="rewards-action" onClick={open}>
					{current || general.length ? 'Ver programas' : 'Participar'} <ArrowRight size={17} />
				</button>
			</div>
		</section>
	);
}
