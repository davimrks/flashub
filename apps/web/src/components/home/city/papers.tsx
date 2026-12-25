import { useRef, type PointerEvent, type Ref } from 'react';
import { example, networkStamps, recharge, type Side } from './story';
import { boltPath } from './bolt-path';

export type Wallet = Side;

const widths = [2.6, 1.4, 2, 3];
const bars = (from: number, to: number) => {
	let d = '';
	for (let i = from; i < to; i++) d += `M${i * 4} 0h${widths[i % 4]}v40h-${widths[i % 4]}z`;
	return d;
};

/** `spent` adds the offer of the café to the statement, for the screens that come after the visitor took it. */
export const walletLines = (kwh: number, wallet: Wallet, spent = false) => {
	const r = recharge(kwh);
	return wallet === 'general'
		? {
				name: 'Flashub Rewards',
				lines: [
					['Saldo anterior', String(example.general)],
					['Recarga em Alameda', '+' + r.general],
					['Medalha Frequente', '+' + example.medal],
					...(spent ? [['Benefício do Café da Alameda', '-' + example.deal]] : []),
				],
				balance: spent ? r.afterDeal : r.generalBalance,
			}
		: {
				name: example.network,
				lines: [
					['Saldo anterior', String(example.wallet)],
					['Recarga em Alameda', '+' + r.network],
				],
				balance: r.networkBalance,
			};
};

/** Printed by the totem in one piece. Then it comes apart: the recharge and one paper for each wallet. */
export function Receipt({ ref, kwh, wallet, hidden }: { ref?: Ref<HTMLDivElement>; kwh: number; wallet: Wallet; hidden: boolean }) {
	return (
		<div className="city-receipt" ref={ref} aria-hidden="true">
			<div className="city-sheet">
				<div className="city-sheet-top">
					<p className="city-sheet-head">
						<svg viewBox="44 10 330 376">
							<path d={boltPath} />
						</svg>
						<span>
							Estação {example.station}
							<br />
							120 kW, CCS2
						</span>
					</p>
					<p className="city-sheet-kwh">
						{kwh} <span>kWh</span>
					</p>
					<svg className="city-sheet-bars" viewBox="0 0 400 40" preserveAspectRatio="none">
						<path d={bars(0, kwh)} />
						<path d={bars(kwh, 100)} opacity=".14" />
					</svg>
				</div>
				{(['general', 'network'] as const).map((side) => {
					const { name, lines, balance } = walletLines(kwh, side);
					return (
						<div className="city-sheet-wallet" key={side} data-side={side} data-open={side === wallet || undefined}>
							<p className="city-sheet-name">{name}</p>
							<dl>
								{lines.map(([label, value]) => (
									<div key={label}>
										<dt>{label}</dt>
										<dd>{hidden ? '•••' : value}</dd>
									</div>
								))}
							</dl>
							<p className="city-sheet-total">
								Saldo <b>{hidden ? '•••' : balance}</b>
							</p>
						</div>
					);
				})}
			</div>
		</div>
	);
}

type CardProps = {
	ref?: Ref<HTMLDivElement>;
	owner: 'network' | 'shop';
	title: string;
	total: number;
	done: number;
	gift: string;
	/** Where each stamp came from. With them, every stamp is a button that shows the place. */
	places?: string[];
	lit?: string;
	onPlace?: (name: string) => void;
};
/** Loyalty card. The last place is the prize. */
export function LoyaltyCard({ ref, owner, title, total, done, gift, places, lit, onPlace }: CardProps) {
	return (
		<div className="city-card" ref={ref} data-owner={owner} data-full={done >= total || undefined} aria-hidden={places ? undefined : true}>
			<p className="city-card-head">
				<span>{owner === 'network' ? example.network : 'Café da Alameda'}</span>
				<span>
					{done} de {total}
				</span>
			</p>
			<p className="city-card-title">{title}</p>
			<div className="city-stamps" data-count={total}>
				{Array.from({ length: total }, (_, i) => {
					const Stamp = places ? 'button' : 'span';
					return (
						<Stamp
							key={i}
							data-stamp={i}
							data-on={i < done || undefined}
							data-gift={i === total - 1 || undefined}
							{...(places && { type: 'button' as const, 'aria-label': `Carimbo ${i + 1}, ${places[i]}`, 'aria-pressed': i < done && places[i] === lit, disabled: i >= done, onClick: () => onPlace?.(places[i]) })}
						>
							<b key={gift}>{i === total - 1 ? gift : i + 1}</b>
							<i key={gift + i}>
								{i === total - 1 ? (
									gift
								) : places ? (
									places[i][0]
								) : (
									<svg viewBox="0 0 20 20">
										<path d="m4.5 10.5 3.6 3.6 7.4-8" />
									</svg>
								)}
							</i>
						</Stamp>
					);
				})}
			</div>
			{places && (
				<p className="city-card-key" data-label="A letra mostra onde você recarregou:">
					{[...new Set(networkStamps)].map((name) => (
						<span key={name} data-lit={name === lit || undefined}>
							<b>{name[0]}</b> {name}
						</span>
					))}
				</p>
			)}
		</div>
	);
}

export type Ticket = { key: string; owner: 'network' | 'shop'; from: string; name: string; code: string; where: string; limit: string };

/** `kept` still hides the code, `open` shows it and `used` no longer works. */
export type Stage = 'kept' | 'open' | 'used';

/** The benefits. Redeeming takes the front one off its roll and shows the code. Pulling it does the same. */
export function Tickets({ list, chosen, onChoose, stages, onRedeem }: { list: Ticket[]; chosen: number; onChoose: (i: number) => void; stages: Stage[]; onRedeem: () => void }) {
	const pull = useRef<{ id: number; x: number; y: number; t: number } | null>(null);
	const slip = (e: PointerEvent<HTMLElement>) => e.currentTarget.querySelector<HTMLElement>('.city-slip')!;
	const move = (e: PointerEvent<HTMLElement>) => {
		const p = pull.current;
		if (p?.id !== e.pointerId) return;
		const dx = e.clientX - p.x;
		const dy = Math.max(0, e.clientY - p.y);
		const far = Math.hypot(dx, dy);
		// It holds on to the roll at first and gives way as the pull grows.
		const give = far < 60 ? 0.3 : 0.3 + 0.7 * Math.min(1, (far - 60) / 60);
		slip(e).style.transform = `translate(${dx * give * 0.6}px, ${dy * give}px) rotate(${Math.min(9, Math.max(-8, (dx + dy) * 0.05))}deg)`;
	};
	const drop = (e: PointerEvent<HTMLElement>) => {
		const p = pull.current;
		if (p?.id !== e.pointerId) return;
		pull.current = null;
		const paper = slip(e);
		delete paper.dataset.held;
		paper.style.transform = '';
		const far = Math.hypot(e.clientX - p.x, Math.max(0, e.clientY - p.y));
		const speed = far / Math.max(1, performance.now() - p.t);
		if (e.type === 'pointerup' && (far > 72 || (speed > 0.5 && far > 24))) onRedeem();
	};
	return (
		<fieldset className="city-tickets">
			<legend className="sr-only">Escolha um benefício</legend>
			{list.map((ticket, i) => (
				<label
					key={ticket.key}
					className="city-ticket"
					data-owner={ticket.owner}
					data-chosen={i === chosen || undefined}
					data-stage={stages[i]}
					data-place={i === chosen ? 0 : i < chosen ? i + 1 : i}
					onPointerDown={(e) => {
						if (i !== chosen || stages[i] !== 'kept' || pull.current) return;
						pull.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
						e.currentTarget.setPointerCapture(e.pointerId);
						slip(e).dataset.held = '';
					}}
					onPointerMove={move}
					onPointerUp={drop}
					onPointerCancel={drop}
				>
					<input type="radio" className="sr-only" name="beneficio" checked={i === chosen} onChange={() => onChoose(i)} />
					<span className="city-roll" aria-hidden="true" />
					<span className="city-slip">
						<span className="city-slip-from">{ticket.from}</span>
						<span className="city-slip-name">{ticket.name}</span>
						<span className="city-slip-code">
							{stages[i] === 'kept' ? (
								<span>Código ao resgatar</span>
							) : (
								<b key="code">
									<span className="sr-only">Código </span>
									{ticket.code}
								</b>
							)}
						</span>
						<span className="city-slip-where">
							<span>{ticket.where}</span>
							<span>{ticket.limit}</span>
						</span>
						{stages[i] === 'used' && <span className="city-slip-used">Usado</span>}
					</span>
				</label>
			))}
		</fieldset>
	);
}
