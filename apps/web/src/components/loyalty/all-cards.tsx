import './manager.css';
import { useEffect, useState } from 'react';
import { errorText, evAction, number } from '@/lib/ev';
import { units, type LoyaltyCard } from '@/lib/loyalty';

type Row = Pick<LoyaltyCard, 'id' | 'owner' | 'name' | 'total' | 'prize'> & { active: boolean; stats: { open: number; waiting: number; used: number } };

/** Every loyalty card, for the administration. */
export function AllLoyaltyCards() {
	const [cards, setCards] = useState<Row[]>();
	const [error, setError] = useState('');
	const [busy, setBusy] = useState(false);
	const [revision, reload] = useState(0);
	useEffect(() => {
		let active = true;
		evAction('loyalty_manage', { all: true })
			.then((result) => { if (active) setCards(result.cards as Row[]); })
			// A server without loyalty cards does not know this action, so the section stays out.
			.catch((e) => { if (active && (e as { status?: number }).status !== 400) setError(errorText(e)); });
		return () => { active = false; };
	}, [revision]);
	async function toggle(card: Row) {
		if (card.active && !window.confirm('Pausar o cartão de ' + card.name + '? Os carimbos e os prêmios já ganhos continuam guardados.')) return;
		setBusy(true);
		setError('');
		try {
			await evAction('loyalty_toggle', { id: card.id, active: !card.active });
			reload((n) => n + 1);
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy(false);
		}
	}
	if (!cards && !error) return null;
	return (
		<section>
			<h2>Cartões fidelidade</h2>
			{error && <p className="error-box" role="alert">{error}</p>}
			{cards && !cards.length && <p>Nenhum cartão publicado. A operadora cria o dela em Fidelidade e recompensas. A loja cria em Cartão da loja.</p>}
			<ul className="loym-list">
				{cards?.map((c) => (
					<li key={c.id}>
						<span><b>{c.name}</b><small>{units(c.owner, c.total)} valem {c.prize.label}. {number(c.stats.open)} em andamento, {number(c.stats.waiting)} esperando uso, {number(c.stats.used)} usados em 30 dias.</small></span>
						<span className={'badge ' + (c.active ? 'badge-green' : 'badge-gray')}>{c.active ? 'Publicado' : 'Pausado'}</span>
						<button className="btn" disabled={busy} onClick={() => void toggle(c)}>{c.active ? 'Pausar' : 'Reativar'}</button>
					</li>
				))}
			</ul>
		</section>
	);
}
