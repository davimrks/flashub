import './benefits.css';
import { lazy, Suspense, useContext, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Link, useRevalidator, useSearchParams } from 'react-router';
import { ArrowRight, Check, Crosshair, MapPin, MapPinned, Search, Ticket } from 'lucide-react';
import { errorText, evAction, number } from '@/lib/ev';
import { affordable, almostThere, endsSoon, energyFor, highlights, listBenefits, listPlaces, type Benefit, type Place } from '@/lib/benefits';
import { getPositionWithFallback } from '@/lib/geolocate';
import { normalizeMapText } from '@/lib/map-catalogue';
import { haversineKm, type MapStation } from '@/lib/map-stations';
import type { WorkspaceData } from '@/lib/workspace-data';
import { Switch } from '../ui/switch';
import { untilLabel, useHub } from '../hub';
import { useInventory, Visual, type Item, type Kind } from '../garage-items';
import { operatorColor } from './reward-cards';
import type { Box, Network } from './benefit-map';
import { CodesDrawer, listCodes } from './benefit-codes';
import { Back, BenefitAction, BenefitDetail, BenefitRow, CodeTicket, count, far, lacking, Networks, points, price, Progress, routeTo, StationPanel, useWalletName, WalletMark } from './benefit-parts';

const BenefitMap = lazy(() => import('./benefit-map'));

type Area = 'you' | 'merchant' | 'operator' | 'general';
type Snap = 'low' | 'half' | 'full';
const areas: [Area, string][] = [['you', 'Para você'], ['merchant', 'Comércios'], ['operator', 'Operadoras'], ['general', 'Flashub']];
const PAGE = 40;

export function BenefitsContent({ workspace, onPrograms, onVerify }: { workspace: WorkspaceData; onPrograms: () => void; onVerify: () => void }) {
	const { records, user, now, needsVehicle } = workspace;
	const revalidator = useRevalidator();
	const hub = useHub();
	const garage = useInventory();
	const [params, setParams] = useSearchParams();
	const type = params.get('tipo');
	const stationId = params.get('ponto') || '';
	const benefitId = params.get('oferta') || '';
	const area: Area = type === 'operator' || type === 'general' ? type : stationId || type === 'merchant' ? 'merchant' : 'you';
	const go = (next: Area, extra: Record<string, string> = {}) =>
		setParams({ aba: 'beneficios', ...(next === 'you' ? {} : { tipo: next }), ...extra });

	const [onlyFits, setOnlyFits] = useState(false);
	const [codesOpen, setCodesOpen] = useState<string | false>(false);
	const [shop, setShop] = useState('');
	const [hot, setHot] = useState('');
	const [box, setBox] = useState<Box>();

	/* Stations */
	const [stations, setStations] = useState<MapStation[] | null>(null);
	const [stationsFailed, setStationsFailed] = useState(false);
	const [attempt, retry] = useState(0);
	useEffect(() => {
		const request = new AbortController();
		setStationsFailed(false);
		fetch('/api/map/stations?catalogue=1', { method: 'POST', signal: request.signal })
			.then(res => {
				if (!res.ok) throw Error();
				return res.json() as Promise<{ stations: MapStation[] }>;
			})
			.then(({ stations }) => setStations([...new Map(stations.map(s => [s.source_id, s])).values()]))
			.catch(() => {
				if (!request.signal.aborted) setStationsFailed(true);
			});
		return () => request.abort();
	}, [attempt]);

	/* Position: only after a tap, or when the browser had already been authorised. */
	const [position, setPosition] = useState<GeolocationCoordinates>();
	const [locating, locate] = useState(false);
	const [locationNote, setLocationNote] = useState('');
	useEffect(() => {
		let active = true;
		navigator.permissions?.query({ name: 'geolocation' }).then(p => {
			if (active && p.state === 'granted') locate(true);
		}).catch(() => {});
		return () => { active = false; };
	}, []);
	useEffect(() => {
		if (!locating) return;
		let active = true;
		const stop = (note: string) => {
			if (!active) return;
			locate(false);
			setLocationNote(note);
		};
		if (!navigator.geolocation) return stop('Localização indisponível. Busque pela cidade ou pelo endereço.');
		getPositionWithFallback(({ coords }) => {
			if (!active) return;
			setPosition(coords);
			stop('');
		}, e => stop(e.code === 1 ? 'Localização bloqueada. Busque pela cidade ou libere o acesso no navegador.' : 'Não encontramos sua posição. Busque pela cidade ou tente de novo.'));
		return () => { active = false; };
	}, [locating]);
	const km = (s?: MapStation) => (position && s ? haversineKm(position.latitude, position.longitude, s.latitude, s.longitude) : null);

	/* What can be redeemed, and where */
	const benefits = useMemo(
		() => listBenefits({ records, user, needsVehicle, operators: hub.operators, merchants: hub.merchants, offers: hub.offers }),
		[records, user, needsVehicle, hub.operators, hub.merchants, hub.offers],
	);
	const shown = useMemo(() => (onlyFits ? benefits.filter(affordable) : benefits), [benefits, onlyFits]);
	const places = useMemo(() => {
		const all = listPlaces(stations || [], hub.merchants, shown);
		return onlyFits ? all.map(p => ({ ...p, shops: p.shops.filter(s => s.benefits.length) })) : all;
	}, [stations, hub.merchants, shown, onlyFits]);
	const region = useMemo(() => pickRegion(places, position), [places, position]);
	const place = places.find(p => p.station.id === stationId);
	const benefit = benefits.find(b => b.id === benefitId);

	const wallets = records.wallets.filter(w => w.user === user?.id);
	const general = wallets.find(w => w.scope === 'general')?.balance ?? garage.balance;
	const networkOf = (company: string): Network => {
		const brand = records.brands?.find(b => b.company === company);
		const program = records.programs.find(p => p.company === company && p.scope === 'operator');
		const name = hub.operators.find(o => o.id === company)?.name || brand?.name || program?.name || 'Rede';
		return { name, color: operatorColor(brand?.color, name), id: brand?.id, logo: brand?.logo };
	};
	const linkedWallets = wallets.filter(w => w.scope === 'operator').sort((a, b) => b.balance - a.balance);
	const networkId = hub.operators.find(o => o.id === params.get('rede'))?.id || linkedWallets.find(w => hub.operators.some(o => o.id === w.company))?.company || hub.operators[0]?.id || '';
	const network = networkId ? networkOf(networkId) : undefined;
	const networkPlaces = useMemo(
		() => (network ? places.filter(p => (network.id && p.station.operator_id === network.id) || p.shops.some(s => s.benefits.some(b => b.company === networkId))) : []),
		[places, network?.id, networkId],
	);

	const codes = useMemo(() => listCodes(records, hub.merchants, user?.id, now), [records, hub.merchants, user, now]);
	const ready = codes.filter(c => c.state === 'ready');
	const campaigns = records.participations.filter(p => p.coupon).map(p => ({
		id: p.id,
		code: records.coupons.find(c => c.id === p.coupon)?.code || 'Cupom registrado',
		done: p.status === 'converted',
	}));

	/* Redemption */
	const key = useRef('');
	const [busy, setBusy] = useState(false);
	const [failure, setFailure] = useState('');
	const [receipt, setReceipt] = useState<{ id: string; code: string; left: number }>();
	useEffect(() => {
		// The same key is reused on a retry, so a lost answer never charges twice.
		key.current = crypto.randomUUID();
		setFailure('');
		setReceipt(undefined);
	}, [benefitId]);
	async function redeem(b: Benefit) {
		if (busy) return;
		setBusy(true);
		setFailure('');
		try {
			const result = await evAction('redeem', { reward: b.id, wallet: b.wallet?.id, key: key.current, station: b.shop?.station, points: b.cost });
			setReceipt({ id: b.id, code: String(result.code), left: b.left });
			void revalidator.revalidate();
		} catch (e) {
			setFailure(errorText(e));
		} finally {
			setBusy(false);
		}
	}

	/* Going around */
	const open = (b: Benefit) => {
		if (b.shop) setShop(b.shop.id);
		if (area === 'operator' && (b.company === networkId || stationId)) go('operator', { rede: networkId, ...(b.shop && { ponto: b.shop.station }), oferta: b.id });
		else if (b.shop) go('merchant', { ponto: b.shop.station, oferta: b.id });
		else if (b.origin === 'network') go('operator', { rede: b.company, oferta: b.id });
		else go('general', { oferta: b.id });
	};
	const openPlace = (id: string) => {
		setShop('');
		go(area === 'operator' ? 'operator' : 'merchant', { ...(area === 'operator' && { rede: networkId }), ponto: id });
	};
	const home = () => go(area, area === 'operator' ? { rede: networkId } : {});
	const showShop = (id: string) => {
		setShop(id);
		if (benefitId) openPlace(stationId);
		requestAnimationFrame(() => document.getElementById('comercio-' + id)?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
	};

	const depth = benefitId ? 'benefit' : stationId ? 'place' : 'list';
	const mapped = area === 'merchant' || area === 'operator';
	const sheet = useSheet(depth, area + depth + stationId + benefitId);
	const inside = useRef<HTMLDivElement>(null);
	const listTop = useRef(0);
	const arrived = useRef(false);
	useEffect(() => {
		// Reading starts at the new title, and going back finds the list where it was.
		if (!arrived.current) {
			arrived.current = true;
			return;
		}
		if (depth === 'list') inside.current?.scrollTo(0, listTop.current);
		else {
			inside.current?.scrollTo(0, 0);
			inside.current?.querySelector<HTMLElement>('h2[tabindex]')?.focus({ preventScroll: true });
		}
	}, [depth, stationId, benefitId, receipt]);

	const loading = hub.busy || (!stations && !stationsFailed);
	const context = { of: networkOf, at: (id: string, fallback = '') => places.find(p => p.station.id === id)?.name || fallback, now };

	const detail = benefit && (receipt?.id === benefit.id ? (
		<>
			<CodeTicket
				fresh
				name={benefit.name}
				code={receipt.code}
				place={benefit.shop ? <><b>{benefit.shop.name}</b><br />{benefit.shop.address}. {context.at(benefit.shop.station, benefit.shop.place)}.</> : networkOf(benefit.company).name}
				note={(benefit.shop ? 'Mostre este código no balcão.' : 'Use este código no atendimento da rede.') + ' Ele vale uma vez' + (benefit.offer?.until ? ', até ' + untilLabel(benefit.offer.until) : '') + '.'}
				route={place && routeTo(place.station)}
			/>
			<p className="bn-kept">Ele também fica guardado em <button onClick={() => setCodesOpen('list')}>Meus códigos</button>. Sua carteira ficou com {points(receipt.left)}.</p>
		</>
	) : (
		<BenefitDetail b={benefit} kind={place?.shops.find(s => s.shop.id === benefit.shop?.id)?.kind} />
	));
	const missingBenefit = benefitId && !benefit && !loading && (
		<div className="bn-empty">
			<h2 tabIndex={-1}>Este benefício não está mais disponível</h2>
			<p>A oferta terminou ou saiu do ar.</p>
			<button className="btn" onClick={() => go('you')}>Ver o que cabe no meu saldo</button>
		</div>
	);
	const action = benefit && receipt?.id !== benefit.id && (
		<BenefitAction b={benefit} busy={busy} failure={failure} onRedeem={() => redeem(benefit)} onPrograms={onPrograms} onVerify={onVerify} />
	);

	return (
		<Networks.Provider value={context}>
			<main className="bn" data-area={area} data-depth={depth} data-mapped={mapped || undefined}>
				<div className="bn-bar">
					<h1>Benefícios</h1>
					<div className="bn-top">
						<div className="bn-purse" role="group" aria-label="Suas carteiras">
							<button data-general onClick={() => go('general')}>
								<WalletMark company="" /> <Name text="Flashub Rewards" /> <strong>{number(general)}</strong>
							</button>
							{linkedWallets.map(w => {
								const known = hub.operators.some(o => o.id === w.company);
								return (
									<button key={w.id} onClick={() => (known ? go('operator', { rede: w.company }) : onPrograms())}>
										<WalletMark company={w.company} /> <Name text={networkOf(w.company).name} /> <strong>{number(w.balance)}</strong>
									</button>
								);
							})}
						</div>
						<button className="bn-codes" onClick={() => setCodesOpen('list')}>
							<Ticket size={20} aria-hidden="true" /> Meus códigos <b aria-label={count(ready.length, 'pronto', 'prontos')}>{ready.length}</b>
						</button>
					</div>
					<nav className="bn-tabs" aria-label="Áreas de benefícios">
						{areas.map(([id, label]) => (
							<button key={id} aria-current={area === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>
						))}
					</nav>
					{area !== 'you' && (
						<label className="bn-only">
							<Switch checked={onlyFits} onCheckedChange={setOnlyFits} /> Só o que cabe no meu saldo
						</label>
					)}
				</div>

				{(hub.error || garage.error) && (
					<p className="bn-alert" role="alert">
						{hub.error || garage.error} <button onClick={() => { hub.reload(); void garage.reload(); }}>Tentar de novo</button>
					</p>
				)}

				{area === 'you' && (
					<ForYou
						{...{ benefits, places, region, position, loading, stations, now }}
						items={garage.items}
						balance={general}
						ready={ready[0]}
						km={km}
						onCode={id => setCodesOpen(id)}
						onOpen={open}
						onPlace={id => go('merchant', { ponto: id })}
						onMap={() => go('merchant')}
						onPrograms={onPrograms}
					/>
				)}

				{mapped && (
					<div className="bn-stage" ref={sheet.stage}>
						<div className="bn-map">
							{area === 'operator' && !network ? null : (
								<Suspense fallback={<p className="bn-wait">Abrindo o mapa…</p>}>
									{stations && (
										<BenefitMap
											places={area === 'operator' ? networkPlaces : places}
											region={area === 'operator' ? networkPlaces : region.places}
											network={area === 'operator' ? network : undefined}
											selected={place}
											shop={benefit?.shop?.id || shop}
											hot={hot}
											user={position}
											cover={sheet.cover}
											onSelect={openPlace}
											onShop={showShop}
											onView={setBox}
										/>
									)}
								</Suspense>
							)}
							{depth !== 'list' && <button className="bn-up" aria-label="Voltar" onClick={() => (benefitId && stationId ? openPlace(stationId) : home())}><ArrowRight size={20} aria-hidden="true" /></button>}
							{area === 'merchant' && depth === 'list' && (
								<button className="bn-near" disabled={locating} onClick={() => locate(true)}>
									<Crosshair size={18} aria-hidden="true" /> {locating ? 'Localizando…' : 'Perto de mim'}
								</button>
							)}
						</div>
						<aside className="bn-panel" ref={sheet.panel} aria-label={depth === 'list' ? 'Lista de eletropostos' : 'Detalhes'}>
							<button className="bn-grip" aria-label={sheet.snap === 'full' ? 'Diminuir o painel' : 'Aumentar o painel'} {...sheet.grip} />
							<div className="bn-scroll" ref={inside} onScroll={e => { if (depth === 'list') listTop.current = e.currentTarget.scrollTop; }}>
								{depth === 'benefit' ? (
									<>
										<Back onClick={() => (stationId ? openPlace(stationId) : home())}>{place ? place.name : network?.name || 'Benefícios'}</Back>
										{detail || missingBenefit || <p className="bn-wait">Buscando o benefício…</p>}
									</>
								) : depth === 'place' ? (
									<>
										<Back onClick={home}>{area === 'operator' && network ? network.name : 'Todos os eletropostos'}</Back>
										{place ? (
											<StationPanel
												place={place}
												km={km(place.station)}
												active={shop}
												networkWide={area === 'operator' ? 0 : shown.filter(b => b.origin === 'network' && b.linked && networkOf(b.company).id === place.station.operator_id && place.station.operator_id).length}
												nearest={nearestTo(place, places)}
												onOpen={open}
												onNetwork={() => go('operator', { rede: records.brands?.find(b => b.id === place.station.operator_id)?.company || '' })}
												onPlace={openPlace}
											/>
										) : loading ? <p className="bn-wait">Buscando o eletroposto…</p> : (
											<div className="bn-empty">
												<h2 tabIndex={-1}>Este eletroposto não está disponível</h2>
												<p>Ele pode ter saído do mapa. Escolha outro ponto.</p>
												<button className="btn" onClick={home}>Ver eletropostos</button>
											</div>
										)}
									</>
								) : area === 'merchant' ? (
									<PlaceList {...{ places, region, box, loading, km, onlyFits }} failed={stationsFailed} note={locationNote} onRetry={() => retry(n => n + 1)} onHot={setHot} onPlace={openPlace} onAll={() => setOnlyFits(false)} />
								) : (
									<NetworkList
										{...{ shown, networkId, loading, onlyFits }}
										operators={hub.operators.map(o => o.id)}
										balances={Object.fromEntries(linkedWallets.map(w => [w.company, w.balance]))}
										places={networkPlaces}
										onNetwork={id => go('operator', { rede: id })}
										onOpen={open}
										onPlace={openPlace}
										onHot={setHot}
										onPrograms={onPrograms}
										onAll={() => setOnlyFits(false)}
									/>
								)}
							</div>
							{depth === 'benefit' && action}
						</aside>
					</div>
				)}

				{area === 'general' && (
					<div className="bn-shelf">
						{(benefit || missingBenefit) && (
							<aside className="bn-aside" ref={inside}>
								<Back onClick={() => go('general')}>Coleção Flashub</Back>
								{detail || missingBenefit}
								{action}
							</aside>
						)}
						<Collection items={garage.items} loading={garage.loading} balance={general} onlyFits={onlyFits} rewards={shown.filter(b => b.origin === 'general')} onOpen={open} onAll={() => setOnlyFits(false)} />
					</div>
				)}
			</main>
			<CodesDrawer open={codesOpen !== false} initial={codesOpen && codesOpen !== 'list' ? codesOpen : undefined} onOpenChange={o => !o && setCodesOpen(false)} codes={codes} campaigns={campaigns} stations={stations} />
		</Networks.Provider>
	);
}

/** On phones the wallet shows the first word. Screen readers always get the whole name. */
function Name({ text }: { text: string }) {
	const [first, ...rest] = text.split(' ');
	return <span>{first}{rest.length > 0 && <i> {rest.join(' ')}</i>}</span>;
}

/* ------------------------------------------------------------------ areas */

function ForYou({ benefits, places, region, position, items, balance, ready, loading, now, km, onCode, onOpen, onPlace, onMap, onPrograms }: {
	benefits: Benefit[];
	places: Place[];
	region: Region;
	position?: GeolocationCoordinates;
	items: Item[];
	balance: number;
	ready?: ReturnType<typeof listCodes>[number];
	loading: boolean;
	now: number;
	km: (s?: MapStation) => number | null;
	onCode: (id: string) => void;
	onOpen: (b: Benefit) => void;
	onPlace: (id: string) => void;
	onMap: () => void;
	onPrograms: () => void;
}) {
	const walletName = useWalletName();
	const { at } = useContext(Networks);
	const picks = highlights(benefits, now);
	const almost = almostThere(benefits);
	const [first, ...others] = picks;
	const spot = places.find(p => p.station.id === (first || almost)?.shop?.station);
	const energy = almost ? energyFor(almost.missing, almost.program) : 0;
	const skins = items.filter(i => i.active && !i.owned && i.cost <= balance).slice(0, 2 - others.length);
	const blocked = benefits.find(b => b.situation === 'email' || b.situation === 'car');
	if (loading) return <div className="bn-you"><p className="bn-wait bn-hero">Buscando seus benefícios…</p></div>;
	return (
		<div className="bn-you">
			{ready && (
				<section className="bn-ready">
					<Ticket size={26} aria-hidden="true" />
					<div>
						<h2>{ready.name}, pronto para usar</h2>
						<p>{[ready.shop?.name || at(ready.station, ready.place), ready.until && 'até ' + untilLabel(ready.until)].filter(Boolean).join(', ')}</p>
					</div>
					<code>{ready.code}</code>
					<button className="btn" onClick={() => onCode(ready.id)}>Abrir código</button>
				</section>
			)}
			<div className="bn-now">
				<section className="bn-hero" data-map={!!spot || undefined}>
					<div>
						{first ? (
							<>
								<span className="bn-ok"><Check size={18} strokeWidth={2.8} aria-hidden="true" /> Cabe no seu saldo</span>
								<h2>{first.name}</h2>
								<p>{first.shop ? <><b>{first.shop.name}</b>, no eletroposto {at(first.shop.station, first.shop.place)}{km(spot?.station) !== null && ' (' + far(km(spot?.station)) + ')'}</> : first.company ? <>Vale em toda a rede <b>{walletName(first.company)}</b></> : 'Vale no Flashub'}</p>
								<p className="bn-cost"><WalletMark company={first.company} /> <strong>{price(first.cost)}</strong> {first.cost > 0 && <span>{first.left === 1 ? 'Sobra' : 'Sobram'} {number(first.left)} na {walletName(first.company)}</span>}</p>
								<div className="bn-actions">
									<button className="btn btn-primary" onClick={() => onOpen(first)}>Ver e resgatar</button>
									{spot && <button className="bn-link" onClick={() => onPlace(spot.station.id)}><MapPin size={18} aria-hidden="true" /> Ver no mapa</button>}
								</div>
							</>
						) : (
							<>
								<h2>{blocked ? 'Falta um passo para resgatar' : 'Nada cabe no seu saldo ainda'}</h2>
								<p>{blocked?.situation === 'email' ? 'Confirme seu e-mail pelo link que enviamos.' : blocked ? 'Cadastre seu carro e use os pontos que você já tem.' : 'Cada recarga confirmada soma pontos na carteira da rede.'}</p>
								<div className="bn-actions">
									{blocked ? <button className="btn btn-primary" onClick={() => onOpen(blocked)}>Continuar</button> : <button className="btn btn-primary" onClick={onPrograms}>Ver como ganhar pontos</button>}
									<button className="bn-link" onClick={onMap}><MapPin size={18} aria-hidden="true" /> Ver benefícios no mapa</button>
								</div>
							</>
						)}
					</div>
					{spot && (
						<div className="bn-hero-map">
							<Suspense fallback={null}><BenefitMap still places={[spot]} region={[spot]} selected={spot} shop={(first || almost)?.shop?.id} user={position} /></Suspense>
						</div>
					)}
				</section>
				{(others.length > 0 || skins.length > 0) && (
					<div className="bn-also">
						{others.map((b, i) => (
							<button className="bn-tile" data-lead={i === 0 || undefined} key={b.id} onClick={() => onOpen(b)}>
								{endsSoon(b.offer?.until, now) && <span className="bn-soon">Só até {untilLabel(b.offer!.until).slice(0, 5)}</span>}
								<h3>{b.name}</h3>
								<p>{b.shop ? b.shop.name + ', ' + at(b.shop.station, b.shop.place) : b.company ? 'Vale em toda a rede ' + walletName(b.company) : 'Vale no Flashub'}</p>
								<span className="bn-cost"><WalletMark company={b.company} /> <strong>{price(b.cost)}</strong></span>
							</button>
						))}
						{skins.map(i => (
							<Link className="bn-tile" key={i.id} to={'/motorista?aba=perfil&item=' + i.id}>
								<h3>{i.name}</h3>
								<p>{kindLabels[i.kind]} para a sua garagem</p>
								<span className="bn-cost"><WalletMark company="" /> <strong>{price(i.cost)}</strong></span>
							</Link>
						))}
					</div>
				)}
			</div>
			<div className="bn-later">
				{almost && (
					<section className="bn-almost">
						<span className="bn-net"><WalletMark company={almost.company} /> {walletName(almost.company)}</span>
						<h2>{lacking(almost.missing)}</h2>
						<p>para <b>{almost.name}</b>{almost.shop && ', na loja ' + almost.shop.name}.</p>
						<Progress b={almost} />
						<p>Você tem {number(almost.balance)} de {number(almost.cost)}.{energy > 0 && ' São cerca de ' + number(energy) + ' kWh ' + (almost.company ? 'nesta rede.' : 'de recarga.')}</p>
						<button className="bn-link" onClick={() => onOpen(almost)}>Ver benefício <ArrowRight size={18} aria-hidden="true" /></button>
					</section>
				)}
				{region.places.length > 0 && (
					<section className="bn-around">
						<header>
							<h2>{position ? 'Mais perto de você' : region.city ? 'Em ' + region.city : 'Onde usar'}</h2>
							<button className="btn" onClick={onMap}><MapPinned size={18} aria-hidden="true" /> Abrir o mapa</button>
						</header>
						{region.places.slice(0, 3).map(p => <PlaceRow key={p.station.id} p={p} km={km(p.station)} onPlace={onPlace} />)}
					</section>
				)}
			</div>
		</div>
	);
}

function PlaceRow({ p, km, onPlace, onHot }: { p: Place; km: number | null; onPlace: (id: string) => void; onHot?: (id: string) => void }) {
	const s = p.station;
	return (
		<button className="bn-spot" onClick={() => onPlace(s.id)} onMouseEnter={() => onHot?.(s.id)} onMouseLeave={() => onHot?.('')} onFocus={() => onHot?.(s.id)} onBlur={() => onHot?.('')}>
			<i data-fits={p.fits > 0 || undefined} data-empty={!p.count || undefined}>{p.count || ''}</i>
			<b>{p.name}</b>
			{km !== null && <small>{far(km)}</small>}
			<span>{p.shops.length ? p.shops.map(x => x.shop.name).join(', ') : [s.address, s.city].filter(Boolean).join(', ')}</span>
			<em data-fits={p.fits > 0 || undefined}>
				{!p.count ? (p.shops.length ? 'Sem benefícios por enquanto' : 'Ainda sem comércios parceiros')
				: !p.fits ? count(p.count, 'benefício', 'benefícios') + ', ainda falta saldo'
				: p.fits === p.count ? (p.fits === 1 ? 'Cabe no seu saldo' : number(p.fits) + ' cabem no seu saldo')
				: number(p.fits) + ' de ' + number(p.count) + (p.fits === 1 ? ' cabe' : ' cabem') + ' no seu saldo'}
			</em>
		</button>
	);
}

function PlaceList({ places, region, box, loading, failed, note, km, onlyFits, onRetry, onHot, onPlace, onAll }: {
	places: Place[];
	region: Region;
	box?: Box;
	loading: boolean;
	failed: boolean;
	note: string;
	km: (s?: MapStation) => number | null;
	onlyFits: boolean;
	onRetry: () => void;
	onHot: (id: string) => void;
	onPlace: (id: string) => void;
	onAll: () => void;
}) {
	const [term, search] = useState('');
	const [limit, setLimit] = useState(PAGE);
	const query = normalizeMapText(term);
	if (failed) return (
		<div className="bn-empty">
			<h2>Não deu para carregar os eletropostos</h2>
			<p>Confira a conexão e tente de novo.</p>
			<button className="btn" onClick={onRetry}>Tentar de novo</button>
		</div>
	);
	const sorted = places
		.filter(p => (!onlyFits || p.fits) && (!query || normalizeMapText([p.station.name, p.station.city, p.station.state, p.station.address, p.station.operator_name, ...p.shops.map(s => s.shop.name)].join(' ')).includes(query)))
		.map(p => ({ p, km: km(p.station) }))
		.sort((a, b) => Number(!a.p.count) - Number(!b.p.count) || (a.km ?? 0) - (b.km ?? 0) || b.p.fits - a.p.fits || b.p.count - a.p.count);
	const seen = ({ p: { station: s } }: (typeof sorted)[number]) =>
		box ? s.longitude >= box[0] && s.longitude <= box[2] && s.latitude >= box[1] && s.latitude <= box[3] : region.places.some(r => r.station.id === s.id);
	const near = query ? sorted : sorted.filter(seen);
	const rest = query ? [] : sorted.filter(x => !seen(x) && x.p.count > 0);
	return (
		<>
			<label className="bn-search">
				<Search size={19} aria-hidden="true" />
				<input type="search" placeholder="Eletroposto, comércio ou cidade" aria-label="Buscar eletroposto, comércio ou cidade" value={term} onChange={e => { search(e.target.value); setLimit(PAGE); }} />
			</label>
			{note && <p className="bn-note" role="status">{note}</p>}
			{loading ? <p className="bn-wait">Buscando os eletropostos…</p> : (
				<>
					<h2>{query ? count(near.length, 'resultado', 'resultados') : 'Nesta região'}</h2>
					{near.slice(0, limit).map(({ p, km }) => <PlaceRow key={p.station.id} {...{ p, km, onPlace, onHot }} />)}
					{near.length > limit && <button className="bn-link" onClick={() => setLimit(n => n + PAGE)}>Mostrar mais</button>}
					{!near.length && (
						<div className="bn-empty">
							<p>{query ? 'Nada encontrado com esse nome. Tente a cidade ou o endereço.' : onlyFits ? 'Nada cabe no seu saldo por aqui.' : 'Nenhum eletroposto nesta parte do mapa.'}</p>
							{query ? <button className="btn" onClick={() => search('')}>Limpar busca</button> : onlyFits ? <button className="btn" onClick={onAll}>Ver todos os benefícios</button> : null}
						</div>
					)}
					{rest.length > 0 && (
						<>
							<h3>Em outros lugares</h3>
							{rest.slice(0, 12).map(({ p, km }) => <PlaceRow key={p.station.id} {...{ p, km, onPlace, onHot }} />)}
						</>
					)}
				</>
			)}
		</>
	);
}

function NetworkList({ operators, balances, networkId, shown, places, loading, onlyFits, onNetwork, onOpen, onPlace, onHot, onPrograms, onAll }: {
	operators: string[];
	balances: Record<string, number>;
	networkId: string;
	shown: Benefit[];
	places: Place[];
	loading: boolean;
	onlyFits: boolean;
	onNetwork: (id: string) => void;
	onOpen: (b: Benefit) => void;
	onPlace: (id: string) => void;
	onHot: (id: string) => void;
	onPrograms: () => void;
	onAll: () => void;
}) {
	const nameOf = useWalletName();
	if (loading) return <p className="bn-wait">Buscando suas redes…</p>;
	const wide = shown.filter(b => b.origin === 'network' && b.company === networkId);
	const local = places.filter(p => p.count);
	const outside = new Map<string, number>();
	for (const b of shown) if (b.company && !b.linked && b.stock > 0) outside.set(b.company, (outside.get(b.company) || 0) + 1);
	return (
		<>
			{operators.length ? (
				<div className="bn-networks" role="group" aria-label="Suas redes">
					{operators.map(id => (
						<button key={id} aria-pressed={id === networkId} onClick={() => onNetwork(id)}>
							<WalletMark company={id} />
							<span>{nameOf(id)}</span>
							<strong>{points(balances[id] || 0)}</strong>
						</button>
					))}
				</div>
			) : (
				<div className="bn-empty">
					<h2>Você ainda não participa de uma rede</h2>
					<p>Ao entrar em um programa, cada recarga soma pontos na carteira daquela rede.</p>
					<button className="btn btn-primary" onClick={onPrograms}>Ver programas</button>
				</div>
			)}
			{networkId && (
				<>
					<h2>Vale em toda a rede</h2>
					{wide.map(b => <BenefitRow key={b.id} b={b} where="Em qualquer ponto" onOpen={onOpen} />)}
					{!wide.length && (
						<p className="bn-none">
							{onlyFits ? 'Nada da rede cabe neste saldo. ' : 'Esta rede ainda não tem benefícios próprios.'}
							{onlyFits && <button className="bn-link" onClick={onAll}>Ver todos</button>}
						</p>
					)}
					<h2>Só em um ponto</h2>
					{local.map(p => <PlaceRow key={p.station.id} p={p} km={null} onPlace={onPlace} onHot={onHot} />)}
					{!local.length && <p className="bn-none">{places.length ? 'Nenhum comércio parceiro nos pontos desta rede.' : 'Esta rede ainda não tem eletropostos no mapa.'}</p>}
				</>
			)}
			{[...outside].map(([id, n]) => (
				<p className="bn-outside" key={id}>
					<span>{nameOf(id)} tem {count(n, 'benefício', 'benefícios')}.</span>
					<button className="bn-link" onClick={onPrograms}>Participar</button>
				</p>
			))}
		</>
	);
}

const kindLabels: Record<Kind, string> = { light: 'Luz', gate: 'Portão', texture: 'Piso e paredes', badge: 'Emblema', cover: 'Capa' };
const kindTitles: Record<Kind, [string, string]> = {
	light: ['Luzes', 'Mudam a cor da sua garagem.'],
	gate: ['Portões', 'A primeira coisa que aparece ao abrir.'],
	texture: ['Pisos e paredes', 'Trocam o material do ambiente.'],
	badge: ['Emblemas', 'Ficam ao lado do seu nome.'],
	cover: ['Capas', 'O fundo do seu perfil.'],
};

function Collection({ items, loading, balance, onlyFits, rewards, onOpen, onAll }: {
	items: Item[];
	loading: boolean;
	balance: number;
	onlyFits: boolean;
	rewards: Benefit[];
	onOpen: (b: Benefit) => void;
	onAll: () => void;
}) {
	const visible = items.filter(i => i.active && (!onlyFits || (!i.owned && i.cost <= balance)));
	if (loading) return <p className="bn-wait">Buscando a coleção…</p>;
	return (
		<div className="bn-collection">
			{rewards.length > 0 && (
				<section data-kind="codes">
					<header><h2>Com código</h2><p>Pagos com Flashub Rewards e usados fora do app.</p></header>
					<div>{rewards.map(b => <BenefitRow key={b.id} b={b} onOpen={onOpen} />)}</div>
				</section>
			)}
			{(Object.keys(kindTitles) as Kind[]).map(kind => {
				const own = visible.filter(i => i.kind === kind);
				if (!own.length) return null;
				const [title, text] = kindTitles[kind];
				return (
					<section key={kind} data-kind={kind}>
						<header><h2>{title}</h2><p>{text}</p></header>
						<div>
							{own.map(i => (
								<Link key={i.id} className="bn-item" data-owned={i.owned || undefined} to={'/motorista?aba=perfil&item=' + i.id}>
									<span className={'bn-look skin-' + kind}><Visual item={i} /></span>
									<b>{i.name}</b>
									<span className="bn-price" data-fits={!i.owned && i.cost <= balance}>{i.owned ? 'Na sua coleção' : price(i.cost)}</span>
									<small>{i.owned ? 'Personalizar' : i.cost > balance ? lacking(i.cost - balance) : 'Ver na garagem'}</small>
								</Link>
							))}
						</div>
					</section>
				);
			})}
			{!visible.length && !rewards.length && (
				<div className="bn-empty">
					<h2>{onlyFits ? 'Nada cabe no seu saldo agora' : 'A coleção está vazia'}</h2>
					<p>{onlyFits ? 'Você tem ' + points(balance) + ' no Flashub Rewards.' : 'Novos itens aparecem aqui quando forem publicados.'}</p>
					{onlyFits && <button className="btn" onClick={onAll}>Ver a coleção inteira</button>}
				</div>
			)}
		</div>
	);
}

/* ---------------------------------------------------------------- helpers */

type Region = { city: string; places: Place[] };

/** Around the driver when the position is known. Otherwise, the city with the most to redeem. */
function pickRegion(places: Place[], position?: GeolocationCoordinates): Region {
	const useful = places.filter(p => p.count);
	if (!useful.length) return { city: '', places: [] };
	const distance = (a: { latitude: number; longitude: number }, p: Place) => haversineKm(a.latitude, a.longitude, p.station.latitude, p.station.longitude);
	const score = new Map<string, number>();
	for (const p of useful) score.set(p.station.city, (score.get(p.station.city) || 0) + p.fits * 10 + p.count);
	const city = [...score].sort((a, b) => b[1] - a[1])[0][0];
	const center = position ?? useful.filter(p => p.station.city === city).sort((a, b) => b.fits - a.fits || b.count - a.count)[0].station;
	const sorted = [...useful].sort((a, b) => distance(center, a) - distance(center, b));
	const near = sorted.filter(p => distance(center, p) < 60);
	return { city, places: near.length ? near : sorted.slice(0, 1) };
}

function nearestTo(from: Place, places: Place[]) {
	const distance = (p: Place) => haversineKm(from.station.latitude, from.station.longitude, p.station.latitude, p.station.longitude);
	return places.filter(p => p.count && p !== from).sort((a, b) => distance(a) - distance(b))[0];
}

/** Bottom sheet with three heights on phones. On larger screens it is a plain side panel. */
function useSheet(depth: 'list' | 'place' | 'benefit', key: string) {
	const stage = useRef<HTMLDivElement>(null);
	const panel = useRef<HTMLElement>(null);
	const [height, setHeight] = useState(0);
	const [snap, setSnap] = useState<Snap>('half');
	const drag = useRef<{ y: number; top: number; last: number; at: number; speed: number; moved: boolean }>(undefined);
	useEffect(() => setSnap('half'), [key]);
	useEffect(() => {
		const phone = matchMedia('(max-width: 760px)');
		const measure = () => setHeight(phone.matches ? stage.current?.clientHeight || 0 : 0);
		const watch = new ResizeObserver(measure);
		if (stage.current) watch.observe(stage.current);
		phone.addEventListener('change', measure);
		measure();
		return () => {
			watch.disconnect();
			phone.removeEventListener('change', measure);
		};
	}, [key]);
	const tops: Record<Snap, number> = {
		full: 0,
		half: Math.round(depth === 'list' ? Math.min(190, height * 0.4) : height * (depth === 'place' ? 0.44 : 0.3)),
		low: Math.max(0, height - 132),
	};
	const top = height ? tops[snap] : 0;
	useEffect(() => {
		panel.current?.style.setProperty('--top', height ? top + 'px' : null);
	}, [top, height, key]);
	const grip = {
		onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
			e.currentTarget.setPointerCapture(e.pointerId);
			drag.current = { y: e.clientY, top, last: e.clientY, at: e.timeStamp, speed: 0, moved: false };
		},
		onPointerMove: (e: PointerEvent) => {
			const d = drag.current;
			if (!d || !panel.current) return;
			if (Math.abs(e.clientY - d.y) > 5) d.moved = true;
			if (!d.moved) return;
			d.speed = (e.clientY - d.last) / Math.max(1, e.timeStamp - d.at);
			d.last = e.clientY;
			d.at = e.timeStamp;
			panel.current.dataset.dragging = '';
			panel.current.style.setProperty('--top', Math.min(tops.low, Math.max(0, d.top + e.clientY - d.y)) + 'px');
		},
		onPointerUp: (e: PointerEvent) => {
			const d = drag.current;
			if (!d?.moved || !panel.current) return;
			delete panel.current.dataset.dragging;
			const end = d.top + e.clientY - d.y + d.speed * 160;
			const next = (Object.keys(tops) as Snap[]).sort((a, b) => Math.abs(tops[a] - end) - Math.abs(tops[b] - end))[0];
			panel.current.style.setProperty('--top', tops[next] + 'px');
			setSnap(next);
		},
		onClick: () => {
			if (drag.current?.moved) {
				drag.current = undefined;
				return;
			}
			drag.current = undefined;
			setSnap(s => (s === 'full' ? 'half' : 'full'));
		},
	};
	return { stage, panel, snap, grip, cover: height ? height - top : 0 };
}
