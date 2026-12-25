import { createContext, useContext, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowLeft, ArrowRight, CalendarClock, Check, Copy, Info, Navigation2, PlugZap, Store, Ticket, Wifi, Zap } from 'lucide-react';
import { number, type EvRecord } from '@/lib/ev';
import { endsSoon, energyFor, type Benefit, type Place } from '@/lib/benefits';
import { distanceLabel, mapPower, powerLabel, type MapStation } from '@/lib/map-stations';
import { rememberCamera } from '@/lib/map-camera';
import { untilLabel } from '../hub';
import type { Network } from './benefit-map';
import { NetworkMark } from './network-mark';
import { operatorColor } from './reward-cards';
import { ShopIcon } from './shop-icon';

export const Networks = createContext<{ of: (company: string) => Network; at: (station: string, fallback?: string) => string; now: number }>({
	of: () => ({ name: 'Rede', color: '#24522a' }),
	at: (_, fallback = '') => fallback,
	now: 0,
});

export function networkOf(records: Record<string, EvRecord[]>, company: string, operators: { id: string; name: string }[] = []): Network {
	const brand = records.brands?.find(b => b.company === company);
	const program = records.programs.find(p => p.company === company && p.scope === 'operator');
	const name = operators.find(o => o.id === company)?.name || brand?.name || program?.name || 'Rede';
	return { name, color: operatorColor(brand?.color, name), id: brand?.id, logo: brand?.logo };
}

export const points = (n: number) => number(n) + (n === 1 ? ' ponto' : ' pontos');
export const lacking = (n: number) => (n === 1 ? 'Falta ' : 'Faltam ') + points(n);
export const price = (cost: number) => (cost ? points(cost) : 'Grátis');
export const count = (n: number, one: string, many: string) => number(n) + ' ' + (n === 1 ? one : many);
export const far = (km: number | null) => (km === null ? '' : '≈ ' + distanceLabel(km).replace('.', ','));
export const routeTo = (s: MapStation) => s.navigation_url || 'https://www.google.com/maps/dir/?api=1&destination=' + s.latitude + ',' + s.longitude;

export function WalletMark({ company }: { company: string }) {
	const { of } = useContext(Networks);
	return company ? (
		<NetworkMark {...of(company)} />
	) : (
		<span className="network-mark bn-bolt" aria-hidden="true">
			<Zap size={14} fill="currentColor" strokeWidth={0} />
		</span>
	);
}
export function useWalletName() {
	const { of } = useContext(Networks);
	return (company: string) => (company ? of(company).name : 'Flashub Rewards');
}

const short: Record<Benefit['situation'], (b: Benefit) => string> = {
	fits: () => 'Cabe no saldo',
	missing: b => (b.missing === 1 ? 'Falta 1' : 'Faltam ' + number(b.missing)),
	join: () => 'Participe do programa',
	email: () => 'Confirme seu e-mail',
	car: () => 'Cadastre seu carro',
	soldout: () => 'Esgotado',
};

/** One benefit in a list: name, place, price, wallet and situation, always in this order. */
export function BenefitRow({ b, where, onOpen }: { b: Benefit; where?: string; onOpen: (b: Benefit) => void }) {
	const walletName = useWalletName();
	const { now } = useContext(Networks);
	return (
		<button className="bn-row" data-situation={b.situation} onClick={() => onOpen(b)}>
			<b>{b.name}</b>
			<span className="bn-price">{price(b.cost)}</span>
			<span className="bn-from">
				<WalletMark company={b.company} /> {where || walletName(b.company)}
			</span>
			<span className="bn-status">{short[b.situation](b)}</span>
			{b.situation === 'missing' && <Progress b={b} />}
			{b.stock > 0 && endsSoon(b.offer?.until, now) && <span className="bn-soon">Resgate até {untilLabel(b.offer!.until).slice(0, 5)}</span>}
		</button>
	);
}

export function Progress({ b }: { b: Benefit }) {
	return (
		<span className="bn-progress" role="img" aria-label={number(b.balance) + ' de ' + points(b.cost)}>
			<i style={{ width: Math.min(100, (b.balance / b.cost) * 100) + '%' }} />
		</span>
	);
}

export function Back({ children, onClick }: { children: ReactNode; onClick: () => void }) {
	return (
		<button className="bn-back" onClick={onClick}>
			<ArrowLeft size={18} aria-hidden="true" /> {children}
		</button>
	);
}

export function StationPanel({ place, km, active, networkWide, nearest, onOpen, onNetwork, onPlace }: {
	place: Place;
	km: number | null;
	active?: string;
	/** Benefits that are valid in the whole network of this station. */
	networkWide: number;
	nearest?: Place;
	onOpen: (b: Benefit) => void;
	onNetwork: () => void;
	onPlace: (station: string) => void;
}) {
	const s = place.station;
	return (
		<>
			<header className="bn-place">
				<span className="bn-net">
					<NetworkMark name={s.operator_name} color={s.operator_color} id={s.operator_id} logo={s.operator_logo} /> {s.operator_name}
				</span>
				<h2 tabIndex={-1}>{place.name}</h2>
				<p>{[s.address, s.city].filter(Boolean).join(', ')}{km !== null && ' (' + far(km) + ')'}</p>
				<div className="bn-facts">
					{!!mapPower(s) && <span><PlugZap size={18} aria-hidden="true" /> {powerLabel(s)}{s.connector && s.connector !== 'Não informado' ? ', ' + s.connector : ''}</span>}
					{place.shops.length > 0 && <span><Store size={18} aria-hidden="true" /> {count(place.shops.length, 'comércio', 'comércios')}</span>}
				</div>
				<div className="bn-links">
					<a href={routeTo(s)} target="_blank" rel="noopener noreferrer"><Navigation2 size={17} aria-hidden="true" /> Como chegar</a>
					<Link to="/motorista?aba=mapa" onClick={() => rememberCamera({ center: [s.longitude, s.latitude], zoom: 16, station: s })}><Zap size={17} aria-hidden="true" /> Preço da recarga</Link>
				</div>
			</header>
			{place.shops.map(({ shop, kind, benefits }) => (
				<section className="bn-shop" key={shop.id} id={'comercio-' + shop.id} data-on={active === shop.id || undefined}>
					<header>
						<i><ShopIcon kind={kind} size={24} /></i>
						<div>
							<h3>{shop.name}</h3>
							<p>{shop.address}</p>
						</div>
					</header>
					{benefits.map(b => <BenefitRow key={b.id} b={b} onOpen={onOpen} />)}
					{!benefits.length && <p className="bn-none">Sem benefícios por enquanto.</p>}
				</section>
			))}
			{!place.shops.length && (
				<div className="bn-empty">
					<b>Ainda não há comércios parceiros aqui</b>
					<p>Você pode recarregar neste ponto e usar os pontos em outro lugar.</p>
					{nearest && <button className="btn" onClick={() => onPlace(nearest.station.id)}>Ver {nearest.name}</button>}
				</div>
			)}
			{networkWide > 0 && (
				<button className="bn-more" onClick={onNetwork}>
					<span>{s.operator_name} tem {count(networkWide, 'benefício que vale', 'benefícios que valem')} na rede toda</span>
					<ArrowRight size={18} aria-hidden="true" />
				</button>
			)}
		</>
	);
}

export function BenefitDetail({ b, kind }: { b: Benefit; kind?: Place['shops'][number]['kind'] }) {
	const { now, at } = useContext(Networks);
	const name = useWalletName()(b.company);
	const energy = energyFor(b.missing, b.program);
	const until = b.offer?.until;
	return (
		<>
			{b.offer?.photo && <img className="bn-photo" src={b.offer.photo} alt="" />}
			<h2 className="bn-title" tabIndex={-1}>{b.name}</h2>
			{b.description && <p className="bn-text">{b.description}</p>}
			<section className="bn-account" data-situation={b.situation} aria-label="Pagamento em pontos">
				<header>
					<span className="bn-net"><WalletMark company={b.company} /> {name}</span>
					{b.wallet && <b>{points(b.balance)}</b>}
				</header>
				{b.wallet && b.cost > 0 && b.stock > 0 && (
					<div className="bn-split" aria-hidden="true">
						{b.missing ? (
							<>
								<span data-part="have" style={{ flexGrow: b.balance }}>Você tem {number(b.balance)}</span>
								<span data-part="lack" style={{ flexGrow: b.missing }}>Faltam {number(b.missing)}</span>
							</>
						) : (
							<>
								<span data-part="use" style={{ flexGrow: b.cost }}>Usa {number(b.cost)}</span>
								<span data-part="keep" style={{ flexGrow: b.left }}>Sobram {number(b.left)}</span>
							</>
						)}
					</div>
				)}
				<p>
					{b.situation === 'soldout' ? 'As unidades deste benefício acabaram.'
					: b.situation === 'email' ? 'Confirme seu e-mail para resgatar.'
					: b.situation === 'join' ? 'Você ainda não participa deste programa.'
					: b.missing ? lacking(b.missing) + '.' + (energy ? ' São cerca de ' + number(energy) + ' kWh ' + (b.company ? 'em qualquer ponto desta rede.' : 'de recarga.') : '')
					: b.situation === 'car' ? 'Cabe no seu saldo. Cadastre seu carro para resgatar.'
					: b.cost && !b.left ? 'Cabe no seu saldo e usa todos os pontos desta carteira.'
					: 'Cabe no seu saldo. ' + (b.cost ? (b.left === 1 ? 'Sobra ' : 'Sobram ') + points(b.left) + '.' : 'Nenhum ponto sai da carteira.')}
				</p>
			</section>
			<dl className="bn-facts-list">
				{b.shop ? (
					<div>
						{kind ? <ShopIcon kind={kind} size={20} /> : <Store size={20} aria-hidden="true" />}
						<dt>{b.shop.name}</dt>
						<dd>{b.shop.address}. Junto ao eletroposto {at(b.shop.station, b.shop.place)}.</dd>
					</div>
				) : (
					<div>
						{b.company ? <Wifi size={20} aria-hidden="true" /> : <Zap size={20} aria-hidden="true" />}
						<dt>{b.company ? 'Vale na rede ' + name : 'Vale no Flashub'}</dt>
						<dd>{b.company ? 'Em qualquer eletroposto da rede, conforme a descrição da oferta.' : 'Pago com pontos Flashub Rewards.'}</dd>
					</div>
				)}
				{b.stock > 0 && (
					<div data-soon={endsSoon(until, now) || undefined}>
						<CalendarClock size={20} aria-hidden="true" />
						<dt>{until ? 'Resgate até ' + untilLabel(until) : 'Sem prazo definido'}</dt>
						<dd>{b.stock === 1 ? 'Resta 1 unidade.' : 'Restam ' + number(b.stock) + ' unidades.'}</dd>
					</div>
				)}
				{b.offer?.terms && (
					<div>
						<Info size={20} aria-hidden="true" />
						<dt>Regras</dt>
						<dd>{b.offer.terms}</dd>
					</div>
				)}
			</dl>
		</>
	);
}

/** The single action of a benefit, always within reach. */
export function BenefitAction({ b, busy, failure, onRedeem, onPrograms, onVerify }: {
	b: Benefit;
	busy: boolean;
	failure: string;
	onRedeem: () => void;
	onPrograms: () => void;
	onVerify: () => void;
}) {
	if (b.situation === 'soldout') return null;
	return (
		<footer className="bn-foot">
			{failure && <p role="alert" className="bn-failure">{failure}</p>}
			{b.situation === 'fits' ? (
				<>
					<button className="btn btn-primary" disabled={busy} onClick={onRedeem}>
						{busy ? 'Resgatando…' : b.cost ? 'Resgatar por ' + points(b.cost) : 'Resgatar grátis'}
					</button>
					<small>{b.shop ? 'Você recebe um código para mostrar no balcão.' : 'Você recebe um código para usar o benefício.'}</small>
				</>
			) : b.situation === 'missing' ? (
				<>
					<button className="btn" onClick={onPrograms}>Ver como ganhar pontos <ArrowRight size={18} aria-hidden="true" /></button>
					<small>Você resgata quando chegar a {points(b.cost)}.</small>
				</>
			) : b.situation === 'join' ? (
				<button className="btn btn-primary" onClick={onPrograms}>Participar do programa</button>
			) : b.situation === 'email' ? (
				<button className="btn btn-primary" onClick={onVerify}>Reenviar link</button>
			) : (
				<Link className="btn btn-primary" to="/motorista?aba=perfil&veiculo=1">Cadastrar carro</Link>
			)}
		</footer>
	);
}

/** The code in the size it needs to be read across a counter. */
export function CodeTicket({ fresh, name, place, note, code, route }: {
	fresh?: boolean;
	name: string;
	place?: ReactNode;
	note?: string;
	code: string;
	route?: string;
}) {
	const [copied, setCopied] = useState(false);
	return (
		<section className="bn-ticket" data-fresh={fresh || undefined}>
			<div className="bn-ticket-top" role={fresh ? 'status' : undefined}>
				<span>{fresh ? <Check size={19} strokeWidth={2.6} aria-hidden="true" /> : <Ticket size={19} aria-hidden="true" />} {fresh ? 'Resgate confirmado' : 'Pronto para usar'}</span>
				{fresh ? <><h2 className="duo" tabIndex={-1}>Pronto, <em>é seu.</em></h2><b>{name}</b></> : <h2 tabIndex={-1}>{name}</h2>}
				{place && <p>{place}</p>}
			</div>
			<div className="bn-ticket-code">
				<strong>{code}</strong>
				{note && <p>{note}</p>}
				<div>
					<button className="btn" onClick={() => {
						navigator.clipboard?.writeText(code).then(() => {
							setCopied(true);
							setTimeout(() => setCopied(false), 2000);
						}).catch(() => {});
					}}>
						{copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />} <span aria-live="polite">{copied ? 'Copiado' : 'Copiar'}</span>
					</button>
					{route && <a className="btn" href={route} target="_blank" rel="noopener noreferrer"><Navigation2 size={18} aria-hidden="true" /> Como chegar</a>}
				</div>
			</div>
		</section>
	);
}
