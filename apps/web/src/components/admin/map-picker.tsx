import { validLocation } from '@/lib/map-stations';
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Search, Loader2, MapPin } from 'lucide-react';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
maplibregl.setWorkerUrl(workerUrl);

type GeocodeResult = { id: string; label: string; latitude: number; longitude: number };

const OSM_STYLE = 'https://tiles.openfreemap.org/styles/dark';

/** Mini map for picking a station location: draggable marker, click-to-place, address search. */
export function MapPicker({ lat, lng, onChange }: { lat: number; lng: number; onChange: (lat: number, lng: number) => void }) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<maplibregl.Map | null>(null);
	const markerRef = useRef<maplibregl.Marker | null>(null);
	const [query, setQuery] = useState('');
	const [suggestions, setSuggestions] = useState<GeocodeResult[]>([]);
	const [notice, setNotice] = useState('');
	const [searching, setSearching] = useState(false);

	useEffect(() => {
		if (!containerRef.current || mapRef.current) return;
		const map = new maplibregl.Map({
			container: containerRef.current,
			style: OSM_STYLE,
			center: validLocation(lat,lng) ? [lng,lat] : [-51.9253,-14.235],
			renderWorldCopies: false,
			zoom: validLocation(lat,lng) ? 18 : 4,
		});
		mapRef.current = map;

		map.addControl(new maplibregl.NavigationControl({ showCompass: false }));
		const marker = new maplibregl.Marker({ draggable: true, color: '#00664e', subpixelPositioning: true });
		markerRef.current = marker;
		marker.on('dragend', () => {
			const point = marker.getLngLat().wrap();
			onChange(point.lat, point.lng);
		});

		map.on('click', (e: maplibregl.MapMouseEvent) => {
			markerRef.current?.setLngLat(e.lngLat);
			onChange(e.lngLat.lat, e.lngLat.lng);
		});

		return () => {
			map.remove();
			mapRef.current = null;
			markerRef.current = null;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		const map = mapRef.current;
		const marker = markerRef.current;
		if (!map || !marker) return;
		if (!validLocation(lat, lng)) { marker.remove(); return; }
		marker.setLngLat([lng,lat]).addTo(map);
		map.easeTo({ center: [lng,lat], zoom: Math.max(18, map.getZoom()), duration: 350 });
	}, [lat, lng]);

	async function runSearch() {
		if (query.trim().length < 3) return;
		setSearching(true); setNotice('');
		try {
			const res = await fetch(`/api/map/geocode?q=${encodeURIComponent(query)}`);
			if (!res.ok) throw new Error('fail');
			const data = (await res.json()) as { results: GeocodeResult[] };
			setSuggestions(data.results);
			if (!data.results.length) setNotice('Endereço não encontrado. Marque o ponto no mapa.');
		} catch {
			setNotice('Busca indisponível. Informe as coordenadas ou clique no mapa.');
			setSuggestions([]);
		} finally {
			setSearching(false);
		}
	}

	function goTo(r: GeocodeResult) {
		markerRef.current?.setLngLat([r.longitude, r.latitude]);
		onChange(r.latitude, r.longitude);
		setSuggestions([]);
		setQuery(r.label.split(',').slice(0, 2).join(','));
	}

	return (
		<div className="map-picker">
			<div className="map-picker-search">
				<Search size={15} className="text-muted-foreground" />
				<input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void runSearch(); } }} placeholder="Buscar endereço para posicionar..." aria-label="Buscar endereço" />
				{searching ? <Loader2 size={14} className="animate-spin" /> : <button type="button" className="btn-quiet !px-2 !py-1" onClick={runSearch}>Buscar</button>}
			</div>
			<p className="text-xs" role="status">{notice || 'Busque o endereço e ajuste o pino sobre o carregador.'}</p>
			{suggestions.length > 0 && (
				<div className="map-picker-suggestions">
					{suggestions.map((r) => (
						<button type="button" key={r.id} className="map-suggestion" onClick={() => goTo(r)}>
							<MapPin size={14} className="text-[#8caa28]" /> <span>{r.label}</span>
						</button>
					))}
				</div>
			)}
			<div className="map-picker-canvas-wrap">
				<div ref={containerRef} className="map-picker-canvas" role="application" aria-label="Seletor de localização" />
				<p className="map-picker-hint">Arraste o marcador ou clique no mapa para ajustar a posição exata.</p>
			</div>
			<div className="map-picker-coords">
				<label className="field">Latitude<input type="number" required min={-90} max={90} step="any" value={Number.isFinite(lat) ? lat : ''} onChange={(e) => onChange(e.target.valueAsNumber, lng)} />{Math.abs(lat)>90&&<small role="alert">Use uma latitude entre −90 e 90.</small>}</label>
				<label className="field">Longitude<input type="number" required min={-180} max={180} step="any" value={Number.isFinite(lng) ? lng : ''} onChange={(e) => onChange(lat, e.target.valueAsNumber)} />{Math.abs(lng)>180&&<small role="alert">Use uma longitude entre −180 e 180.</small>}</label>
			</div>
		</div>
	);
}
