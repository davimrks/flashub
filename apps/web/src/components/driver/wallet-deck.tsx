import './wallet-deck.css';
import { useRef, useState, type HTMLAttributes } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { number, type EvRecord } from '@/lib/ev';
import { affordable, benefitParams, goalOf, type Benefit } from '@/lib/benefits';
import type { WorkspaceData } from '@/lib/workspace-data';
import { lacking } from './benefit-parts';
import { FaceMark, faceInk, faceOf } from './wallet-face';

const ROWS = 4;
const rate = (p?: EvRecord) => {
	const n = Number(p?.points_per_kwh) || 0;
	return n ? number(n) + (n === 1 ? ' ponto' : ' pontos') + ' por kWh' : '';
};

/** One wallet on the card, and all of them listed below in an order that never moves. */
export function WalletDeck({ records, wallets, benefits, now, open }: {
	records: WorkspaceData['records'];
	wallets: EvRecord[];
	benefits: Benefit[];
	now: number;
	open: (wallet?: string) => void;
}) {
	const [picked, pick] = useState('');
	const on = (w: EvRecord) => Number(records.programs.some(p => p.id === w.program && p.status === 'active'));
	const cards = [...wallets]
		.sort((a, b) => on(b) - on(a) || Number(b.scope === 'general') - Number(a.scope === 'general') || b.balance - a.balance)
		.map(w => {
			const program = records.programs.find(p => p.id === w.program);
			return { id: w.id, program: w.program as string, balance: Number(w.balance) || 0, rate: rate(program), face: faceOf(records, program, w) };
		});
	const openPrograms = records.programs
		.filter(p => p.status === 'active' && !wallets.some(w => w.program === p.id))
		.sort((a, b) => Number(b.scope === 'general') - Number(a.scope === 'general') || (a.name || '').localeCompare(b.name || '', 'pt-BR'));
	const current = Math.max(0, cards.findIndex(c => c.id === picked));
	const { handlers, transform, offset } = useWalletSwipe(cards.length, step => pick(cards[(current + cards.length + step) % cards.length].id));

	if (!cards.length)
		return (
			<section className="home-wallets">
				<header><h2>Escolha onde juntar pontos</h2></header>
				{openPrograms.slice(0, ROWS).map(p => (
					<button className="home-row" key={p.id} onClick={() => open()}>
						<FaceMark face={faceOf(records, p)} />
						<span><b>{p.name}</b><small>{rate(p)}</small></span>
						<strong className="home-link">Participar</strong>
					</button>
				))}
				{!openPrograms.length && <p className="home-note">Nenhum programa ativo no momento.</p>}
			</section>
		);

	const top = cards[current];
	const goal = goalOf(benefits, top.program, now);
	// The chosen wallet is always in the list, even when it is past the first rows.
	const rows = cards.filter((_, i) => (current < ROWS ? i < ROWS : i < ROWS - 1 || i === current));
	return (
		<section className="home-wallets">
			<header>
				<h2>Suas carteiras</h2>
				<button className="home-link" onClick={() => open(top.id)}>Ver programas <ArrowRight size={18} aria-hidden="true" /></button>
			</header>
			<div className="deck">
				<div className="deck-lane" style={{ background: top.face.color, color: faceInk(top.face) }} data-swipe={cards.length > 1 || undefined} {...handlers}>
					<div className="deck-top" data-dragging={offset !== 0 || undefined} style={{ transform }}>
						<div key={top.id} aria-live="polite">
							<h3><FaceMark face={top.face} /> <span>{top.face.name}</span></h3>
							<strong>{number(top.balance)} <small>{top.balance === 1 ? 'ponto' : 'pontos'}</small></strong>
							{top.rate && <p>{top.rate}</p>}
						</div>
						{goal && (
							<Link className="deck-goal" to={'/motorista?' + new URLSearchParams(benefitParams(goal))}>
								<span>{goal.situation === 'fits' ? 'Dá para resgatar: ' : affordable(goal) ? 'Seu saldo já cobre: ' : lacking(goal.missing) + ' para '}<b>{goal.name}</b></span>
								<ArrowRight size={19} aria-hidden="true" />
							</Link>
						)}
					</div>
				</div>
				{cards.length > 1 && (
					<ul>
						{rows.map(c => (
							<li key={c.id}>
								<button aria-pressed={c.id === top.id} onClick={() => pick(c.id)}>
									<FaceMark face={c.face} />
									<span>{c.face.name}</span>
									<strong>{number(c.balance)} <small>{c.balance === 1 ? 'ponto' : 'pontos'}</small></strong>
								</button>
							</li>
						))}
					</ul>
				)}
				{cards.length > ROWS && <button className="home-link deck-all" onClick={() => open(top.id)}>Ver todos os {cards.length} programas</button>}
				{openPrograms.length > 0 && (
					<button className="deck-open" onClick={() => open()}>
						<span className="deck-marks">{openPrograms.slice(0, 3).map(p => <FaceMark key={p.id} face={faceOf(records, p)} />)}</span>
						<span>{openPrograms.length === 1 ? '1 programa aberto' : openPrograms.length + ' programas abertos'}</span>
						<b>Conhecer</b>
					</button>
				)}
			</div>
		</section>
	);
}

function useWalletSwipe(count: number, move: (step: number) => void) {
	const gesture = useRef<{ x: number; y: number; pointer: number } | null>(null);
	const suppressTap = useRef(false);
	const [offset, setOffset] = useState(0);

	const handlers: HTMLAttributes<HTMLElement> = {
		onPointerDown: e => {
			if (!e.isPrimary || count < 2 || e.pointerType === 'mouse') return;
			suppressTap.current = false;
			gesture.current = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
		},
		onPointerMove: e => {
			const start = gesture.current;
			if (!start || e.pointerId !== start.pointer) return;
			const dx = e.clientX - start.x;
			const dy = e.clientY - start.y;
			if (!suppressTap.current) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
				if (Math.abs(dx) <= Math.abs(dy)) {
					gesture.current = null;
					return;
				}
				suppressTap.current = true;
				e.currentTarget.setPointerCapture(e.pointerId);
			}
			const limit = e.currentTarget.clientWidth * 0.52;
			setOffset(Math.min(limit, Math.max(-limit, dx)));
		},
		onPointerUp: e => {
			const start = gesture.current;
			if (!start || start.pointer !== e.pointerId) return;
			const dx = e.clientX - start.x;
			if (suppressTap.current && Math.abs(dx) >= Math.min(64, e.currentTarget.clientWidth * 0.17)) move(dx < 0 ? 1 : -1);
			gesture.current = null;
			setOffset(0);
		},
		onPointerCancel: () => {
			gesture.current = null;
			setOffset(0);
		},
		onClickCapture: e => {
			if (suppressTap.current && e.detail > 0) {
				e.preventDefault();
				e.stopPropagation();
			}
			suppressTap.current = false;
		},
	};
	return { handlers, offset, transform: offset ? 'translateX(' + offset + 'px)' : undefined };
}
