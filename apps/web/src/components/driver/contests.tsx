import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft, Check, ChevronDown, PauseCircle, RotateCw } from 'lucide-react';
import { ContestCard, sponsored, SponsorMark, useClock, useContests } from '@/components/contests/card';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { canJoin, dayOf, featured, filters, headline, lastDay, left, moment, pick, reason, stage, when, worth, zone, type Contest, type ContestBoard, type ContestEntry, type Filter } from '@/lib/contests';
import { date, errorText, evAction } from '@/lib/ev';
import { explain, podium } from '@/lib/rank-step';
import { drives, shortScore, type Drive } from '@/lib/rankings';
import type { WorkspaceData } from '@/lib/workspace-data';
import { CarArt } from './car-art';
import { Face, nameOf, RankPodium, useSlide } from './rank-board';
import { modelLabel, retiredVehicle, type Vehicle } from './vehicle';
import { useArrival } from './use-profile';

const LIST = '/motorista?aba=rankings&ver=disputas';
export const contestLink = (id: string) => '/motorista?aba=rankings&premio=' + id;
const toMap = <Link className="ct-go" to="/motorista?aba=mapa">Onde recarregar</Link>;
/** A real car of the category, for whoever drives the other kind or none. */
const stand: Record<'ev' | 'hybrid', Vehicle> = {
	ev: { brand: 'GWM', model: 'Ora 03', body: 'hatch', color: '#2988dc' },
	hybrid: { brand: 'GWM', model: 'Haval H6', body: 'suv', color: '#606b76' },
};

function useCar() {
	const [car, setCar] = useState<Vehicle | null>();
	useEffect(() => {
		let active = true;
		evAction('vehicle_get').then(r => { if (active) setCar(r.vehicle as Vehicle | null); }).catch(() => { if (active) setCar(null); });
		return () => { active = false; };
	}, []);
	return car && !retiredVehicle(car) ? car : car === undefined ? undefined : null;
}

function Countdown({ c, now }: { c: Contest; now: number }) {
	const s = stage(c, now);
	if (s === 'over') return <p className="ct-when">{when(c, now)}</p>;
	const { days, hours, minutes } = left(s === 'soon' ? c.start : c.end, now);
	const parts: [number, string][] = [[days, days === 1 ? 'dia' : 'dias'], [hours, hours === 1 ? 'hora' : 'horas'], [minutes, 'min']];
	return (
		<div className="ct-clock">
			<p>{s === 'soon' ? 'Começa em' : 'Termina em'}</p>
			<ul>{parts.map(([n, unit]) => <li key={unit}><b>{unit === 'min' || unit.startsWith('hora') ? String(n).padStart(2, '0') : n}</b> {unit}</li>)}</ul>
		</div>
	);
}

function Top({ c, now, car, back, onJoin }: { c: Contest; now: number; car?: Vehicle | null; back?: boolean; onJoin: () => void }) {
	const [value, unit] = headline(c);
	const Title = back ? 'h1' : 'h2';
	return (
		<section className="ct-top" data-inside={back || undefined}>
			{car !== undefined && <CarArt vehicle={car?.drive === c.drive ? car : stand[c.drive]} />}
			<div>
				{back && <Link className="ct-back" to={LIST}><ArrowLeft size={19} aria-hidden="true" />Todas as disputas</Link>}
				<Title>{c.title}</Title>
				<p className="ct-sponsor"><SponsorMark sponsor={c.sponsor} />{sponsored(c.sponsor)}</p>
				<p className="ct-value" data-long={value.length > 9 || undefined}>{value}</p>
				<p>{unit}, para {c.cents.length === 1 ? 'o primeiro lugar' : 'os ' + c.cents.length + ' primeiros'}</p>
				<Countdown c={c} now={now} />
				<div className="ct-acts">
					{canJoin(c, now) ? <button className="ct-go" onClick={onJoin}>{stage(c, now) === 'soon' ? 'Reservar meu lugar' : 'Quero participar'}</button> : !back && <Link className="ct-go" to={contestLink(c.id)}>Ver a tabela</Link>}
					{!back && canJoin(c, now) && <Link className="ct-link" to={contestLink(c.id)}>Ver a tabela</Link>}
				</div>
			</div>
		</section>
	);
}

/** The state of one contest in two lines, for its card. */
function Line({ c, now, drive }: { c: Contest; now: number; drive: Drive | '' }) {
	const s = stage(c, now);
	const m = c.mine;
	const crowd = c.people ? c.people + (c.people === 1 ? ' participante' : ' participantes') : 'Ninguém entrou ainda';
	if (s === 'over') return m?.position ? <><b>Você ficou em {m.position}º.</b><span>{m.received ? 'Prêmio pago.' : c.closed ? (m.paid ? 'Aguardando o pagamento.' : 'Resultado confirmado.') : 'Resultado em conferência.'}</span></> : <><b>{when(c, now)}</b><span>{crowd}</span></>;
	const paused = c.paused && <span>Pausada: {c.paused}</span>;
	if (m) {
		if (!m.position) return <><b>Você está dentro.</b><span>{s === 'soon' ? 'A contagem começa em ' + dayOf(c.start) + '.' : 'A próxima recarga já conta.'}</span>{paused}</>;
		return <><b>{m.tied ? 'Você divide o ' + m.position + 'º lugar.' : 'Você está em ' + m.position + 'º.'}</b><span>{m.paid ? 'Está valendo prêmio.' : m.gap ? 'Faltam ' + shortScore(c.metric, m.gap) + ' para o prêmio.' : 'Falta só o desempate para o prêmio.'}</span>{paused}</>;
	}
	const why = reason(c, drive);
	if (why) return <><b>{why.text}</b><span>{when(c, now)}</span>{paused}</>;
	return <><b>{when(c, now)}</b><span>{c.optin ? crowd : 'Todos participam, sem inscrição'}</span>{paused}</>;
}

function JoinSheet({ c, car, onClose, onDone }: { c: Contest | null; car?: Vehicle | null; onClose: () => void; onDone: (id: string) => void }) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	useEffect(() => setError(''), [c?.id]);
	const soon = !!c && Date.parse(c.start) > Date.now();
	async function join() {
		if (!c) return;
		setBusy(true);
		setError('');
		try {
			await evAction('contest_join', { id: c.id, version: c.version });
			onDone(c.id);
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy(false);
		}
	}
	return (
		<Dialog open={!!c} onOpenChange={v => { if (!v && !busy) onClose(); }}>
			<DialogContent className="ct-sheet">
				{c && (
					<>
						<DialogTitle>Entrar em {c.title}?</DialogTitle>
						<DialogDescription className="sr-only">Confira como a disputa conta antes de entrar.</DialogDescription>
						<ul>
							<li><b>{soon ? 'Conta a partir de ' + dayOf(c.start) : 'Conta a partir de agora'}</b>{soon ? 'Seu lugar fica reservado até lá.' : 'Recargas feitas antes de entrar não somam.'}</li>
							<li><b>{car ? 'Com o ' + car.brand + ' ' + modelLabel(car.brand, car.model) : 'Com o seu carro atual'}</b>Só recargas com carro {c.drive === 'ev' ? 'elétrico' : 'híbrido'} contam{c.sponsor.company ? ', feitas na ' + c.sponsor.name : ''}.</li>
							<li><b>Participar é grátis</b>Seu nome aparece na tabela conforme a sua privacidade.</li>
						</ul>
						{error && <p className="error-box" role="alert">{error}</p>}
						<button className="ct-go" disabled={busy} onClick={join}>{busy ? 'Entrando…' : 'Entrar na disputa'}</button>
						<button className="ct-no" disabled={busy} onClick={onClose}>Agora não</button>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
}

/** Every contest: the biggest within reach on top, then the ones I am in. */
function ContestList({ car }: { car?: Vehicle | null }) {
	const { list, drive, error, now, retry } = useContests();
	const [filter, setFilter] = useState<Filter>('all');
	const [joining, setJoining] = useState<Contest | null>(null);
	const navigate = useNavigate();
	useEffect(() => {
		if (!error) return;
		window.addEventListener('online', retry);
		return () => window.removeEventListener('online', retry);
	});
	if (error && !list) return <section className="ct-empty"><h1 className="duo">As disputas <em>não carregaram.</em></h1><p role="alert">{error}</p><button className="ct-go" onClick={retry}>Tentar de novo</button></section>;
	if (!list) return <div className="ct-top ct-hold" role="status"><span className="sr-only">Carregando as disputas</span></div>;
	const top = featured(list, now);
	const shown = pick(list, filter, now);
	return (
		<>
			<h1 className="sr-only">Disputas com prêmio</h1>
			{top ? <Top c={top} now={now} car={car} onJoin={() => setJoining(top)} /> : (
				<section className="ct-empty">
					<h2 className="duo">Nenhuma disputa <em>aberta agora.</em></h2>
					<p>Em uma disputa, você entra se quiser, recarrega e concorre a dinheiro, saldo ou pontos. Quando uma abrir, ela aparece aqui.</p>
					<Link className="ct-go" to="/motorista?aba=rankings">Ver o Ranking livre</Link>
				</section>
			)}
			{!!list.length && (
				<>
					<div className="ct-filters" role="group" aria-label="Mostrar disputas">
						{(Object.entries(filters) as [Filter, string][]).map(([id, label]) => <button key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
					</div>
					{shown.length ? (
						<div className="ct-list">
							{shown.map(c => (
								<ContestCard
									key={c.id} c={c} tone={c.mine && stage(c, now) !== 'over' ? 'mine' : canJoin(c, now) ? undefined : 'off'}
									action={canJoin(c, now)
										? <button className="ct-go" onClick={() => setJoining(c)}>{stage(c, now) === 'soon' ? 'Reservar lugar' : 'Participar'}</button>
										: <Link className="ct-go" to={contestLink(c.id)}>{stage(c, now) === 'over' ? 'Ver resultado' : stage(c, now) === 'soon' ? 'Ver as regras' : 'Ver a tabela'}</Link>}
								>
									<Line c={c} now={now} drive={drive} />
								</ContestCard>
							))}
						</div>
					) : <p className="ct-none" role="status">{{ all: 'Nenhuma disputa aberta agora.', open: 'Nenhuma disputa aberta para o seu carro agora.', mine: 'Você ainda não entrou em nenhuma disputa.', ev: 'Nenhuma disputa de elétricos agora.', hybrid: 'Nenhuma disputa de híbridos agora.', over: 'Nenhuma disputa terminou ainda.' }[filter]}</p>}
				</>
			)}
			<JoinSheet c={joining} car={car} onClose={() => { setJoining(null); retry(); }} onDone={id => navigate(contestLink(id), { state: { joined: true } })} />
		</>
	);
}

function Row({ e, c, over }: { e: ContestEntry; c: Contest; over: boolean }) {
	const places = c.cents.length;
	const charged = e.days.filter(Boolean).length;
	return (
		<li data-key={e.key} data-item={e.isMe ? 'eu' : undefined} data-me={e.isMe || undefined} data-zone={zone(e.position, places)}>
			<b className="ct-pos">{e.position}º</b>
			<Face e={e} />
			<span className="ct-who"><b>{nameOf(e)}</b><small>{e.vehicle || drives[c.drive]}{e.tied ? ', empate' : ''}</small></span>
			{c.metric !== 'charges' && <span className="ct-count"><span className="sr-only">Recargas: </span>{e.charges}</span>}
			<b className="ct-score">{shortScore(c.metric, e.score)}</b>
			{!over && <span className="ct-days"><span className="sr-only">Recarregou em {charged} dos últimos 5 dias</span>{e.days.map((on, i) => <i key={i} data-on={on || undefined} aria-hidden="true" />)}</span>}
			<span className="ct-pay">{e.position > places ? '' : e.tied ? 'Dividido' : worth(c.reward, c.cents[e.position - 1])}</span>
		</li>
	);
}

const metricColumn = { kwh: 'Energia', charges: 'Recargas', units: 'Eletropostos', co2: 'CO₂ evitado', economy: 'Economia' };

function Table({ board, loading, failed, onMore, onRefresh, onPrivacy, now }: { board: ContestBoard; loading: boolean; failed: boolean; onMore?: () => void; onRefresh: () => void; onPrivacy: () => void; now: number }) {
	const { contest: c, entries, total, me } = board;
	const places = c.cents.length;
	const over = stage(c, now) === 'over';
	const columns = { 'data-short': c.metric === 'charges' || undefined, 'data-over': over || undefined };
	const list = useSlide(entries.map(e => e.key).join());
	const mine = me && !entries.some(e => e.isMe) ? me : null;
	// The line only exists when there is someone on each side of it.
	const cut = entries.findIndex((e, i) => i > 0 && e.position > places && entries[i - 1].position <= places);
	const waiting = c.optin ? c.people - total : 0;
	useArrival(true);
	const seen = new Date(board.now).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
	return (
		<section className="ct-table">
			<header>
				<div><h2>Classificação</h2><p>{c.people} {c.people === 1 ? 'participante' : 'participantes'}{waiting > 0 && ', ' + waiting + ' ainda sem recarga'}</p></div>
				<button onClick={onRefresh} disabled={loading}><RotateCw size={18} aria-hidden="true" />{loading ? 'Atualizando…' : 'Atualizar'}<small>{failed ? 'Não atualizou. Dados das ' + seen : 'às ' + seen}</small></button>
			</header>
			{entries.length ? (
				<>
					<div className="ct-head" aria-hidden="true" {...columns}><span /><span>Participante</span>{c.metric !== 'charges' && <span>Recargas</span>}<span>{metricColumn[c.metric]}</span>{!over && <span>Últimos 5 dias</span>}<span>Prêmio</span></div>
					<ol ref={list} {...columns}>
						{entries.flatMap((e, i) => [i === cut && <li key="cut" className="ct-cut"><span>Linha do prêmio</span></li>, <Row key={e.key} e={e} c={c} over={over} />])}
						{mine && <Row key="mine" e={mine} c={c} over={over} />}
					</ol>
					{onMore && <button className="ct-link ct-next" disabled={loading} onClick={onMore}>Carregar mais</button>}
					<p className="ct-legend"><span data-of="paid">Zona de prêmio</span>{!over && <><span data-of="near">Na cola</span><span data-of="day">Dia com recarga</span></>}</p>
				</>
			) : <p className="ct-none">{stage(c, now) === 'soon' ? 'A tabela aparece em ' + dayOf(c.start) + ', quando a contagem começar.' : stage(c, now) === 'over' ? 'Ninguém teve recarga válida nesta disputa.' : 'Ninguém pontuou ainda. A primeira recarga válida abre a tabela.'}</p>}
			<p className="ct-hint">Quem prefere não aparecer fica como participante anônimo. <button onClick={onPrivacy}>Mudar em Meus dados</button></p>
		</section>
	);
}

const sparks = Array.from({ length: 14 }, (_, i) => ({ '--x': Math.cos(i * 2.4) * (110 + (i % 4) * 40) + 'px', '--y': Math.sin(i * 2.4) * (60 + (i % 3) * 30) + 'px' }) as CSSProperties);

/** Remembers my position on this device, only to notice what really changed. */
function sinceLast(user: string, c: Contest) {
	try {
		const key = 'flashub:contest:' + user + ':' + c.id;
		const before = Number(localStorage.getItem(key)) || undefined;
		if (c.mine?.position) localStorage.setItem(key, String(c.mine.position));
		return c.mine?.tied ? null : moment(before, c.mine?.position, c.cents.length);
	} catch {
		return null;
	}
}

function MyPlace({ board, now, joined, event }: { board: ContestBoard; now: number; joined: boolean; event: 'prize' | 'up' | null }) {
	const { contest: c, drive } = board;
	const m = c.mine;
	const s = stage(c, now);
	const kind = c.drive === 'ev' ? 'elétrico' : 'híbrido';
	if (!m) {
		const why = s === 'over' ? null : reason(c, drive);
		if (why) return <section className="ct-mine" data-quiet><p><b>{why.text}</b>Você pode acompanhar a tabela.</p>{why.to && <Link className="ct-go" to={why.to}>{why.label}</Link>}</section>;
		if (!c.optin && s !== 'over') return <section className="ct-mine" data-quiet><p><b>Todos participam desta disputa.</b>Sua próxima recarga confirmada com carro {kind} já conta.</p>{toMap}</section>;
		return null;
	}
	const since = m.joined ? 'Você entrou em ' + dayOf(m.joined) + (Date.parse(m.joined) < Date.parse(c.start) ? '. Contam as recargas desde ' + dayOf(c.start) + '.' : '. Contam as recargas desde então.') : 'Contam as recargas do período inteiro.';
	const swapped = s !== 'over' && drive && drive !== c.drive && <p className="ct-note">Seu carro atual é {drive === 'ev' ? 'elétrico' : 'híbrido'}. O que já contou continua valendo, mas novas recargas não somam aqui.</p>;
	if (!m.position) {
		return (
			<section className="ct-mine" data-joined={joined || undefined}>
				<strong aria-hidden="true"><Check size={46} strokeWidth={3} /></strong>
				<div><p role="status"><b>{s === 'over' ? 'Você não pontuou nesta disputa.' : 'Você está dentro.'}</b>{s === 'over' ? 'Nenhuma recarga válida entrou na conta.' : s === 'soon' ? 'A contagem começa em ' + dayOf(c.start) + '.' : 'A próxima recarga já conta.'}</p>{swapped}</div>
				{s !== 'over' && !swapped && toMap}
				{joined && <Sparks />}
			</section>
		);
	}
	const share = m.paid ? 100 : m.target ? Math.max(3, Math.min(97, Math.round(((m.score ?? 0) / m.target) * 100))) : 0;
	const prize = m.position <= c.cents.length ? worth(c.reward, c.cents[m.position - 1]) : '';
	const by = c.sponsor.company ? 'por ' + c.sponsor.name : 'pelo Flashub';
	const [title, text] = s === 'over'
		? m.amount ? m.received ? ['Você ganhou ' + worth(c.reward, m.amount) + '.', c.reward === 'points' ? 'Os pontos já estão na sua carteira.' : 'Prêmio marcado como pago em ' + date(m.received) + '.'] : ['Você ganhou ' + worth(c.reward, m.amount) + '.', 'Resultado confirmado. Agora falta o pagamento, feito ' + by + '.']
			: c.closed ? ['Você ficou em ' + m.position + 'º.', 'O resultado está confirmado.']
			: m.paid ? ['Você terminou na zona de prêmio.', 'Resultado em conferência ' + by + '. O prêmio sai depois dela.'] : ['Você ficou em ' + m.position + 'º.', 'O resultado está em conferência.']
		: m.tied ? ['Você divide o ' + m.position + 'º lugar.', m.paid ? 'Se terminar assim, o prêmio é dividido na conferência.' : 'A próxima recarga pode decidir.']
		: m.paid ? ['Se terminasse agora, ' + prize + ' ' + (c.reward === 'points' ? 'seriam seus.' : 'seria seu.'), m.gap ? 'São ' + shortScore(c.metric, m.gap) + ' de vantagem sobre quem está fora do prêmio.' : m.gap === 0 ? 'Quem está logo atrás tem o mesmo resultado. O desempate segura você aqui.' : 'Ninguém está fora da zona de prêmio ainda.']
		: [m.gap ? 'Faltam ' + shortScore(c.metric, m.gap) + ' para o prêmio.' : 'Falta só o desempate para o prêmio.', since];
	return (
		<section className="ct-mine" data-event={event || undefined}>
			<strong>{m.position}º<span className="sr-only">, a sua posição</span></strong>
			<div>
				{event && s === 'open' && <p className="ct-event" role="status">{event === 'prize' ? 'Você entrou na zona de prêmio' : 'Você subiu desde a última visita'}</p>}
				<p><b>{title}</b>{text}{m.paid && s === 'open' && <> {since}</>}</p>
				{s === 'open' && !m.paid && <div className="ct-bar" role="img" aria-label={share + '% do caminho até o prêmio'}><i style={{ '--share': share / 100 } as CSSProperties} /></div>}
				{swapped}
			</div>
			{s !== 'over' && !swapped && toMap}
			{((event && s === 'open') || (s === 'over' && !!m.amount)) && <Sparks />}
		</section>
	);
}
const Sparks = () => <span className="ct-sparks" aria-hidden="true">{sparks.map((style, i) => <i key={i} style={style} />)}</span>;

function RulesOf({ c, now, onLeave }: { c: Contest; now: number; onLeave: () => void }) {
	const { rule, estimate } = explain(c.metric);
	const paidBy = c.sponsor.company ? c.sponsor.name : 'Flashub';
	return (
		<details className="ct-rules">
			<summary>Regras completas <ChevronDown size={20} aria-hidden="true" /></summary>
			<dl>
				<div><dt>Período</dt><dd>De {dayOf(c.start)} a {lastDay(c.end)}, no horário de Brasília.{c.repeat && ' Quando termina, começa outra igual, e é preciso entrar de novo.'}</dd></div>
				<div><dt>Quem vence</dt><dd>{rule}.{estimate && ' ' + estimate}</dd></div>
				<div><dt>O que conta</dt><dd>Recargas confirmadas com carro {c.drive === 'ev' ? 'elétrico' : 'híbrido'}{c.sponsor.company ? ', feitas na ' + c.sponsor.name : ', em qualquer rede participante'}{c.optin ? ', depois da sua entrada.' : ', no período inteiro.'} Uma recarga cancelada sai da conta.</dd></div>
				<div><dt>Troca de carro</dt><dd>O que já contou continua. Recarga com carro de outra categoria não soma.</dd></div>
				<div><dt>Empate</dt><dd>{c.ties.length ? 'Fica na frente quem tiver mais ' + c.ties.map(t => ({ kwh: 'energia', charges: 'recargas', units: 'eletropostos diferentes' })[t as 'kwh']).join(' e, depois, mais ') + '. ' : ''}Se continuar igual, os lugares dividem os prêmios deles na conferência.</dd></div>
				<div><dt>Prêmio</dt><dd>
					<ol>{c.cents.map((v, i) => <li key={i}>{i + 1}º lugar <b>{worth(c.reward, v)}</b></li>)}</ol>
					{c.reward === 'points' ? 'Os pontos caem na carteira depois da conferência do resultado.' : c.sponsor.company ? paidBy + ' confere o resultado e entrega o prêmio. O Flashub não movimenta esse valor.' : 'O Flashub confere o resultado e entrega o prêmio.'}
				</dd></div>
				{c.note && <div><dt>Entrega</dt><dd className="ct-instructions">{c.note}</dd></div>}
			</dl>
			{c.optin && c.mine && stage(c, now) !== 'over' && <button className="ct-link" onClick={onLeave}>Sair da disputa</button>}
		</details>
	);
}

function ContestDetail({ id, car, user, onPrivacy }: { id: string; car?: Vehicle | null; user: string; onPrivacy: () => void }) {
	const [board, setBoard] = useState<ContestBoard>();
	const [ahead, setAhead] = useState(0);
	const [error, setError] = useState('');
	const [loading, setLoading] = useState(true);
	const [round, setRound] = useState(0);
	const [joining, setJoining] = useState(false);
	const [leaving, setLeaving] = useState(false);
	const [fresh, setFresh] = useState(false);
	const [event, setEvent] = useState<'prize' | 'up' | null>(null);
	const now = useClock(ahead);
	const again = () => setRound(n => n + 1);
	// Read once: coming back to this address later is not joining again.
	useEffect(() => {
		if (!history.state?.usr?.joined) return;
		setFresh(true);
		history.replaceState({ ...history.state, usr: null }, '');
	}, []);
	useEffect(() => {
		let active = true;
		setLoading(true);
		evAction('contest', { id }).then(r => {
			if (!active) return;
			const next = r as unknown as ContestBoard;
			setAhead(Date.parse(next.now) - Date.now());
			setBoard(next);
			setEvent(e => sinceLast(user, next.contest) ?? e);
			setError('');
		}).catch(e => { if (active) setError(navigator.onLine ? errorText(e) : 'Você está sem conexão.'); }).finally(() => { if (active) setLoading(false); });
		return () => { active = false; };
	}, [id, round, user]);
	useEffect(() => {
		window.addEventListener('online', again);
		return () => window.removeEventListener('online', again);
	}, []);
	// It opens or ends while the person is looking.
	const s = board && stage(board.contest, now);
	const before = useRef(s);
	useEffect(() => {
		if (before.current && before.current !== s) again();
		before.current = s;
	}, [s]);

	if (!board) return error ? <section className="ct-empty"><Link className="ct-back" to={LIST}><ArrowLeft size={19} aria-hidden="true" />Todas as disputas</Link><h1 className="duo">Esta disputa <em>não abriu.</em></h1><p role="alert">{error}</p><button className="ct-go" onClick={again} disabled={loading}>{loading ? 'Tentando…' : 'Tentar de novo'}</button></section>
		: <div className="ct-top ct-hold" role="status"><span className="sr-only">Carregando a disputa</span></div>;
	const { contest: c, entries, total } = board;
	const stand3 = s === 'over' ? podium(entries) : [];
	async function more() {
		setLoading(true);
		try {
			const next = (await evAction('contest', { id, offset: entries.length })) as unknown as ContestBoard;
			const known = new Set(entries.map(e => e.key));
			setBoard(b => (b && b === board ? { ...b, entries: [...b.entries, ...next.entries.filter(e => !known.has(e.key))], total: next.entries.length ? b.total : b.entries.length } : b));
		} catch (e) {
			setError(errorText(e));
		} finally {
			setLoading(false);
		}
	}
	async function leave() {
		setLoading(true);
		try {
			await evAction('contest_leave', { id });
			setLeaving(false);
			setFresh(false);
			setEvent(null);
			again();
		} catch (e) {
			setError(errorText(e));
			setLeaving(false);
			setLoading(false);
		}
	}
	return (
		<>
			<Top c={c} now={now} car={car} back onJoin={() => setJoining(true)} />
			{c.paused && <p className="ct-paused" role="status"><PauseCircle size={22} aria-hidden="true" /><span><b>Disputa pausada.</b> {c.paused} As recargas de quem está dentro continuam contando.</span></p>}
			<MyPlace board={board} now={now} joined={fresh} event={event} />
			{stand3.length === 3 && <RankPodium entries={stand3} metric={c.metric} />}
			<Table board={board} loading={loading} failed={!!error} now={now} onRefresh={again} onPrivacy={onPrivacy} onMore={entries.length < total ? more : undefined} />
			<RulesOf c={c} now={now} onLeave={() => setLeaving(true)} />
			<JoinSheet c={joining ? c : null} car={car} onClose={() => { setJoining(false); again(); }} onDone={() => { setJoining(false); setFresh(true); again(); window.scrollTo({ top: 0 }); }} />
			<Dialog open={leaving} onOpenChange={setLeaving}>
				<DialogContent className="ct-sheet">
					<DialogTitle>Sair de {c.title}?</DialogTitle>
					<DialogDescription>Você sai da tabela agora. Se voltar, recomeça do zero: o que já contou não volta.</DialogDescription>
					<button className="ct-go" disabled={loading} onClick={() => setLeaving(false)}>Continuar na disputa</button>
					<button className="ct-no" disabled={loading} onClick={leave}>Sair da disputa</button>
				</DialogContent>
			</Dialog>
		</>
	);
}

export function DriverContests({ workspace, onData }: { workspace: WorkspaceData; onData: () => void }) {
	const [params] = useSearchParams();
	const car = useCar();
	const id = params.get('premio');
	return <div className="ct">{id ? <ContestDetail key={id} id={id} car={car} user={workspace.user?.id ?? ''} onPrivacy={onData} /> : <ContestList car={car} />}</div>;
}
