import './benefit-layout.css';
import { normalizeMapText } from '@/lib/map-catalogue';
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
	Search,
	MapPin,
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
	const operator = operators.length === 1 ? operators[0].id : params.get('rede') || '';
	const [places, setPlaces] = useState<MapStation[] | null>(null),
		[term, search] = useState('');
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
		search('');
		setParams({ aba: 'beneficios', tipo, ...extra });
	}
	const local = places?.find((s) => s.id === station);
	const [browsing, browse] = useState(false);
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
			if (!m && linked) counts.set(p.company, (counts.get(p.company) || 0) + 1);
		}
		if (scope === 'merchant' && (!local || m?.station !== station)) return [];
		if (scope === 'operator' && (m || !linked || p.company !== operator)) return [];
		if (!m && p?.scope === 'operator' && !linked) return [];
		return [{ x, o, m, p, w, missing: Math.max(0, x.points_cost - (w?.balance || 0)) }];
	});
	const sorted = [...(places || [])].sort((a, b) => (counts.get(b.id) || 0) - (counts.get(a.id) || 0));
	const filtered = sorted.filter((s) =>
		normalizeMapText([s.name, s.city, s.state, s.address, s.operator_name].join(' ')).includes(
			normalizeMapText(term),
		),
	);
	const countLabel = (n: number) => (n === 1 ? '1 oferta' : n ? n + ' ofertas' : 'Sem ofertas');
	function pointButton(s: MapStation) {
		const n = counts.get(s.id) || 0;
		return (
			<button
				key={s.id}
				className="perk-choice"
				aria-pressed={station === s.id}
				onClick={() => {
					choose('merchant', { ponto: s.id });
					browse(false);
				}}
			>
				<span className="network-mark">
					<MapPin size={21} />
				</span>
				<span>
					<b>{s.name}</b>
					<small>{[s.city, s.state, s.address].filter(Boolean).join(' · ')}</small>
					<em className={n ? '' : 'muted'}>{countLabel(n)}</em>
				</span>
				{s.id === station ? <Check /> : <ChevronRight />}
			</button>
		);
	}
	const visible = cards.filter(
		({ p, x, w, missing, m }) =>
			scope === 'merchant' ||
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
			title: 'Operadoras',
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
										: 'Dê um toque pessoal ao seu avatar.'}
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
					<p>
						{scope === 'merchant'
							? local ? 'Ofertas exclusivas deste eletroposto.' : 'Escolha um eletroposto para descobrir os parceiros locais.'
							: scope === 'operator'
								? 'Escolha uma rede para usar o saldo da operadora.'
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
						<section className="perk-selector">
							<header>
								<h2>{local ? 'Eletroposto selecionado' : 'Escolha onde recarregar'}</h2>
								<button
									onClick={() => {
										search('');
										browse(true);
									}}
								>
									{local ? 'Trocar eletroposto' : 'Ver todos (' + places.length + ')'}{' '}
									<ChevronRight size={16} />
								</button>
							</header>
							<div className="perk-options">
								{(local ? [local] : sorted.slice(0, 3)).map(pointButton)}
							</div>
							<Dialog open={browsing} onOpenChange={browse}>
								<DialogContent className="station-browser">
									<DialogTitle>Escolha o eletroposto</DialogTitle>
									<DialogDescription>Os pontos com mais ofertas aparecem primeiro.</DialogDescription>
									<label>
										<Search size={18} />
										<input
											type="search"
											aria-label="Filtrar eletropostos"
											placeholder="Nome, cidade ou endereço"
											value={term}
											onChange={(e) => search(e.target.value)}
										/>
									</label>
									<div className="perk-options">
										{filtered.map(pointButton)}
										{!filtered.length && <p>Nenhum ponto encontrado. Tente outra cidade.</p>}
									</div>
								</DialogContent>
							</Dialog>
						</section>
					))}
				{scope === 'operator' &&
					!hub.busy &&
					!hub.error &&
					(operators.length ? (
						<section className="perk-selector">
							<header>
								<h2>Suas operadoras</h2>
							</header>
							<div className="perk-options">
								{operators.map((op) => (
									<button
										className="perk-choice"
										key={op.id}
										aria-pressed={op.id === operator}
										onClick={() => choose('operator', { rede: op.id })}
									>
										<span
											className="network-mark"
											style={{
												backgroundColor: ['#c2ef32', '#81d9ff', '#ffbd79', '#dcbdff'][
													op.name.charCodeAt(0) % 4
												],
											}}
										>
											{op.name
												.split(' ')
												.slice(0, 2)
												.map((v: string) => v[0])
												.join('')}
										</span>
										<span>
											<b>{op.name}</b>
											<small>
												{number(
													r.wallets
														.filter(
															(w) =>
																w.company === op.id &&
																w.user === workspace.user?.id &&
																w.scope === 'operator',
														)
														.reduce((sum, w) => sum + w.balance, 0),
												)}{' '}
												pontos
											</small>
											<em>{countLabel(counts.get(op.id) || 0)}</em>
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
				scope === 'all' ? (
					<>
						{groups.map(({ title, hint, offers, includeSkins }) =>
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
				!(scope === 'operator' && !operator) &&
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
