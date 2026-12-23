import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { ArrowUpRight, Crosshair, Loader2, MapPin, Minus, Navigation2, Plus, Search, X, Zap, Navigation } from 'lucide-react';
import { localCenter, takeCamera } from '@/lib/map-camera';
import { powerLabel, chargingSpeed, STATUS_COLORS, STATUS_LABEL, type MapStation, type StationCollection, haversineKm, distanceLabel, toFeature } from '@/lib/map-stations';
import { DEFAULT_MAP_FILTERS, matchesMapFilters, normalizeMapText, stationSearchFields, rankStationSearch, type MapFilters } from '@/lib/map-catalogue';
import { stationBounds, useStationPins } from '@/lib/use-station-pins';
import { buildUserMarker, legendItems, pinClass } from '@/lib/map-markers';
import { MapFiltersPanel, mapFiltersActive } from '@/components/driver/map-filters';
import { MapStationDetail } from '@/components/driver/map-station-detail';
import { getTheme } from '@/lib/theme';
import { acceptPosition, geolocationErrorMessage, getPositionWithFallback } from '@/lib/geolocate';
import '@/components/driver/map-experience.css';

maplibregl.setWorkerUrl(workerUrl);

const vectorStyle = () => getTheme() === 'dark'
	? 'https://tiles.openfreemap.org/styles/dark'
	: 'https://tiles.openfreemap.org/styles/liberty';

type GeocodeResult = { id: string; label: string; latitude: number; longitude: number };
const emptyCollection: StationCollection = { type: 'FeatureCollection', features: [] };

function operatorOptions(stations: MapStation[]) {
	const options = new Map<string, { id: string; label: string; color: string; network: string; logo: string }>();
	for (const station of stations) {
		const label = station.operator_name.trim();
		const id = normalizeMapText(label);
		if (!id || id === 'operadora nao informada' || options.has(id)) continue;
		options.set(id, { id, label, color: station.operator_color, network: station.operator_id, logo: station.operator_logo });
	}
	return [...options.values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));
}

function stationLocation(station: MapStation) {
	return [station.address, [station.city, station.state].filter(Boolean).join(' / ')].filter(Boolean).join(' · ') || 'Endereço não informado';
}

export function DriverMap() {
	const canvasRef = useRef<HTMLDivElement>(null);
	const mapRef = useRef<maplibregl.Map | null>(null);
	const camera = useRef<ReturnType<typeof takeCamera>>(undefined);
	const viewportRequest = useRef<AbortController | null>(null);
	const geocodeRequest = useRef<AbortController | null>(null);
	const userMarker = useRef<maplibregl.Marker | null>(null);
	const userLocation = useRef<GeolocationCoordinates | null>(null);
	const lastFix = useRef(0);
	const refineCenter = useRef(false);
	const locateRequest = useRef(0);
	const cameraMoved = useRef(false);
	const watchId = useRef<number | null>(null);
	const followPosition = useRef(false);

	const [catalogue, setCatalogue] = useState<MapStation[] | null>(null);
	const [catalogueError, setCatalogueError] = useState(false);
	const [catalogueAttempt, setCatalogueAttempt] = useState(0);
	const [viewport, setViewport] = useState(emptyCollection);
	const [filters, setFilters] = useState<MapFilters>(DEFAULT_MAP_FILTERS);
	const [selected, setSelected] = useState<MapStation | null>(null);
	const [query, setQuery] = useState('');
	const [searchOpen, setSearchOpen] = useState(false);
	const [submitted, setSubmitted] = useState(false);
	const [places, setPlaces] = useState<GeocodeResult[]>([]);
	const [searchingPlaces, setSearchingPlaces] = useState(false);
	const [placeError, setPlaceError] = useState(false);
	const [showList, setShowList] = useState(false);
	const [ready, setReady] = useState(false);
	const [loading, setLoading] = useState(false);
	const [mapError, setMapError] = useState('');
	const [locationError, setLocationError] = useState('');
	const [locating, setLocating] = useState(false);
	const [tracking, setTracking] = useState(false);
	const [following, setFollowing] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		setCatalogueError(false);
		void fetch('/api/map/stations?catalogue=1', { method: 'POST', signal: controller.signal })
			.then(async response => {
				if (!response.ok) throw new Error('catalogue');
				return response.json() as Promise<{ stations: MapStation[] }>;
			})
			.then(({ stations }) => {
				if (!controller.signal.aborted) {
					setCatalogue(Array.from(new Map(stations.map(station => [station.source_id, station])).values()));
				}
			})
			.catch(() => { if (!controller.signal.aborted) setCatalogueError(true); });
		return () => controller.abort();
	}, [catalogueAttempt]);

	const [precision, setPrecision] = useState<number | null>(null);
	const [adjusting, setAdjusting] = useState(false);
	const [manual, setManual] = useState(false);
	const manualPoint = useRef<maplibregl.LngLat | null>(null);

	const showPosition = useCallback((point: maplibregl.LngLatLike, adjusted: boolean) => {
		const map = mapRef.current;
		if (!map) return;
		if (!userMarker.current) {
			userMarker.current = new maplibregl.Marker({ element: buildUserMarker(), subpixelPositioning: true }).setLngLat(point).addTo(map);
		} else {
			userMarker.current.setLngLat(point);
		}
		userMarker.current.getElement().setAttribute('aria-label', adjusted ? 'Posição ajustada manualmente' : 'Sua localização');
	}, []);

	const updatePosition = useCallback(({coords, timestamp}: GeolocationPosition) => {
		if (manualPoint.current || !acceptPosition(userLocation.current, lastFix.current, coords, timestamp)) return false;
		lastFix.current = timestamp;
		userLocation.current = coords;
		setPrecision(Math.ceil(coords.accuracy));
		showPosition([coords.longitude, coords.latitude], false);
		return true;
	}, [showPosition]);

	const pauseFollowing = useCallback(() => {
		cameraMoved.current = true;
		refineCenter.current = false;
		followPosition.current = false;
		setFollowing(false);
	}, []);

	const centerOnFix = useCallback((coords: GeolocationCoordinates) => {
		const map = mapRef.current;
		if (!map) return;
		const zoom = coords.accuracy > 1000 ? 11 : coords.accuracy > 150 ? 13 : Math.max(15, map.getZoom());
		map.stop();
		map.jumpTo({ center: [coords.longitude, coords.latitude], zoom });
		refineCenter.current = coords.accuracy > 150;
	}, []);

	const startWatch = useCallback(() => {
		if (watchId.current !== null) return;
		watchId.current = navigator.geolocation.watchPosition(position => {
			if (watchId.current === null || !updatePosition(position)) return;
			const { coords } = position;
			setLocationError('');
			if (refineCenter.current) centerOnFix(coords);
			else if (followPosition.current) mapRef.current?.panTo([coords.longitude, coords.latitude], { duration: 500 });
		}, error => {
			if (error.code !== 1 || manualPoint.current) return;
			if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
			watchId.current = null;
			userMarker.current?.remove();
			userMarker.current = null;
			userLocation.current = null;
			setPrecision(null);
			lastFix.current = 0;
			setTracking(false);
			pauseFollowing();
			setLocationError(geolocationErrorMessage(error));
		}, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
		setTracking(true);
	}, [updatePosition, pauseFollowing, centerOnFix]);

	const locate = useCallback((automatic = false) => {
		const map = mapRef.current;
		if (!map) return;
		if (!window.isSecureContext || !navigator.geolocation) {
			setLocationError('A localização precisa de HTTPS ou localhost e de um navegador compatível.');
			return;
		}
		const id = ++locateRequest.current;
		setLocating(!automatic);
		refineCenter.current = !automatic || !cameraMoved.current;
		if (!automatic) {
			setSelected(null);
			setSearchOpen(false);
			setShowList(false);
			if (userLocation.current) {
				const { longitude, latitude } = userLocation.current;
				map.jumpTo({ center: [longitude, latitude] });
			}
		}
		setLocationError('');
		getPositionWithFallback(position => {
			if (mapRef.current !== map || id !== locateRequest.current) return;
			setLocating(false);
			updatePosition(position);
			const coords = userLocation.current;
			if (coords && refineCenter.current) centerOnFix(coords);
			startWatch();
		}, error => {
			if (mapRef.current !== map || id !== locateRequest.current) return;
			setLocating(false);
			if (error.code !== 1 && userLocation.current) {
				if (Date.now() - lastFix.current > 15000) setLocationError('Exibindo a última posição conhecida. Confira a localização do dispositivo.');
				return;
			}
			setLocationError(geolocationErrorMessage(error));
		});
	}, [startWatch, updatePosition, centerOnFix]);

	const confirmPoint = () => {
		mapRef.current?.stop();
		const center = mapRef.current?.getCenter();
		if (!center) return;
		manualPoint.current = center;
		showPosition(center, true);
		setManual(true);
		setTracking(false);
		if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
		watchId.current = null;
		setAdjusting(false);
		setLocationError('');
	};

	const restoreDevice = () => {
		manualPoint.current = null;
		setManual(false);
		setPrecision(null);
		userMarker.current?.remove();
		userMarker.current = null;
		userLocation.current = null;
		lastFix.current = 0;
		locate();
	};

	const toggleFollowing = () => {
		if (following) { pauseFollowing(); return; }
		const coords = userLocation.current;
		if (!coords) return;
		followPosition.current = true;
		setFollowing(true);
		mapRef.current?.panTo([coords.longitude, coords.latitude], { duration: 600 });
	};

	useEffect(() => {
		if (!canvasRef.current) return;
		camera.current ??= takeCamera();
		const initial = camera.current;
		if (initial?.station) setSelected(initial.station);

		const map = new maplibregl.Map({
			container: canvasRef.current,
			style: vectorStyle(),
			renderWorldCopies: false,
			center: initial?.center ?? localCenter,
			zoom: initial?.zoom ?? 11,
			attributionControl: { compact: true },
		});
		mapRef.current = map;

		const themeObserver = new MutationObserver(() => map.setStyle(vectorStyle()));
		themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-workspace'] });

		let timer: ReturnType<typeof setTimeout> | undefined;
		const refreshViewport = () => {
			viewportRequest.current?.abort();
			clearTimeout(timer);
			timer = setTimeout(async () => {
				const controller = new AbortController();
				viewportRequest.current = controller;
				setLoading(true);
				setMapError('');
				try {
					const response = await fetch('/api/map/stations?bbox=' + stationBounds(map).join(','), {
						method: 'POST', signal: controller.signal,
					});
					if (!response.ok) throw new Error('stations');
					const data = await response.json() as StationCollection;
					if (!controller.signal.aborted) setViewport(data);
				} catch {
					if (!controller.signal.aborted) setMapError('Não foi possível atualizar os pontos desta área. Mova o mapa para tentar novamente.');
				} finally {
					if (!controller.signal.aborted) setLoading(false);
				}
			}, 250);
		};

		map.on('style.load', () => {
			if (!map.getSource('openmaptiles') || map.getLayer('flash-places')) return;
			map.addLayer({
				id: 'flash-places', type: 'symbol', source: 'openmaptiles', 'source-layer': 'poi', minzoom: 14,
				filter: ['all', ['has', 'name'], ['in', 'class', 'hospital', 'pharmacy', 'school', 'park', 'fuel', 'parking', 'cafe', 'restaurant', 'supermarket', 'railway', 'bus', 'shop', 'college', 'university', 'stadium', 'museum']],
				layout: { 'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-padding': 9, 'text-max-width': 10 },
				paint: { 'text-color': '#9ce3e4', 'text-halo-color': '#101719', 'text-halo-width': 2 },
			});
		});
		map.on('click', event => {
			if (!map.getLayer('flash-places') || map.getContainer().parentElement?.classList.contains('adjusting')) return;
			const place = map.queryRenderedFeatures(event.point, { layers: ['flash-places'] })[0];
			if (place) new maplibregl.Popup({ closeOnMove: true }).setLngLat(event.lngLat).setText('Referência · ' + place.properties.name).addTo(map);
		});
		map.on('load', () => {
   setReady(true);
   refreshViewport();
   cameraMoved.current ||= Boolean(initial?.station);
			locate(!initial?.locate);
  });
		map.on('dragstart', pauseFollowing);
		map.on('zoomstart', event => { if (event.originalEvent) pauseFollowing(); });
		map.on('moveend', refreshViewport);
		
		return () => {
			clearTimeout(timer);
			viewportRequest.current?.abort();
			geocodeRequest.current?.abort();
			locateRequest.current++;
			themeObserver.disconnect();
			if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
			watchId.current = null;
			userMarker.current?.remove();
			userMarker.current = null;
			map.remove();
			mapRef.current = null;
		};
	}, [pauseFollowing, locate]);

	const catalogueOptions = useMemo(() => ({
		operators: operatorOptions(catalogue ?? []),
	}), [catalogue]);
	const filteredCatalogue = useMemo(() => (catalogue ?? []).filter(station => matchesMapFilters(station, filters)), [catalogue, filters]);
	const searchIndex = useMemo(() => (catalogue ?? []).map(station => ({ station, fields: stationSearchFields(station) })), [catalogue]);
	const term = normalizeMapText(query);
	const matches = useMemo(() => {
		if (!term) return [];
		return searchIndex.map(({ station, fields }) => ({ station, rank: rankStationSearch(fields, term) }))
			.filter(({ rank }) => rank >= 0)
			.sort((a, b) => a.rank - b.rank || a.station.name.localeCompare(b.station.name, 'pt-BR'))
			.map(({ station }) => station);
	}, [searchIndex, term]);
	const stationMatches = useMemo(() => matches.filter(station => matchesMapFilters(station, filters)), [matches, filters]);

	const visibleData = useMemo(() => {
		const stations = new Map((catalogue ?? []).map(station => [station.source_id, station]));
		for (const { properties } of viewport.features) stations.set(properties.source_id, properties);
		if (selected && !stations.has(selected.source_id)) stations.set(selected.source_id, selected);
		return { ...viewport, features: Array.from(stations.values()).filter(station => matchesMapFilters(station, filters)).map(toFeature) };
	}, [catalogue, viewport, selected, filters]);

	const selectPin = useCallback((station: MapStation) => {
		pauseFollowing();
		setSelected(station);
		const map = mapRef.current;
		if (!map) return;
		map.easeTo({ center: [station.longitude, station.latitude], zoom: Math.max(map.getZoom(), 16) });
		if (window.innerWidth <= 650) map.getContainer().scrollIntoView({ block: 'start' });
	}, [pauseFollowing]);
	const selectedStation = selected && (visibleData.features.find(feature => feature.properties.source_id === selected.source_id)?.properties ?? selected);
	useStationPins(ready ? mapRef.current : null, visibleData, selectPin, selectedStation?.id);

	const distanceOf = (station: MapStation) => {
		const adjusted = manualPoint.current;
		if (adjusted) return haversineKm(adjusted.lat, adjusted.lng, station.latitude, station.longitude);
		const coords = userLocation.current;
		return coords ? haversineKm(coords.latitude, coords.longitude, station.latitude, station.longitude) : null;
	};
	const updateQuery = (value: string) => {
		geocodeRequest.current?.abort();
		setQuery(value);
		setSearchOpen(Boolean(value.trim()));
		setSubmitted(false);
		setPlaces([]);
		setSearchingPlaces(false);
		setPlaceError(false);
	};
	const chooseStation = (station: MapStation) => {
		updateQuery(station.name);
		setSearchOpen(false);
		selectPin(station);
	};

	const search = async () => {
		if (!term || !ready) return;
		setSearchOpen(true);
		setSubmitted(true);
		geocodeRequest.current?.abort();
		if (matches.length || term.length < 3 || !catalogue) return;
		const controller = new AbortController();
		geocodeRequest.current = controller;
		setSearchingPlaces(true);
		setPlaceError(false);
		const center = mapRef.current?.getCenter();
		const params = new URLSearchParams({ q: query.trim() });
		if (center) {
			params.set('lat', center.lat.toFixed(4));
			params.set('lon', center.lng.toFixed(4));
		}
		try {
			const response = await fetch('/api/map/geocode?' + params, { signal: controller.signal });
			if (!response.ok) throw new Error('geocode');
			const data = await response.json() as { results?: GeocodeResult[] };
			if (!controller.signal.aborted) setPlaces(data.results ?? []);
		} catch {
			if (!controller.signal.aborted) setPlaceError(true);
		} finally {
			if (!controller.signal.aborted) setSearchingPlaces(false);
		}
	};

	const choosePlace = (place: GeocodeResult) => {
		pauseFollowing();
		updateQuery(place.label);
		setSearchOpen(false);
		setSelected(null);
		mapRef.current?.easeTo({ center: [place.longitude, place.latitude], zoom: 13 });
	};

	const activeFilters = mapFiltersActive(filters);
	const count = catalogue && (activeFilters
		? filteredCatalogue.length.toLocaleString('pt-BR') + ' de ' + catalogue.length.toLocaleString('pt-BR')
		: catalogue.length.toLocaleString('pt-BR'));
	const [west, south, east, north] = ready && mapRef.current ? stationBounds(mapRef.current) : [-180, -90, 180, 90];
	const nearby = (showList || !loading) && ready ? visibleData.features.map(feature => feature.properties)
		.filter(station => station.longitude >= west && station.longitude <= east && station.latitude >= south && station.latitude <= north) : [];
	const locationButton = locating ? <Loader2 size={16} className="animate-spin" /> : <Crosshair size={16} />;

	const recenter = <button className="fm-icon-button" onClick={() => manual ? restoreDevice() : locate()} disabled={locating} aria-label="Recentralizar na minha localização" title="Recentralizar na minha localização">{locationButton}</button>;

	return <section className="fm-map" aria-label="Mapa de eletropostos">
		<div className="fm-map-workspace">
			<div className="fm-explore">
				<header className="charge-map-head">
					<h1 className="charge-title">Onde recarregar?</h1>
					<p className="charge-catalogue-count" role="status">
						{count !== null ? <><strong>{count}</strong> {catalogue?.length === 1 && !activeFilters ? 'eletroposto cadastrado' : 'eletropostos cadastrados'}</>
							: catalogueError ? 'Catálogo indisponível' : 'Carregando eletropostos…'}
					</p>
					{catalogueError && <button className="fm-text-button" onClick={() => setCatalogueAttempt(value => value + 1)}>Tentar novamente</button>}
				</header>
				<form className="fm-map-search" onSubmit={event => { event.preventDefault(); void search(); }} role="search"
					onKeyDown={event => { if (event.key === 'Escape') setSearchOpen(false); }}>
					<Search size={17} aria-hidden="true" />
					<input value={query} maxLength={120} onChange={event => updateQuery(event.target.value)}
						onFocus={() => { if (term) setSearchOpen(true); }}
						placeholder="Nome, rede, cidade ou endereço" aria-label="Buscar eletropostos" autoComplete="off" />
					{query && <button type="button" className="fm-search-clear" onClick={() => updateQuery('')} aria-label="Limpar busca"><X size={15} /></button>}
					<button type="submit" className="fm-search-submit" aria-label="Pesquisar" disabled={!ready || !term}><ArrowUpRight size={17} /></button>
				</form>
				{searchOpen && term && <div className="charge-search-results" aria-label="Resultados da busca">
					{stationMatches.length > 0 && <ul>
						{stationMatches.slice(0, submitted ? 40 : 6).map(station => <li key={station.id}>
							<button className="fm-suggest-item" onClick={() => chooseStation(station)} disabled={!ready}>
								<MapPin size={16} aria-hidden="true" />
								<span><strong>{station.name}</strong><small>{stationLocation(station)}</small></span>
							</button>
						</li>)}
					</ul>}
					{!stationMatches.length && !searchingPlaces && !places.length && <p role="status">
						{catalogueError ? 'Não foi possível carregar os eletropostos.' : !catalogue ? 'Carregando o catálogo…'
							: matches.length ? 'Nenhum eletroposto da busca corresponde aos filtros ativos.'
							: placeError ? 'A busca de endereços está indisponível no momento.'
							: 'Nenhum eletroposto cadastrado encontrado.'}
					</p>}
					{searchingPlaces && <p role="status">Buscando endereços…</p>}
					{places.length > 0 && <ul>{places.map(place => <li key={place.id}>
						<button className="fm-suggest-item" onClick={() => choosePlace(place)}><MapPin size={15} /> {place.label}</button>
					</li>)}</ul>}
				</div>}
				<MapFiltersPanel filters={filters} operators={catalogueOptions.operators} onChange={next => {
					setFilters(next);
					if (selected && !matchesMapFilters(selected, next)) setSelected(null);
				}} />
				<div className={'fm-results' + (showList ? ' has-search' : '')}>
					<div className="fm-results-heading">
						<h2>Nesta região</h2>
						{ready && <button className="fm-mobile-results-toggle" onClick={() => setShowList(value => !value)} aria-expanded={showList}>
							{showList ? 'Ocultar lista' : 'Ver lista'}
						</button>}
					</div>
					{showList && <div className="fm-results-list">
						{nearby.slice(0, 40).map(station => <StationCard key={station.id} active={selectedStation?.id === station.id}
							station={station} distance={distanceOf(station)} onClick={() => selectPin(station)} />)}
						{nearby.length > 40 && <p className="fm-results-note">Mostrando 40 pontos. Aproxime o mapa para refinar a região.</p>}
						{!nearby.length && !loading && <p className="fm-results-note">Nenhum eletroposto nesta área com a seleção atual.</p>}
					</div>}
				</div>
			</div>
			<div className={adjusting ? "fm-map-stage adjusting" : "fm-map-stage"}>
				<div ref={canvasRef} className="fm-map-canvas" role="region" aria-label="Mapa interativo de eletropostos" />
				{!ready && !mapError && <div className="fm-map-placeholder"><Loader2 size={26} className="animate-spin" /><p>Carregando mapa…</p></div>}
				{ready && <>
					<div className="fm-map-controls">
						<button onClick={() => mapRef.current?.zoomIn()} aria-label="Aproximar"><Plus size={18} /></button>
						<button onClick={() => mapRef.current?.zoomOut()} aria-label="Afastar"><Minus size={18} /></button>
					</div>
					<div className="fm-map-side-controls">
						{!selectedStation && recenter}
						{!selectedStation && tracking && !manual && !adjusting && <button onClick={toggleFollowing} aria-pressed={following} aria-label={following ? 'Parar de seguir' : 'Seguir minha posição'} title={following ? 'Parar de seguir' : 'Seguir minha posição'}>
							<Navigation size={17} fill={following ? 'currentColor' : 'none'} />
						</button>}
					</div>
					{adjusting && <div className="point-target" aria-hidden="true"><Crosshair size={30} /></div>}
					<div className="position-tools">
						{adjusting ? <>
							<span>Mova o mapa até a mira ficar sobre você.</span>
							<button onClick={() => setAdjusting(false)}>Cancelar</button>
							<button onClick={confirmPoint}>Usar este ponto</button>
						</> : <>
							{manual ? <span>Ponto manual</span> : precision !== null && <span title="Margem de erro estimada pelo dispositivo">{precision > 150 ? 'Aproximada' : 'Precisão'} ±{precision >= 1000 ? (precision / 1000).toLocaleString('pt-BR', {maximumFractionDigits:1}) + ' km' : precision + ' m'}</span>}
							<button onClick={() => {
								pauseFollowing();
								locateRequest.current++;
								setLocating(false);
								setSelected(null);
								setAdjusting(true);
							}}>Ajustar posição</button>
							{manual && <button onClick={restoreDevice}>Usar dispositivo</button>}
						</>}
					</div>
					<details className="charge-key">
						<summary>Legenda</summary>
						<h2>Como ler o mapa</h2>
						<ul>{legendItems.map(([kind, value, label]) => <li key={kind}>
							<span className={pinClass(kind)} aria-hidden="true">{value}</span>{label}
						</li>)}</ul>
						<p>Pino em kW pela maior potência individual ou, se ausente, pelo total informado. O número no círculo conta os eletropostos.</p>
					</details>
				</>}
				{locationError && <div className="location-message" role="alert">{locationError}<button aria-label="Fechar aviso de localização" onClick={() => setLocationError('')}><X size={16}/></button></div>}
				{ready && !locationError && !loading && (viewport.zoomRequired || viewport.limited || viewport.externalUnavailable) && <div className="fm-map-region-hint">
					{viewport.externalUnavailable ? 'Fonte externa indisponível. Exibindo pontos cadastrados.' : 'Aproxime para consultar outras fontes.'}
				</div>}
				{loading && !locationError && <div className="fm-map-loading"><Loader2 size={14} className="animate-spin" /> Atualizando região</div>}
				{mapError && <div className="fm-map-error" role="alert">{mapError}<button aria-label="Fechar aviso" onClick={() => setMapError('')}><X size={15} /></button></div>}
				{selectedStation && ready && <MapStationDetail recenter={recenter} station={selectedStation} distance={distanceOf(selectedStation)} onClose={() => setSelected(null)} />}
			</div>
		</div>
	</section>;
}

function StationCard({ active, station, distance, onClick }: { active: boolean; station: MapStation; distance: number | null; onClick: () => void }) {
	return <button className="fm-station-card" aria-pressed={active} onClick={onClick}>
		<span className="fm-station-card-icon"><Zap size={17} /></span>
		<span className="fm-station-card-body">
			<strong>{station.name}{station.source_id.startsWith('seed_') ? ' · Demonstração' : ''}</strong>
			<small>{stationLocation(station)}</small>
			<span><i style={{ background: STATUS_COLORS[station.status] }} /> {STATUS_LABEL[station.status]} · Recarga {chargingSpeed(station).toLowerCase()} · {powerLabel(station)}
				{distance != null ? ' · ' + distanceLabel(distance) : ''}
			</span>
		</span>
		<Navigation2 size={15} className="fm-station-arrow" />
	</button>;
}
