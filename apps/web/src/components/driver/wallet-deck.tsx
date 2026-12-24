import { useState } from 'react';
import { ArrowRight, Plus, Zap } from 'lucide-react';
import { number, type EvRecord } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { NetworkMark } from './network-mark';
import { WalletDeckControls, useWalletSwipe } from './wallet-deck-controls';
import { CurrentLines, ink, operatorColor } from './reward-cards';

const ROWS = 3;
const rate = (p?: EvRecord) => {
	const n = Number(p?.points_per_kwh) || 0;
	return n ? number(n) + (n === 1 ? ' ponto' : ' pontos') + ' por kWh' : '';
};

/** Every wallet once: one on the card, the others listed below it, then the programs still open to join. */
export function WalletDeck({ records, wallets, open }: { records: WorkspaceData['records']; wallets: EvRecord[]; open: (wallet?: string) => void }) {
	const [index, setIndex] = useState(0);
	const face = (program: EvRecord | undefined, company: string) => {
		const brand = records.brands?.find((b) => b.company === company);
		const name = program?.name || brand?.name || 'Carteira da operadora';
		return { name, brand, color: operatorColor(brand?.color, name) };
	};
	const cards = [...wallets]
		.sort((a, b) => Number(b.scope === 'general') - Number(a.scope === 'general') || b.balance - a.balance)
		.map((w) => {
			const program = records.programs.find((p) => p.id === w.program);
			const general = w.scope === 'general';
			return { id: w.id, general, balance: Number(w.balance) || 0, rate: rate(program), ...face(program, w.company), ...(general && { name: 'Flashub Rewards', color: '#d4ee88' }) };
		});
	const openPrograms = records.programs
		.filter((p) => p.status === 'active' && !wallets.some((w) => w.program === p.id))
		.sort((a, b) => Number(b.scope === 'general') - Number(a.scope === 'general') || (a.name || '').localeCompare(b.name || '', 'pt-BR'));
	const count = cards.length;
	const current = count ? index % count : 0;
	const move = (step: number) => setIndex((current + count + step) % count);
	const { handlers, transform, offset } = useWalletSwipe(count, move);
	const mark = (c: { general: boolean } & ReturnType<typeof face>) =>
		c.general ? (
			<span className="network-mark home-bolt" aria-hidden="true"><Zap size={18} fill="currentColor" strokeWidth={0} /></span>
		) : (
			<NetworkMark name={c.name} id={c.brand?.id} logo={c.brand?.logo} color={c.color} />
		);

	if (!count)
		return (
			<section className="home-wallets">
				<header><h2>Escolha onde juntar pontos</h2></header>
				{openPrograms.slice(0, 4).map((p) => (
					<button className="home-row" key={p.id} onClick={() => open()}>
						{mark({ general: p.scope === 'general', ...face(p, p.company) })}
						<span><b>{p.name}</b><small>{rate(p)}</small></span>
						<strong className="home-link">Participar</strong>
					</button>
				))}
				{!openPrograms.length && <p className="home-note">Nenhum programa ativo no momento.</p>}
			</section>
		);

	const top = cards[current];
	const others = cards.map((c, i) => ({ ...c, i })).filter((c) => c.i !== current);
	return (
		<section className="home-wallets" data-dragging={offset !== 0}>
			<header>
				<h2>Suas carteiras</h2>
				<button className="home-link" onClick={() => open(top.id)}>Ver programas <ArrowRight size={18} aria-hidden="true" /></button>
			</header>
			<div className="home-card-lane" {...handlers} data-swipe={count > 1 || undefined}>
				<div className="reward-surface home-card" data-general={top.general} style={{ ...(!top.general && { background: top.color, color: ink(top.color) }), transform }}>
					<CurrentLines />
					<header>
						<h3>{top.general ? <Zap size={20} fill="currentColor" strokeWidth={0} aria-hidden="true" /> : mark(top)} <span>{top.name}</span></h3>
						<WalletDeckControls count={count} current={current} move={move} />
					</header>
					<div className="deck-balance" key={top.id} aria-live="polite">
						<strong>{number(top.balance)} <small>{top.balance === 1 ? 'ponto' : 'pontos'}</small></strong>
						{top.rate && <p>{top.rate}{top.general && ' nas redes participantes'}</p>}
					</div>
				</div>
			</div>
			{others.slice(0, ROWS).map((c) => (
				<button className="home-row" key={c.id} onClick={() => setIndex(c.i)} aria-label={'Mostrar a carteira ' + c.name + ', ' + number(c.balance) + ' pontos'}>
					{mark(c)}
					<span><b>{c.name}</b><small>{c.rate}</small></span>
					<strong>{number(c.balance)}</strong>
				</button>
			))}
			{others.length > ROWS && <button className="home-link" onClick={() => open()}>Ver mais {others.length - ROWS} {others.length - ROWS === 1 ? 'carteira' : 'carteiras'}</button>}
			{openPrograms.length > 0 && (
				<button className="home-join" onClick={() => open()}>
					<Plus size={19} aria-hidden="true" />
					<span><b>Participar de outro programa</b><small>{openPrograms[0].name}{openPrograms.length > 1 && ' e mais ' + (openPrograms.length - 1)}</small></span>
				</button>
			)}
		</section>
	);
}
