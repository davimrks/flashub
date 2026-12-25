import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { errorText, evAction } from '@/lib/ev';
import { clock, type LoyaltyCard } from '@/lib/loyalty';
import type { useLoyalty } from './use-loyalty';

const EVERY = 4000;
type Stamped = { card: string; text: string };

/** The code the driver shows at the counter. While it is open, the screen watches for the new stamp. */
export function ShopPass({ loyalty, onStamp, onClose }: { loyalty: ReturnType<typeof useLoyalty>; onStamp: (card: string) => void; onClose: () => void }) {
	const [pass, setPass] = useState<{ code: string; ends: number }>();
	const [left, setLeft] = useState(0);
	const [error, setError] = useState('');
	const [stamped, setStamped] = useState<Stamped>();
	const [attempt, retry] = useState(0);
	const { reload } = loyalty;
	const before = useRef(snapshot(loyalty.cards, loyalty.prizes));
	const told = useRef(onStamp);
	told.current = onStamp;

	// A code lasts five minutes. When it ends, another one takes its place.
	useEffect(() => {
		if (stamped) return;
		let active = true;
		let timer = 0;
		async function next() {
			try {
				const result = await evAction('loyalty_pass');
				if (!active) return;
				const ends = Date.parse(String(result.until));
				setError('');
				setPass({ code: String(result.code), ends });
				timer = window.setTimeout(next, Math.max(5000, ends - Date.now() - 15000));
			} catch (e) {
				if (active) setError(errorText(e));
			}
		}
		void next();
		return () => { active = false; clearTimeout(timer); };
	}, [stamped, attempt]);

	useEffect(() => {
		if (!pass || stamped) return;
		const tick = () => setLeft(pass.ends - Date.now());
		tick();
		const timer = setInterval(tick, 1000);
		return () => clearInterval(timer);
	}, [pass, stamped]);

	useEffect(() => {
		if (stamped) return;
		let active = true;
		const timer = setInterval(async () => {
			if (document.hidden) return;
			const result = await reload();
			if (!active || !result) return;
			const now = snapshot(result.cards, result.prizes);
			const card = result.cards.find((c) => c.owner === 'shop' && (now.get(c.id) || 0) > (before.current.get(c.id) || 0));
			before.current = now;
			if (!card) return;
			setStamped({ card: card.id, text: card.done ? 'Carimbo ' + card.done + ' de ' + card.total + ' em ' + card.name + '.' : 'Cartão completo em ' + card.name + '. O prêmio está em Benefícios.' });
			told.current(card.id);
		}, EVERY);
		return () => { active = false; clearInterval(timer); };
	}, [stamped, reload]);

	return (
		<div className="loy-pass on-cream" role="region" aria-label="Código para carimbar">
			{stamped ? (
				<>
					<p className="loy-done" role="status"><Check size={26} strokeWidth={2.8} aria-hidden="true" /> {stamped.text}</p>
					<button className="btn" onClick={onClose}>Fechar</button>
				</>
			) : error ? (
				<>
					<p role="alert">{error}</p>
					<button className="btn" onClick={() => retry((n) => n + 1)}>Tentar de novo</button>
				</>
			) : (
				<>
					<p>Mostre no caixa depois de consumir</p>
					<strong aria-label={pass?.code.split('').join(' ')}>{pass ? pass.code.slice(0, 3) + ' ' + pass.code.slice(3) : '··· ···'}</strong>
					<p className="loy-clock">{pass ? 'Muda em ' + clock(left) : 'Criando o código…'}</p>
					<button className="btn" onClick={onClose}>Fechar código</button>
				</>
			)}
		</div>
	);
}

/** Every stamp a driver ever got in each card, so that completing one still counts as moving forward. */
function snapshot(cards: LoyaltyCard[], prizes: { card: string; total: number }[]) {
	return new Map(cards.map((c) => [c.id, c.done + prizes.filter((p) => p.card === c.id).reduce((n, p) => n + p.total, 0)]));
}
