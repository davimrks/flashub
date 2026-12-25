import './programs.css';
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, useRevalidator } from 'react-router';
import { ArrowRight, Eye, EyeOff, MapPin, Plug, Search } from 'lucide-react';
import { evAction, errorText, number, type EvRecord } from '@/lib/ev';
import { affordable, benefitParams, goalOf, listBenefits } from '@/lib/benefits';
import { levelOf } from '@/lib/wallet-ledger';
import type { WorkspaceData } from '@/lib/workspace-data';
import { useHub } from '../hub';
import { lacking } from './benefit-parts';
import { StampCard } from '../loyalty/card';
import { ShopPass } from '../loyalty/shop-pass';
import { useLoyalty } from '../loyalty/use-loyalty';
import { units, type LoyaltyCard } from '@/lib/loyalty';
import { HomeBonus } from './home-bonus';
import { Movement, Statement } from './statement';
import { FaceMark, faceInk, faceOf } from './wallet-face';

const RECENT = 4;
const MANY = 6;
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const rate = (p: EvRecord) => number(p.points_per_kwh) + (Number(p.points_per_kwh) === 1 ? ' ponto' : ' pontos');
const validity = (p: EvRecord) => (Number(p.validity_days) ? p.validity_days + (Number(p.validity_days) === 1 ? ' dia' : ' dias') : '');
const generalFirst = (a: { face: { general: boolean } }, b: { face: { general: boolean } }) => Number(b.face.general) - Number(a.face.general);

export function DriverPrograms({ initialWallet, stamping, workspace, onConnect, onJoinCampaign, joining }: {
	initialWallet: string;
	/** Open the code for the counter right away. */
	stamping: boolean;
	workspace: WorkspaceData;
	onConnect: () => void;
	onJoinCampaign: (id: string) => void;
	joining: boolean;
}) {
	const { records: r, user, now, needsVehicle } = workspace;
	const hub = useHub();
	const loyalty = useLoyalty();
	const revalidator = useRevalidator();
	const [active, setActive] = useState(() => r.wallets.find(w => w.id === initialWallet)?.program || '');
	const [hidden, setHidden] = useState(false);
	const [statement, setStatement] = useState(false);
	const [query, setQuery] = useState('');
	const [busy, setBusy] = useState('');
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const strip = useRef<HTMLUListElement>(null);

	const mine = r.wallets
		.filter(w => w.user === user?.id)
		.map(wallet => {
			const program = r.programs.find(p => p.id === wallet.program);
			return { id: wallet.program as string, wallet, program, on: program?.status === 'active', balance: Number(wallet.balance) || 0, face: faceOf(r, program, wallet) };
		})
		.sort((a, b) => Number(b.on) - Number(a.on) || generalFirst(a, b) || b.balance - a.balance || a.face.name.localeCompare(b.face.name, 'pt-BR'));
	const open = r.programs
		.filter(p => p.status === 'active' && !mine.some(m => m.id === p.id))
		.map(program => ({ program, face: faceOf(r, program) }))
		.sort((a, b) => generalFirst(a, b) || a.face.name.localeCompare(b.face.name, 'pt-BR'));
	const benefits = useMemo(
		() => (hub.busy || hub.error ? [] : listBenefits({ records: r, user, needsVehicle, operators: hub.operators, merchants: hub.merchants, offers: hub.offers })),
		[r, user, needsVehicle, hub.busy, hub.error, hub.operators, hub.merchants, hub.offers],
	);

	const cardOf = (m: Mine) => (m.face.general ? undefined : loyalty.cards.find(c => c.owner === 'network' && c.company === (m.program ?? m.wallet).company));
	const stampsOf = (m: Mine) => { const c = cardOf(m); return c && c.done + ' de ' + c.total; };
	const listed = mine.filter(m => plain(m.face.name).includes(plain(query)));
	const card = listed.find(m => m.id === active) ?? listed[0];
	const shown = (n: number) => (hidden ? '••••' : number(n));

	// On the phone the list is a strip: bring the chosen program into view without moving the page.
	useLayoutEffect(() => {
		const list = strip.current;
		const item = list?.querySelector<HTMLElement>('[aria-pressed=true]')?.parentElement;
		if (list && item) list.scrollLeft = item.offsetLeft - (list.clientWidth - item.clientWidth) / 2;
	}, [card?.id]);

	async function join(program: string, name: string) {
		setBusy(program);
		setError('');
		setNotice('');
		try {
			await evAction('program_join', { program });
			await Promise.all([revalidator.revalidate(), loyalty.reload()]);
			setQuery('');
			setActive(program);
			setNotice('Pronto. Agora você junta pontos em ' + name + '.');
		} catch (e) {
			setError(errorText(e));
		} finally {
			setBusy('');
		}
	}

	const joinable = open.length > 0 && (
		<section className="prog-open">
			<h2>{mine.length ? 'Você também pode participar' : 'Escolha onde juntar pontos'}</h2>
			<ul>
				{open.map(({ program, face }) => {
					const card = loyalty.cards.find(c => c.owner === 'network' && c.company === program.company);
					return (
					<li key={program.id}>
						<FaceMark face={face} />
						<span><b>{face.name}</b><small>{rate(program)} por kWh{validity(program) ? ', válidos por ' + validity(program) : ', sem prazo para usar'}</small>{card && <small>Cartão fidelidade: {units('network', card.total)} valem {card.prize.label}</small>}</span>
						<button className="prog-go" disabled={!!busy} onClick={() => join(program.id, face.name)}>{busy === program.id ? 'Entrando…' : 'Participar'}</button>
					</li>
					);
				})}
			</ul>
		</section>
	);

	const shops = <ShopCards loyalty={loyalty} stamping={stamping} />;

	return (
		<div className="prog">
			<header className="prog-top">
				<h1 className="page-title duo">Programas <em>que dão pontos.</em></h1>
				<div>
					{mine.length > 0 && <button onClick={() => setHidden(!hidden)}>{hidden ? <Eye size={19} aria-hidden="true" /> : <EyeOff size={19} aria-hidden="true" />} {hidden ? 'Mostrar' : 'Ocultar'} pontos</button>}
					<button onClick={onConnect}><Plug size={18} aria-hidden="true" /> Conexões</button>
				</div>
			</header>
			{error && <p className="error-box mb-4" role="alert">{error}</p>}
			<p role="status" className={notice ? 'success-box mb-4' : undefined}>{notice}</p>

			{!mine.length ? (
				<>
					<ol className="prog-steps">
						<li><b>1</b><span>Entre em um programa. É grátis.</span></li>
						<li><b>2</b><span>Recarregue na rede dele e junte pontos.</span></li>
						<li><b>3</b><span>Troque os pontos por benefícios.</span></li>
					</ol>
					{joinable || <p className="prog-none">Nenhum programa disponível agora.</p>}
					{shops}
				</>
			) : (
				<>
					<div className="prog-main">
						<section className="prog-mine">
							<h2>Meus programas</h2>
							{mine.length > MANY && (
								<label className="prog-search"><Search size={18} aria-hidden="true" /><input type="search" aria-label="Buscar nos meus programas" placeholder="Buscar programa" value={query} onChange={e => setQuery(e.target.value)} /></label>
							)}
							<ul ref={strip}>
								{listed.map(m => (
									<li key={m.id}>
										<button aria-pressed={m.id === card?.id} onClick={() => { setActive(m.id); setNotice(''); }}>
											<FaceMark face={m.face} />
											<span><i>{m.face.name}</i>{!m.on ? <small>Programa inativo</small> : stampsOf(m) && <small>Cartão: {stampsOf(m)}</small>}</span>
											<strong>{shown(m.balance)} <small>{m.balance === 1 && !hidden ? 'ponto' : 'pontos'}</small></strong>
										</button>
									</li>
								))}
							</ul>
							{!listed.length && <p className="prog-none">Nenhum programa com esse nome. <button className="home-link" onClick={() => setQuery('')}>Limpar busca</button></p>}
							{mine.length > 1 && <p>Cada saldo vale na própria rede.{mine[0].face.general && ' O Flashub Rewards vale nas redes participantes.'}</p>}
						</section>
						{card && <Selected key={card.id} {...{ card, hidden, shown, hub, workspace, joining, onJoinCampaign }} loyalty={cardOf(card)} goal={goalOf(benefits, card.id, now)} onStatement={() => setStatement(true)} />}
					</div>
					{shops}
					{joinable}
				</>
			)}
			{statement && card && <Statement movements={r.points} accounts={mine.map(m => ({ id: m.wallet.id, name: m.face.name }))} initial={card.wallet.id} hidden={hidden} onClose={() => setStatement(false)} />}
		</div>
	);
}

type Mine = { id: string; wallet: EvRecord; program?: EvRecord; on: boolean; balance: number; face: ReturnType<typeof faceOf> };

function Selected({ card, loyalty, goal, hidden, shown, hub, workspace, joining, onJoinCampaign, onStatement }: {
	card: Mine;
	loyalty?: LoyaltyCard;
	goal: ReturnType<typeof goalOf>;
	hidden: boolean;
	shown: (n: number) => string;
	hub: ReturnType<typeof useHub>;
	workspace: WorkspaceData;
	joining: boolean;
	onJoinCampaign: (id: string) => void;
	onStatement: () => void;
}) {
	const { records: r, user, now } = workspace;
	const [more, setMore] = useState(false);
	const { program, face, wallet } = card;
	const about = face.general ? 'Suas recargas nas redes participantes somam pontos aqui.' : r.brands?.find(b => b.company === wallet.company)?.description?.trim();
	const level = card.on ? levelOf(program?.tiers, card.balance) : null;
	const moves = r.points.filter(p => p.wallet === wallet.id);
	const drivers = new Set(r.drivers.filter(d => d.user === user?.id).map(d => d.id));
	const campaigns = face.general ? [] : r.campaigns.filter(c => c.company === wallet.company && c.status === 'active' && (!c.starts || Date.parse(c.starts) <= now) && (!c.ends || Date.parse(c.ends) >= now));
	const missions = face.general ? [] : r.missions.filter(m => m.company === wallet.company && m.status === 'active');
	const covered = goal && affordable(goal);
	return (
		<div className="prog-side">
			<section className="prog-card" aria-label={face.name} style={{ '--brand': face.color, '--on-brand': faceInk(face) } as CSSProperties}>
				<header><FaceMark face={face} /><h2>{face.name}</h2></header>
				<div className="prog-now">
					<strong>{shown(card.balance)} <small>{card.balance === 1 && !hidden ? 'ponto' : 'pontos'}</small></strong>
					{card.on && (
						<div className="prog-goal" aria-busy={hub.busy || undefined}>
							{hub.busy ? <p>Procurando benefícios…</p>
							: hub.error ? <p>Não deu para carregar os benefícios. <button onClick={hub.reload}>Tentar de novo</button></p>
							: !goal ? <p>Sem benefício para trocar por enquanto. Seus pontos continuam guardados.</p>
							: (
								<Link to={'/motorista?' + new URLSearchParams(benefitParams(goal))}>
									{hidden ? 'Benefício mais próximo' : goal.situation === 'fits' ? 'Já dá para resgatar' : covered ? 'Seu saldo já cobre' : lacking(goal.missing) + ' para'}
									<b>{goal.name}</b>
									{!hidden && !covered && <span className="prog-meter" aria-hidden="true"><i style={{ width: (100 * goal.balance) / goal.cost + '%' }} /></span>}
								</Link>
							)}
						</div>
					)}
				</div>
				{card.on && program ? (
					<footer>
						<Link className="prog-go" to={face.general ? '/motorista?aba=beneficios&tipo=general' : '/motorista?aba=beneficios&tipo=operator&rede=' + encodeURIComponent(wallet.company || program.company || '')}>Ver benefícios <ArrowRight size={19} aria-hidden="true" /></Link>
						<dl>
							<div><dt>A cada kWh</dt><dd>{rate(program)}</dd></div>
							<div><dt>Validade</dt><dd>{validity(program) || 'Sem prazo'}</dd></div>
							{level && <div><dt>Nível</dt><dd>{level.name}{level.next && !hidden && <small>{lacking(level.next.missing)} para {level.next.name}</small>}</dd></div>}
						</dl>
					</footer>
				) : <p>Este programa não está mais ativo. O extrato continua disponível.</p>}
			</section>
			{loyalty && (
				<StampCard card={loyalty} color={face.color} heading="h2">
					<p>{loyalty.live ? 'O carimbo entra sozinho quando a rede confirma a recarga.' : 'A rede pausou este cartão. Seus carimbos continuam guardados.'}</p>
				</StampCard>
			)}
			{about && <p className="prog-about" data-more={more || undefined}><span>{about}</span>{about.length > 150 && <button className="home-link" onClick={() => setMore(!more)}>{more ? 'Ler menos' : 'Ler mais'}</button>}</p>}
			<HomeBonus {...{ campaigns, missions, now }} busy={joining} onJoin={onJoinCampaign} participations={r.participations} charges={r.sessions.filter(s => s.status === 'confirmed' && drivers.has(s.driver))} />
			<section className="prog-moves">
				<header>
					<h2>Últimas movimentações</h2>
					<button className="home-link" onClick={onStatement}>Extrato completo</button>
				</header>
				{moves.length ? (
					<ul>{moves.slice(0, RECENT).map(p => <Movement key={p.id} row={p} hidden={hidden} />)}</ul>
				) : (
					<p className="prog-none">Nenhuma ainda. A primeira recarga confirmada aparece aqui. <Link className="home-link" to="/motorista?aba=mapa"><MapPin size={18} aria-hidden="true" /> Encontrar eletroposto</Link></p>
				)}
			</section>
		</div>
	);
}

const SHOPS = 4;

function ShopCards({ loyalty, stamping }: { loyalty: ReturnType<typeof useLoyalty>; stamping: boolean }) {
	const [open, setOpen] = useState(stamping);
	const [all, setAll] = useState(false);
	const [fresh, setFresh] = useState('');
	const section = useRef<HTMLElement>(null);
	const cards = loyalty.cards
		.filter(c => c.owner === 'shop')
		.sort((a, b) => Number(b.id === fresh) - Number(a.id === fresh) || b.done / b.total - a.done / a.total || a.name.localeCompare(b.name, 'pt-BR'));
	const ready = cards.length > 0;
	useLayoutEffect(() => {
		if (stamping && ready) section.current?.scrollIntoView();
	}, [stamping, ready]);
	if (loyalty.failed && !ready) return <p className="prog-none">Não deu para carregar os cartões fidelidade. <button className="home-link" onClick={() => void loyalty.reload()}>Tentar de novo</button></p>;
	if (!ready) return null;
	return (
		<section className="loy-shops" ref={section}>
			<header>
				<div>
					<h2>Cartões das lojas</h2>
					<p>Um carimbo por dia em cada loja. O mesmo código serve em todas.</p>
				</div>
				{!open && <button className="prog-go" onClick={() => { setFresh(''); setOpen(true); }}>Mostrar código no caixa</button>}
			</header>
			{open && <ShopPass loyalty={loyalty} onStamp={setFresh} onClose={() => setOpen(false)} />}
			<div className="loy-list">
				{(all ? cards : cards.slice(0, SHOPS)).map(c => (
					<StampCard key={c.id} card={c} fresh={c.id === fresh}>
						<p>{[c.place, c.near && 'junto ao eletroposto ' + c.near].filter(Boolean).join(', ')}.{!c.live ? ' Cartão pausado pela loja. Seus carimbos continuam guardados.' : c.today ? ' Carimbo de hoje já ganho.' : ''}</p>
					</StampCard>
				))}
			</div>
			{cards.length > SHOPS && <button className="home-link" onClick={() => setAll(!all)}>{all ? 'Mostrar menos' : 'Ver as ' + cards.length + ' lojas'}</button>}
		</section>
	);
}
