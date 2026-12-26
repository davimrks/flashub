import './contests.css';
import { useEffect, useState, type ReactNode } from 'react';
import { Zap } from 'lucide-react';
import { errorText, evAction } from '@/lib/ev';
import { headline, kinds, periods, worth, type Contest, type Rules, type Sponsor } from '@/lib/contests';
import type { Drive } from '@/lib/rankings';
import { NetworkMark } from '../driver/network-mark';
import { operatorColor } from '../driver/reward-cards';

/** The contests as this person sees them, on the clock of the server. */
export function useContests(outside = 0) {
	const [list, setList] = useState<Contest[]>();
	const [drive, setDrive] = useState<Drive | ''>('');
	const [error, setError] = useState('');
	const [ahead, setAhead] = useState(0);
	const [round, setRound] = useState(0);
	const now = useClock(ahead);
	useEffect(() => {
		let active = true;
		evAction('contests').then(r => {
			if (!active) return;
			setAhead(Date.parse(String(r.now)) - Date.now());
			setDrive(r.drive as Drive | '');
			setList(r.contests as Contest[]);
			setError('');
		}).catch(e => { if (active) setError(navigator.onLine ? errorText(e) : 'Você está sem conexão. As disputas voltam quando a internet voltar.'); });
		return () => { active = false; };
	}, [round, outside]);
	return { list, drive, error, now, retry: () => setRound(n => n + 1) };
}

/** The time of the server, checked every few seconds so a countdown never lies by more than that. */
export function useClock(ahead: number) {
	const [, tick] = useState(0);
	useEffect(() => {
		const timer = setInterval(() => tick(n => n + 1), 10_000);
		return () => clearInterval(timer);
	}, []);
	return Date.now() + ahead;
}

export function SponsorMark({ sponsor }: { sponsor: Sponsor }) {
	if (!sponsor.company) return <span className="network-mark ct-flashub" aria-hidden="true"><Zap size={20} fill="currentColor" /></span>;
	return <NetworkMark name={sponsor.name} color={operatorColor(sponsor.color, sponsor.name)} id={sponsor.id} logo={sponsor.logo} />;
}
export const sponsored = (s: Sponsor) => (s.company ? s.name : 'Patrocinado pelo Flashub');

type Shown = Rules & { sponsor: Sponsor };
/** One contest. Cream when it is mine, dark when it is not. */
export function ContestCard({ c, tone, children, action }: { c: Shown; tone?: 'mine' | 'off'; children: ReactNode; action?: ReactNode }) {
	const [value, unit] = headline(c);
	const more = c.cents.length - 3;
	return (
		<article className="ct-card" data-tone={tone}>
			<header>
				<SponsorMark sponsor={c.sponsor} />
				<p><b>{sponsored(c.sponsor)}</b><span>{kinds[c.drive]}, {periods[c.period].toLowerCase()}</span></p>
			</header>
			<h3>{c.title}</h3>
			<p className="ct-pot">{value} <small>{unit}</small></p>
			<ol className="ct-places" aria-label="Prêmio de cada lugar">
				{c.cents.slice(0, 3).map((v, i) => <li key={i}><b>{i + 1}º</b> {worth(c.reward, v)}</li>)}
			</ol>
			{more > 0 && <p className="ct-more">e mais {more} {more === 1 ? 'lugar premiado' : 'lugares premiados'}</p>}
			<footer><div>{children}</div>{action}</footer>
		</article>
	);
}
