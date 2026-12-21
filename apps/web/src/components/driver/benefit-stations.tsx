import { demoMark } from '@/lib/demo-mark';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Check, ChevronRight, Crosshair, MapPin, Plane, Search, ShoppingBag } from 'lucide-react';
import { normalizeMapText } from '@/lib/map-catalogue';
import { distanceLabel, haversineKm, type MapStation } from '@/lib/map-stations';
import { rememberCamera } from '@/lib/map-camera';
import { getPositionWithFallback } from '@/lib/geolocate';
import { POCKETBASE_API_URL } from '@/lib/pocketbase-client';

export function NetworkMark({ name, color, id, logo, place = '' }: {
	name: string;
	color: string;
	id?: string;
	logo?: string;
	place?: string;
}) {
	const [broken, setBroken] = useState('');
	const url = id && logo ? POCKETBASE_API_URL + '/api/files/station_operators/' + id + '/' + encodeURIComponent(logo) : demoMark(name);
	const Icon = /aeroporto/i.test(place) ? Plane : /shopping/i.test(place) ? ShoppingBag : MapPin;
	return (
		<span className="network-mark" aria-hidden="true" style={{ '--network': color } as React.CSSProperties}>
			{url && broken !== url ? (
				<img src={url} alt="" onError={() => setBroken(url)} />
			) : place ? <Icon size={21} /> : name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()}
		</span>
	);
}

export function BenefitStations({ stations, counts, selected, onSelect }: {
	stations: MapStation[];
	counts: Map<string, number>;
	selected?: MapStation;
	onSelect: (id: string) => void;
}) {
	const [term, search] = useState('');
	const [position, setPosition] = useState<GeolocationCoordinates>();
	const [locating, locate] = useState(false);
	const [error, setError] = useState('');
	const [onlyOffers, setOnlyOffers] = useState(false);

	// Never trigger a permission prompt just by opening the directory.
	useEffect(() => {
		let active = true;
		navigator.permissions?.query({ name: 'geolocation' }).then(permission => {
			if (active && permission.state === 'granted') locate(true);
		}).catch(() => {});
		return () => { active = false; };
	}, []);

	useEffect(() => {
		if (!locating) return;
		let active = true;
		const fail = (message: string) => {
			if (!active) return;
			locate(false);
			setError(message);
		};
		if (!navigator.geolocation) {
			fail('Localização indisponível. Busque pela cidade ou pelo endereço.');
			return;
		}
		getPositionWithFallback(({ coords }) => {
			if (!active) return;
			setPosition(coords);
			locate(false);
			setError('');
		}, err => fail(err.code === 1 ? 'Localização bloqueada. Use a busca ou libere o acesso no navegador.' : 'Posição indisponível. Busque pelo endereço ou tente de novo.'));
		return () => { active = false; };
	}, [locating]);

	const query = normalizeMapText(term);
	const points = (selected ? [selected] : stations)
		.filter(s => selected || !query || normalizeMapText([s.name, s.city, s.state, s.address, s.operator_name].join(' ')).includes(query))
		.map(s => ({
			s,
			count: counts.get(s.id) || 0,
			km: position ? haversineKm(position.latitude, position.longitude, s.latitude, s.longitude) : null,
		}))
		.filter(p => selected || !onlyOffers || p.count)
		.sort((a, b) => Number(!!b.count) - Number(!!a.count) || (a.km ?? 0) - (b.km ?? 0) || b.count - a.count);

	return (
		<section className="perk-selector station-picker">
			<header>
				<h2>{selected ? 'Seu eletroposto' : 'Onde você vai recarregar?'}</h2>
				{selected ? (
					<button onClick={() => onSelect('')}>Trocar ponto <ChevronRight size={16} /></button>
				) : (
					<button disabled={locating} onClick={() => locate(true)}>
						<Crosshair size={16} /> {locating ? 'Localizando…' : position ? 'Atualizar posição' : 'Perto de mim'}
					</button>
				)}
			</header>
			{!selected && <>
				<div className="station-tools">
					<label><Search size={17} />
						<input type="search" aria-label="Buscar eletroposto por nome, rede, cidade ou endereço" placeholder="Buscar ponto" value={term} onChange={e => search(e.target.value)} />
					</label>
					<button aria-pressed={onlyOffers} onClick={() => setOnlyOffers(!onlyOffers)}>
						{onlyOffers && <Check size={15} />} Só com ofertas
					</button>
				</div>
				<p role="status">{error || (position
					? 'Ofertas por proximidade · Posição ±' + distanceLabel(position.accuracy / 1000).replace('.', ',')
					: 'Pontos com ofertas aparecem primeiro.')}</p>
			</>}
			<div className="perk-options station-results">
				{points.map(({ s, count, km }) => (
					<div key={s.id} className="station-option">
						<button className="perk-choice" aria-pressed={!!selected}
							onClick={() => { search(''); onSelect(selected ? '' : s.id); }}>
							<NetworkMark name={s.operator_name} color={s.operator_color} id={s.operator_id} logo={s.operator_logo} place={s.name} />
							<span>
								<b>{s.name}</b>
								<small>{[s.city, s.state, s.address].filter(Boolean).join(' · ')}</small>
								<em title="Distância em linha reta" className={count ? '' : 'muted'}>{count ? count + (count === 1 ? ' oferta' : ' ofertas') : 'Sem ofertas'}
									{km !== null && ' · ≈ ' + distanceLabel(km).replace('.', ',')}</em>
							</span>
							{selected ? <Check /> : <ChevronRight />}
						</button>
						<Link to="/motorista?aba=mapa" aria-label={'Ver no mapa ' + s.name}
							onClick={() => rememberCamera({ center: [s.longitude, s.latitude], zoom: 16, station: s })}>
							<MapPin size={15} /> Ver no mapa <ArrowUpRight size={14} />
						</Link>
					</div>
				))}
			</div>
			{!points.length && <p>Nenhum ponto encontrado. Ajuste a busca ou o filtro de ofertas.</p>}
		</section>
	);
}
