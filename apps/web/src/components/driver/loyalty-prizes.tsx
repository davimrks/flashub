import { useContext, useState } from 'react';
import { errorText, evAction } from '@/lib/ev';
import { waiting } from '@/lib/loyalty';
import { untilLabel } from '../hub';
import { cardColor } from '../loyalty/card';
import type { useLoyalty } from '../loyalty/use-loyalty';
import { Networks } from './benefit-parts';

/** Finished cards. The code only exists after the driver asks for it. */
export function LoyaltyPrizes({ loyalty, onCode }: { loyalty: ReturnType<typeof useLoyalty>; onCode: (id: string) => void }) {
	const { of } = useContext(Networks);
	const [busy, setBusy] = useState('');
	const [failure, setFailure] = useState({ id: '', text: '' });
	const prizes = waiting(loyalty.prizes);
	if (!prizes.length) return null;
	async function redeem(id: string) {
		if (busy) return;
		setBusy(id);
		setFailure({ id: '', text: '' });
		try {
			await evAction('loyalty_redeem', { id });
			await loyalty.reload();
			onCode(id);
		} catch (e) {
			setFailure({ id, text: errorText(e) });
		} finally {
			setBusy('');
		}
	}
	return (
		<section className="bn-you loy-prizes" aria-label="Prêmios dos seus cartões">
			{prizes.map(p => (
				<article className="loy-ticket" key={p.id} style={cardColor(p.owner, p.company && of(p.company).color)}>
					<div>
						<p>Cartão completo, {p.name}</p>
						<h2>{p.prize.label}</h2>
						<small>Resgate até {untilLabel(p.until)}</small>
					</div>
					<button className="btn" disabled={!!busy} onClick={() => void redeem(p.id)}>{busy === p.id ? 'Resgatando…' : 'Resgatar'}</button>
					{failure.id === p.id && <p role="alert">{failure.text}</p>}
				</article>
			))}
		</section>
	);
}
