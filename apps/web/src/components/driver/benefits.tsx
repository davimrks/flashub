import './benefit-layout.css';
import { BenefitStations, NetworkMark } from './benefit-stations';
import { operatorColor } from './reward-cards';
import type { MapStation } from '@/lib/map-stations';
import { useEffect, useState } from 'react';
import { Link, useRevalidator, useSearchParams } from 'react-router';
import {
	LayoutGrid,
	List,
	ArrowRight,
	Ticket,
	Check,
	Zap,
	ChevronRight,
} from 'lucide-react';
import { evAction, errorText, number, date } from '@/lib/ev';
import type { WorkspaceData } from '@/lib/workspace-data';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '../ui/dialog';
import { useHub, Cover, untilLabel } from '../hub';
import { useInventory, Visual, categories } from '../garage-items';

export function BenefitsContent({
	workspace,
	onPrograms,
}: {
	workspace: WorkspaceData;
	onPrograms: () => void;
}) {
	const r = workspace.records,
		rv = useRevalidator(),
		hub = useHub(),
		garage = useInventory();
	const [params, setParams] = useSearchParams(),
		station = params.get('ponto') || '';
	const [listMode, setListMode] = useState(false);
	const [showBalances, toggleBalances] = useState(false);
	useEffect(() => {
		try {
			setListMode(localStorage.getItem('flashub.benefits.layout') === 'list');
		} catch {
			/* Storage is optional. */
		}
	}, []);
	function changeLayout(list: boolean) {
		setListMode(list);
		try {
			localStorage.setItem('flashub.benefits.layout', list ? 'list' : 'cards');
		} catch {
			/* Keep the selection in memory. */
		}
	}
	const [selected, select] = useState(''),
		[busy, wait] = useState(false);
	const [failure, fail] = useState(''),
		[code, show] = useState(''),
		[key, operation] = useState('');
	const type = params.get('tipo') || 'all';
	const scope = station
		? 'merchant'
		: ['merchant', 'operator', 'general', 'now'].includes(type)
			? type
			: 'all';
	const operators = hub.operators || [];
	const operator = operators.find(op => op.id === params.get('rede'))?.id || (operators.length === 1 ? operators[0].id : '');
	const wallets = r.wallets.filter(w => w.user === workspace.user?.id && w.scope === 'operator');
	const balanceFor = (id: string) => wallets.filter(w => w.company === id).reduce((sum, w) => sum + w.balance, 0);
	const network = (id: string, name: string) => {
		const brand = r.brands?.find(b => b.company === id);
		const program = r.programs.find(p => p.company === id && p.scope === 'operator');
		return <NetworkMark name={name} color={operatorColor(brand?.color, program?.name || name)} logo={brand?.logo} id={brand?.id} />;
	};
	const [places, setPlaces] = useState<MapStation[] | null>(null);
	const [failed, setFailed] = useState(false),
		[attempt, retry] = useState(0);
	useEffect(() => {
		if (scope !== 'merchant') return;
		const c = new AbortController();
		setFailed(false);
		setPlaces(null);
		fetch('/api/map/stations?catalogue=1', { method: 'POST', signal: c.signal })
			.then((res) => {
				if (!res.ok) throw Error();
				return res.json() as Promise<{ stations: MapStation[] }>;
			})
			.then(({ stations }) => {
				if (!c.signal.aborted)
					setPlaces(
						Array.from(new Map(stations.map((s) => [s.source_id, s])).values()).sort((a, b) =>
							a.name.localeCompare(b.name, 'pt-BR'),
						),
					);
			})
			.catch(() => {
				if (!c.signal.aborted) setFailed(true);
			});
		return () => c.abort();
	}, [scope, attempt]);
	function choose(tipo: string, extra: Record<string, string> = {}) {
		toggleBalances(false);
		setParams({ aba: 'beneficios', tipo, ...extra });
	}
	const local = places?.find((s) => s.id === station);
	const counts = new Map<string, number>();
	const cards = r.rewards.flatMap((x) => {
		const o = hub.offers.find((o) => o.reward === x.id),
			m = hub.merchants.find((m) => m.id === o?.merchant);
		const p = r.programs.find((p) => p.id === x.program),
			w = r.wallets.find((w) => w.program === x.program && w.user === workspace.user?.id);
		if (x.status !== 'active' || (x.station_id && (!m || m.station !== x.station_id))) return [];

		const linked =
			p?.scope === 'operator' && p.status === 'active' && operators.some((v) => v.id === p.company);
		if (x.stock > 0) {
			if (m) counts.set(m.station, (counts.get(m.station) || 0) + 1);
			if (linked) counts.set(p.company, (counts.get(p.company) || 0) + 1);
		}
		if (scope === 'merchant' && (!local || m?.station !== station)) return [];
		if (scope === 'operator' && (!linked || (operator && p.company !== operator))) return [];
		if (!m && p?.scope === 'operator' && !linked) return [];
		return [{ x, o, m, p, w, missing: Math.max(0, x.points_cost - (w?.balance || 0)) }];
	});
	const visible = cards.filter(
		({ p, x, w, missing, m }) =>
			scope === 'merchant' ||
			scope === 'operator' ||
			scope === 'all' ||
			(!m && scope === p?.scope) ||
			(scope === 'now' && w && !missing && x.stock > 0),
	);
	const skins =
		scope === 'merchant' || scope === 'operator'
			? []
			: garage.items.filter(
					(i) => i.active && (scope !== 'now' || (i.cost <= garage.balance && !i.owned)),
				);
	const item = cards.find((c) => c.x.id === selected);
	const coupons = r.redemptions.filter(
		(c) =>
			c.user === workspace.user?.id ||
			r.wallets.some((w) => w.id === c.wallet && w.user === workspace.user?.id),
	);
	async function redeem() {
		if (!item || busy) return;
		wait(true);
		fail('');
		try {
			const v = await evAction('redeem', {
				reward: item.x.id,
				wallet: item.w?.id,
				key,
				station: item.m?.station,
				points: item.x.points_cost,
			});
			show(String(v.code));
			rv.revalidate();
		} catch (e) {
			fail(errorText(e));
		} finally {
			wait(false);
		}
	}
	const availableCodes = coupons.filter(c => c.status === 'available').length;
	const groups = [
		{
			title: 'Comércios',
			hint: 'Cada oferta vale no eletroposto indicado.',
			offers: visible.filter(({ m }) => !!m),
			includeSkins: false,
		},
		{
			title: 'Flashub',
			hint: 'Use seus pontos Flashub para personalizar a garagem e o perfil.',
			offers: visible.filter(({ m, p }) => !m && p?.scope !== 'operator'),
			includeSkins: true,
		},
		{
			title: scope === 'operator' ? 'Exclusivos da rede' : 'Operadoras',
			hint: 'Use o saldo da carteira da rede indicada.',
			offers: visible.filter(({ m, p }) => !m && p?.scope === 'operator'),
			includeSkins: false,
		},
	];
	const gridFor = (offers: typeof visible, includeSkins: boolean) => (
		<div className="perk-grid">
			{offers.map(({ x, o, m, p, w, missing }) => (
				<article className="perk" key={x.id}>
					<Cover
						title={x.name}
						theme={o?.theme}
						photo={o?.photo}
						label={m?.place || p?.name || 'Flashub'}
					/>
					<div className="perk-copy">
						<small>
							{m?.name || x.financier} {m?.city && ' · ' + m.city}
						</small>
						<h2>{x.name}</h2>
						{m && scope === 'operator' && <small>Somente em {m.place} · {p?.name}</small>}
						<p>{x.description}</p>
						{o?.until && <small className="perk-until">Até {untilLabel(o.until)}</small>}
						<div className="perk-cost">
							<b>{x.points_cost ? number(x.points_cost) + ' pts' : 'Grátis'}</b>
							<span>{x.stock > 0 ? number(x.stock) + (x.stock === 1 ? ' disponível' : ' disponíveis') : 'Esgotado'}</span>
						</div>
						{w && x.points_cost > 0 && (
							<>
								<progress
									aria-label="Pontos acumulados"
									value={Math.min(x.points_cost, Math.max(0, w.balance))}
									max={x.points_cost}
								/>
								<small>
									{missing ? 'Faltam ' + number(missing) + ' pts' : 'Saldo suficiente'} · {p?.name}
								</small>
							</>
						)}
						<button
							className="btn btn-primary"
							onClick={() => {
								select(x.id);
								fail('');
								show('');
								operation(crypto.randomUUID());
							}}
						>
							{w && !missing && x.stock > 0 ? 'Ver e resgatar' : 'Ver benefício'} <ArrowRight size={17} />
						</button>
					</div>
				</article>
			))}
			{includeSkins &&
				skins.map((i) => (
					<Link className="perk perk-skin" key={i.id} to={'/motorista?aba=perfil&item=' + i.id}>
						<div className={'skin-scene skin-' + i.kind}>
							<Visual item={i} />
						</div>
						<div className="perk-copy">
							<small>Flashub · {categories[i.kind]}</small>
							<h2>{i.name}</h2>
							<p>
								{i.kind === 'cover'
									? 'Uma nova capa para o seu perfil.'
									: i.kind === 'light'
										? 'Mude a luz da sua garagem.'
										: i.kind === 'gate' ? 'Personalize o portão da garagem.' : i.kind === 'texture' ? 'Troque o piso e as paredes da sua garagem.' : 'Dê um toque pessoal ao seu avatar.'}
							</p>
							<div className="perk-cost">
								<b>{i.owned ? 'Na coleção' : i.cost ? number(i.cost) + ' pts' : 'Grátis'}</b>
								<span>{i.owned ? 'Permanente' : i.cost > garage.balance ? 'Faltam ' + number(i.cost - garage.balance) + ' pts' : 'Saldo suficiente'}</span>
							</div>
							<span className="btn">
								{i.owned ? 'Personalizar' : 'Ver na loja'} <ArrowRight size={16} />
							</span>
						</div>
					</Link>
				))}
		</div>
	);
	return (
		<main className="hub-page" data-layout={listMode ? 'list' : 'cards'}>
			<header className="benefit-intro">
				<div>
					<h1>Benefícios</h1>
					{scope === 'merchant' && wallets.length > 0 && (
						<button className="balance-toggle" aria-expanded={showBalances} aria-controls="other-balances"
							onClick={() => toggleBalances(!showBalances)}>
							{showBalances ? 'Ocultar saldos' : 'Outras carteiras'} <ChevronRight size={16} />
						</button>
					)}
					<p>
						{scope === 'merchant'
							? local ? 'Ofertas exclusivas deste eletroposto.' : 'Descubra ofertas nos eletropostos do mapa.'
							: scope === 'operator'
								? 'Escolha uma rede. Ofertas locais valem apenas no ponto indicado.'
								: scope === 'now'
									? 'Veja o que cabe no saldo de cada carteira.'
									: scope === 'general'
										? 'Personalize seu perfil e sua garagem com pontos Flashub.'
										: 'Resgate ofertas locais e itens para a garagem.'}
					</p>
				</div>
				<div className="balance-ticket">
					<div>
						<span><Zap size={16} fill="currentColor" /> Flashub Rewards</span>
						<strong>{number(garage.balance)} <small>pts</small></strong>
					</div>
					<a href="#meus-vales">
						<Ticket size={22} />
						<span>Meus códigos <strong>{availableCodes}</strong></span>
					</a>
				</div>
			</header>
			{scope !== 'operator' && wallets.length > 0 && (
				<nav id="other-balances" className="benefit-wallets" aria-label="Carteiras de operadoras" data-compact={scope === 'merchant' && !showBalances}>
					{wallets.map(w => {
						const op = operators.find(entry => entry.id === w.company);
						const label = r.programs.find(p => p.id === w.program)?.name || op?.name || 'Carteira da rede';
						return (
							<button key={w.id}
								onClick={() => op ? choose('operator', { rede: op.id }) : onPrograms()}>
								{network(w.company, op?.name || label)}
								<span>{label}<strong>{number(w.balance)} pts</strong></span>
								<ChevronRight size={16} />
							</button>
						);
					})}
				</nav>
			)}
			<section className="perk-controls">
				<div className="perk-toolbar">
					<div role="group" aria-label="Filtrar benefícios">
						{[
							['all', 'Todos'],
							['merchant', 'Comércios'],
							['operator', 'Operadoras'],
							['general', 'Flashub'],
							['now', 'Posso resgatar'],
						].map(([k, v]) => (
							<button key={k} aria-pressed={scope === k} onClick={() => choose(k)}>
								{v}
							</button>
						))}
					</div>
					<div className="perk-layout" role="group" aria-label="Visualização dos benefícios">
						<button title="Ver em cards" aria-label="Cards" aria-pressed={!listMode} onClick={() => changeLayout(false)}>
							<LayoutGrid size={17} />
							Cards
						</button>
						<button title="Ver em lista" aria-label="Lista" aria-pressed={listMode} onClick={() => changeLayout(true)}>
							<List size={18} />
							Lista
						</button>
					</div>
				</div>
				{scope === 'merchant' &&
					(failed ? (
						<button onClick={() => retry((i) => i + 1)}>
							Falha ao consultar o mapa. Tentar novamente
						</button>
					) : !places ? (
						<p role="status">Consultando o mapa…</p>
					) : (
						<BenefitStations
							stations={places}
							counts={counts}
							selected={local}
							onSelect={id => choose('merchant', id ? { ponto: id } : {})}
						/>
					))}
				{scope === 'operator' &&
					!hub.busy &&
					!hub.error &&
					(operators.length ? (
						<section className="perk-selector">
							<header>
								<h2>Suas operadoras</h2>
								{operator && operators.length > 1 && <button onClick={() => choose('operator')}>Ver todas</button>}
							</header>
							<div className="perk-options">
								{operators.map((op) => (
									<button
										className="perk-choice"
										key={op.id}
										aria-pressed={op.id === operator}
										onClick={() => choose('operator', op.id === operator ? {} : { rede: op.id })}
									>
										{network(op.id, op.name)}
										<span>
											<b>{op.name}</b>
											<small>{number(balanceFor(op.id))} pontos</small>
											<em>{counts.get(op.id) ? number(counts.get(op.id) || 0) + (counts.get(op.id) === 1 ? ' oferta' : ' ofertas') : 'Sem ofertas'}</em>
										</span>
										{op.id === operator ? <Check /> : <ChevronRight />}
									</button>
								))}
							</div>
						</section>
					) : (
						<p>
							Você ainda não tem operadoras vinculadas.{' '}
							<button onClick={onPrograms}>Ver programas</button>
						</p>
					))}
			</section>
			{hub.error && (
				<button className="error-box" onClick={hub.reload}>
					{hub.error} Tentar novamente
				</button>
			)}
			{hub.busy ? (
				<p role="status">Buscando parceiros…</p>
			) : visible.length || skins.length ? (
				scope === 'all' || scope === 'operator' ? (
					<>
						{(scope === 'operator' ? [groups[2], groups[0]] : groups).map(({ title, hint, offers, includeSkins }) =>
							offers.length || (includeSkins && skins.length) ? (
								<section key={title} className="benefit-group">
									<h2>{title} <span>{offers.length + (includeSkins ? skins.length : 0)}</span></h2>
									<p>{hint}</p>
									{gridFor(offers, includeSkins)}
								</section>
							) : null,
						)}
					</>
				) : (
					gridFor(visible, true)
				)
			) : (
				!hub.error &&
				!(scope === 'operator' && !operators.length) &&
				!(scope === 'merchant' && !station) &&
				(scope === 'merchant' ? (
					!failed &&
					places && (
						<p className="perk-empty">
							{local
								? 'Este eletroposto ainda não tem ofertas de comércios.'
								: station
									? 'Este ponto está indisponível. Escolha outro eletroposto.'
									: 'Escolha um eletroposto para ver as ofertas dos parceiros locais.'}
						</p>
					)
				) : (
					<div className="perk-empty">
						<p>{scope === 'now' ? 'Nenhum resgate disponível com o saldo atual.' : 'Nenhuma oferta disponível nesta seleção.'}</p>
						<button className="btn" onClick={() => choose('all')}>Ver todos os benefícios</button>
					</div>
				))
			)}
			{garage.error && <button onClick={garage.reload}>Recarregar loja</button>}
			<section id="meus-vales" tabIndex={-1}>
				<h2>Meus códigos</h2>
				{!coupons.length && <p>Seus códigos aparecem aqui depois do resgate.</p>}
				{coupons.map((c) => (
					<div className="hub-line" key={c.id}>
						<span>
							<b>{r.rewards.find((x) => x.id === c.reward)?.name || 'Benefício'}</b>
							<small>
								{date(c.created)} · {number(c.points_cost)} pts ·{' '}
								{c.status === 'available'
									? 'Disponível'
									: c.status === 'used'
										? 'Utilizado'
										: 'Estornado'}
							</small>
							{c.offer_place && (
								<details>
									<summary>Onde usar</summary>
									<p>{c.offer_place}</p>
									<p>{c.offer_terms}</p>
								</details>
							)}
						</span>
						<b>{c.code}</b>
					</div>
				))}
				{r.participations
					.filter((p) => p.coupon)
					.map((p) => (
						<div className="hub-line" key={p.id}>
							Campanha · {p.status === 'converted' ? 'Convertido' : 'Aguardando recarga'}
							<b>{r.coupons.find((c) => c.id === p.coupon)?.code || 'Cupom registrado'}</b>
						</div>
					))}
			</section>
			<Dialog
				open={!!item}
				onOpenChange={(v) => {
					if (!v && !busy) select('');
				}}
			>
				{item && (
					<DialogContent className="perk-modal">
						<DialogTitle>{item.x.name}</DialogTitle>
						<DialogDescription>
							{item.x.description || 'Confira os detalhes antes de usar seus pontos.'}
						</DialogDescription>
						{item.m && item.o && (
							<>
								<b>
									{item.m.name} · {item.m.address}
								</b>
								<p>
									Exclusivo do eletroposto {item.m.place} · {item.m.street}
								</p>
								<b>Resgate até {untilLabel(item.o.until)} · Brasília</b>
								<p style={{ whiteSpace: 'pre-line' }}>{item.o.terms}</p>
							</>
						)}
						{code ? (
							<div className="success-box" role="status">
								<Check />
								Apresente este código no balcão <strong>{code}</strong>
							</div>
						) : (
							<>
								<p>
									{item.p?.name} · {number(item.x.points_cost)} pontos · {item.x.stock} disponíveis
								</p>
								{item.w ? (
									<>
										<p>
											Saldo atual de {number(item.w.balance)} pts.{' '}
											{item.missing
												? 'Faltam ' + number(item.missing) + ' pts.'
												: 'Após o resgate você terá ' +
													number(item.w.balance - item.x.points_cost) +
													' pts.'}
										</p>
										<button
											className="btn btn-primary"
											disabled={busy || !!item.missing || !item.x.stock}
											onClick={redeem}
										>
											{busy ? 'Resgatando…' : 'Confirmar resgate'}
										</button>
									</>
								) : (
									<button className="btn btn-primary" onClick={onPrograms}>
										Participar do programa
									</button>
								)}
								{failure && <p role="alert">{failure}</p>}
							</>
						)}
					</DialogContent>
				)}
			</Dialog>
		</main>
	);
}
