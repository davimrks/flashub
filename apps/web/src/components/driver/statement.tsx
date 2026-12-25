import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { date, number, type EvRecord } from '@/lib/ev';
import { directions, summarizeLedger, type Direction } from '@/lib/wallet-ledger';

const PAGE = 20;

/** One line of the statement. The sign and the words carry the meaning, not the colour. */
export function Movement({ row, hidden, wallet, full }: { row: EvRecord; hidden: boolean; wallet?: string; full?: boolean }) {
	const credit = row.amount > 0;
	return (
		<li className="move">
			<span className="move-sign" data-in={credit || undefined} aria-hidden="true">{credit ? '+' : '−'}</span>
			<span>
				<b>{row.reason}</b>
				<small>{credit ? 'Entrada' : 'Saída'} em {date(row.created)}{wallet && ', ' + wallet}{full && credit && row.expires && ', vale até ' + date(row.expires)}</small>
			</span>
			<strong>{hidden ? '••••' : (credit ? '+' : '−') + number(Math.abs(row.amount))} <small>{Math.abs(row.amount) === 1 && !hidden ? 'ponto' : 'pontos'}</small></strong>
		</li>
	);
}

/** Every movement, by program and direction. */
export function Statement({ movements, accounts, initial, hidden, onClose }: {
	movements: EvRecord[];
	accounts: { id: string; name: string }[];
	initial: string;
	hidden: boolean;
	onClose: () => void;
}) {
	const [account, setAccount] = useState(initial);
	const [direction, setDirection] = useState<Direction>('Todas');
	const [shown, setShown] = useState(PAGE);
	const { rows, credits, debits } = summarizeLedger(movements, account, direction);
	const total = { Todas: null, Entradas: credits, Saídas: debits };
	const names = new Map(accounts.map(a => [a.id, a.name]));
	return (
		<Dialog open onOpenChange={open => { if (!open) onClose(); }}>
			<DialogContent className="statement">
				<DialogTitle>Extrato de pontos</DialogTitle>
				<DialogDescription>{rows.length} {rows.length === 1 ? 'movimentação' : 'movimentações'}</DialogDescription>
				<label>
					<span>Programa</span>
					<select value={account} onChange={e => { setAccount(e.target.value); setShown(PAGE); }}>
						<option value="all">Todos os programas</option>
						{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
					</select>
				</label>
				<div className="statement-filter" role="group" aria-label="Tipo de movimentação">
					{directions.map(key => (
						<button key={key} aria-pressed={direction === key} onClick={() => { setDirection(key); setShown(PAGE); }}>
							{key}
							{total[key] !== null && account !== 'all' && <small>{hidden ? '••••' : number(total[key])}</small>}
						</button>
					))}
				</div>
				{rows.length ? (
					<ul aria-live="polite">{rows.slice(0, shown).map(p => <Movement key={p.id} row={p} hidden={hidden} full wallet={account === 'all' ? names.get(p.wallet) : undefined} />)}</ul>
				) : (
					<p className="statement-none">Nenhuma movimentação nesta seleção.</p>
				)}
				{rows.length > shown && <button className="btn" onClick={() => setShown(shown + PAGE)}>Mostrar mais {Math.min(PAGE, rows.length - shown)}</button>}
			</DialogContent>
		</Dialog>
	);
}
