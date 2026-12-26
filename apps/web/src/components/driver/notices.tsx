import './profile.css';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, Bell, Check, CheckCheck, Gift, Medal, Plug, Send, Stamp, Trophy, UserRound, Zap } from 'lucide-react';
import { destination, entryAction, groupNotices, noticeKinds, type NoticeEntry, type NoticeKind } from '@/lib/notices';
import { whenText } from '@/lib/network-format';
import { calm, useToast, type Notices } from './use-profile';

const icons: Record<NoticeKind, typeof Bell> = { recharge: Zap, medal: Medal, benefit: Gift, loyalty: Stamp, contest: Trophy, referral: Send, connection: Plug, account: UserRound, general: Bell };
const PAGE = 20;
const failed = 'Não deu para guardar essa mudança. Confira a internet e tente de novo.';

function Card({ entry, enter, wave, onMark }: { entry: NoticeEntry; enter: boolean; wave: number; onMark: (read: boolean) => void }) {
	const Icon = icons[entry.kind];
	const to = destination(entry);
	return (
		<li className="pf-notice" data-kind={entry.kind} data-new={!entry.read || undefined} data-enter={enter || undefined} style={wave ? { transitionDelay: wave + 'ms' } : undefined}>
			<span className="pf-sign" aria-hidden="true"><Icon size={26} /></span>
			<div>
				<p>{!entry.read && <span className="sr-only">Novo. </span>}{noticeKinds[entry.kind].name}, {whenText(entry.created)}</p>
				<h3>{entry.title}</h3>
				{entry.body && <p>{entry.body}</p>}
			</div>
			{to && <Link className={'pf-btn' + (entry.read ? '' : ' pf-dark')} to={to} onClick={() => { if (!entry.read) onMark(true); }}>{entryAction(entry)}</Link>}
			<button className="pf-check" aria-label={(entry.read ? 'Marcar como não visto: ' : 'Marcar como visto: ') + entry.title} title={entry.read ? 'Marcar como não visto' : 'Marcar como visto'} onClick={() => onMark(!entry.read)}>
				{entry.read ? <CheckCheck size={22} aria-hidden="true" /> : <Check size={22} aria-hidden="true" />}
			</button>
		</li>
	);
}

/** Everything the app told the person, each one with its place. */
export function DriverNotices({ notices: { list, arrived, mark }, error, back, onBack }: { notices: Notices; error: boolean; /** Names the screen the person came from. */ back: string; onBack: () => void }) {
	const exit = useRef<HTMLButtonElement>(null);
	const leave = useRef(onBack);
	useEffect(() => { leave.current = onBack; });
	useEffect(() => {
		const key = (e: KeyboardEvent) => {
			// A window on top closes first, by its own means.
			if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('[role=dialog]:not(.cookie-banner)')) return;
			leave.current();
		};
		window.addEventListener('keydown', key);
		return () => window.removeEventListener('keydown', key);
	}, []);
	const entries = useMemo(() => groupNotices(list), [list]);
	const [kind, setKind] = useState<NoticeKind | ''>('');
	const [limit, setLimit] = useState(PAGE);
	// While the wave passes, every card stays where it is.
	const [still, hold] = useState<NoticeEntry[] | null>(null);
	const { say, node } = useToast();
	useEffect(() => {
		if (!still) return;
		const timer = setTimeout(() => hold(null), 900);
		return () => clearTimeout(timer);
	}, [still]);
	const kinds = [...new Set(entries.map(e => e.kind))].sort((a, b) => Object.keys(noticeKinds).indexOf(a) - Object.keys(noticeKinds).indexOf(b));
	const chosen = kind && kinds.includes(kind) ? kind : '';
	const matching = (still ?? entries).filter(e => !chosen || e.kind === chosen);
	const unread = entries.filter(e => !e.read);
	// New ones first, so the first page never hides them behind old ones.
	const fresh = matching.filter(e => !e.read), old = matching.filter(e => e.read);
	const page = [...fresh, ...old].slice(0, limit);
	const parts = [['Novos', page.filter(e => !e.read)], ['Já vistos', page.filter(e => e.read)]] as const;

	const change = async (ids: string[], read: boolean) => { if (!await mark(ids, read)) say(failed); };
	async function all() {
		const ids = unread.flatMap(e => e.ids);
		if (!calm()) hold(entries);
		// The button leaves the screen with the last new notice.
		exit.current?.focus({ preventScroll: true });
		if (await mark(ids, true)) say('Todos marcados como vistos.', () => { hold(null); void change(ids, false); });
		else { hold(null); say(failed); }
	}
	return (
		<div className="pf-body pf-notices">
			<div className="pf-top">
				<button ref={exit} className="pf-btn pf-dark" onClick={onBack}><ArrowLeft size={20} aria-hidden="true" />{back}</button>
				{unread.length > 0 && <button className="pf-btn" onClick={() => void all()}><CheckCheck size={19} aria-hidden="true" />Marcar todos</button>}
			</div>
			<header>
				<h1>{!entries.length ? <>Nada <em>por aqui ainda.</em></> : unread.length ? <>{unread.length} {unread.length === 1 ? 'aviso' : 'avisos'} <em>para ver.</em></> : <>Tudo <em>visto.</em></>}</h1>
			</header>
			{!entries.length && <p className="pf-none">{error ? 'Não conseguimos carregar seus avisos agora. Atualize a página para tentar de novo.' : 'Quando uma recarga virar ponto, um vale for liberado ou um amigo entrar pelo seu convite, você fica sabendo aqui.'}</p>}
			{kinds.length > 1 && (
				<div className="pf-chips" role="group" aria-label="Tipo de aviso">
					<button aria-pressed={!chosen} onClick={() => { setKind(''); setLimit(PAGE); }}>Todos</button>
					{kinds.map(k => <button key={k} aria-pressed={chosen === k} onClick={() => { setKind(k); setLimit(PAGE); }}>{noticeKinds[k].plural}</button>)}
				</div>
			)}
			{parts.map(([title, cards]) => cards.length > 0 && (
				<section key={title}>
					<h2>{title}</h2>
					<ul>{cards.map((e, i) => <Card key={e.key} entry={still ? { ...e, read: true } : e} enter={e.ids.some(id => arrived.has(id))} wave={still ? Math.min(i, 9) * 60 : 0} onMark={read => void change(e.ids, read)} />)}</ul>
				</section>
			))}
			{matching.length > limit && <button className="pf-btn" onClick={() => setLimit(limit + PAGE)}>Mostrar mais {Math.min(PAGE, matching.length - limit)}</button>}
			{entries.length > 0 && <div className="pf-end">{unread.length ? 'Fim dos avisos.' : 'Você está em dia.'}<button className="pf-btn" onClick={onBack}>{back}</button></div>}
			{node}
		</div>
	);
}
