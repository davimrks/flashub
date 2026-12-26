import { useRef, useState, type ReactNode } from 'react';
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Award, Clock, Gift, Layers, Undo2, UserPlus, Zap } from 'lucide-react';
import { date, number, type EvRecord } from '@/lib/ev';
import { byDay, clockOf, kindOf, summarizeLedger, type Direction, type Kind } from '@/lib/wallet-ledger';
import { FaceMark, type Face } from './wallet-face';

const RECENT = 5;
const PAGE = 20;
const icons: Record<Kind, typeof Zap> = { charge: Zap, award: Award, invite: UserPlus, spent: Gift, expired: Clock, undone: Undo2, other: ArrowLeftRight };
type Account = { id: string; face: Face };

/** One line of the statement. The sign and the words carry the meaning too, never only the colour. */
function Movement({ row, hidden, account, charge, place }: { row: EvRecord; hidden: boolean; account?: Account; charge?: EvRecord; place?: string }) {
	const credit = row.amount > 0;
	const Icon = icons[kindOf(row)];
	return (
		<li className="move" data-out={!credit || undefined}>
			<span className="move-sign" aria-hidden="true"><Icon size={21} strokeWidth={2.1} /></span>
			<span className="move-what">
				<b>{row.reason}</b>
				<small>{[clockOf(row.created), place].filter(Boolean).join(', ')}</small>
			</span>
			{account && <span className="move-from"><FaceMark face={account.face} /><small>{account.face.name}</small></span>}
			{(charge || (credit && row.expires)) && (
				<span className="move-facts">
					{charge && <span><small>Energia</small>{number(charge.kwh)} kWh</span>}
					{credit && row.expires && <span><small>Vale até</small>{date(row.expires)}</span>}
				</span>
			)}
			<strong><span className="sr-only">{credit ? 'Entrada de ' : 'Saída de '}</span>{hidden ? '••••' : (credit ? '+' : '−') + number(Math.abs(row.amount))} <small>{Math.abs(row.amount) === 1 && !hidden ? 'ponto' : 'pontos'}</small></strong>
		</li>
	);
}

/** What came in and went out, by program. The totals are the filter. */
export function Statement({ movements, charges, units, accounts, wallet, hidden, full, onFull, none }: {
	movements: EvRecord[];
	charges: EvRecord[];
	units: EvRecord[];
	accounts: Account[];
	/** Wallet of the program on screen. */
	wallet: string;
	hidden: boolean;
	full: boolean;
	onFull: (full: boolean) => void;
	/** Said when the program has no movement at all. */
	none: ReactNode;
}) {
	const [chosen, setChosen] = useState(wallet);
	const [direction, setDirection] = useState<Direction>('Todas');
	const [shown, setShown] = useState(PAGE);
	const section = useRef<HTMLElement>(null);
	const { rows, credits, debits, entries } = summarizeLedger(movements, chosen, direction);
	const byWallet = new Map(accounts.map(a => [a.id, a]));
	const sessions = new Map(charges.map(s => [s.id, s]));
	const places = new Map(units.map(u => [u.id, u.name as string]));
	const limit = full ? shown : RECENT;
	const points = (n: number) => (hidden ? '••••' : number(n));
	const pick = (next: Direction) => { setDirection(next); setShown(PAGE); };
	const tiles: [Direction, string, string, typeof Zap][] = [
		['Todas', 'Tudo', entries + (entries === 1 ? ' movimentação' : ' movimentações'), Layers],
		['Entradas', 'Entraram', '+' + points(credits), ArrowDownLeft],
		['Saídas', 'Saíram', (debits ? '−' : '') + points(debits), ArrowUpRight],
	];
	function toggle() {
		setShown(PAGE);
		onFull(!full);
		// Closing from the end of a long list would leave the person somewhere else on the page.
		if (full && section.current && section.current.getBoundingClientRect().top < 0) requestAnimationFrame(() => section.current?.scrollIntoView());
	}
	return (
		<section className="moves" ref={section} aria-labelledby="moves-title">
			<header>
				<h2 id="moves-title">Extrato de pontos</h2>
				{accounts.length > 1 && (
					<div className="moves-programs" role="group" aria-label="Programa do extrato">
						<button aria-pressed={chosen === 'all'} onClick={() => { setChosen('all'); setShown(PAGE); }}>
							<span className="moves-stack" aria-hidden="true">{accounts.slice(0, 2).map(a => <FaceMark key={a.id} face={a.face} />)}</span>Todos
						</button>
						{accounts.map(a => <button key={a.id} aria-pressed={chosen === a.id} onClick={() => { setChosen(a.id); setShown(PAGE); }}><FaceMark face={a.face} />{a.face.name}</button>)}
					</div>
				)}
			</header>
			<div className="moves-tiles" role="group" aria-label="Mostrar">
				{tiles.map(([key, label, value, Icon]) => (
					<button key={key} data-kind={key} aria-pressed={direction === key} onClick={() => pick(key)}>
						<Icon size={19} aria-hidden="true" /><span>{label}</span><b>{value}{key !== 'Todas' && <small> pontos</small>}</b>
					</button>
				))}
			</div>
			{chosen === 'all' && (
				<div className="moves-each">
					{accounts.map(a => {
						const each = summarizeLedger(movements, a.id, 'Todas');
						return <p key={a.id}><FaceMark face={a.face} /><span>{a.face.name}</span><b data-kind="Entradas">+{points(each.credits)}</b><b data-kind="Saídas">{each.debits ? '−' : ''}{points(each.debits)}</b></p>;
					})}
					<small>O total mostra o movimento. Os pontos de cada programa continuam valendo só nele.</small>
				</div>
			)}
			{byDay(rows.slice(0, limit), Date.now()).map(([day, list]) => (
				<div className="moves-day" key={day}>
					<h3>{day}</h3>
					<ul>{list.map(row => { const charge = sessions.get(row.session); return <Movement key={row.id} {...{ row, hidden, charge }} place={places.get(charge?.unit)} account={chosen === 'all' ? byWallet.get(row.wallet) : undefined} />; })}</ul>
				</div>
			))}
			{!rows.length && (entries ? <p className="prog-none">{direction === 'Saídas' ? 'Nenhum ponto saiu daqui ainda.' : 'Nenhum ponto entrou aqui ainda.'}</p> : none)}
			{full && rows.length > shown && <button className="home-link" onClick={() => setShown(shown + PAGE)}>Mostrar mais {Math.min(PAGE, rows.length - shown)}</button>}
			{(full || rows.length > RECENT) && <button className="moves-toggle" aria-expanded={full} onClick={toggle}>{full ? 'Mostrar só as últimas' : 'Ver extrato completo'}</button>}
		</section>
	);
}
