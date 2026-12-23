import { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { ArrowUpRight, Crosshair, Loader2, MapPin, Zap } from 'lucide-react';
import { type StationCollection, type MapStation } from '@/lib/map-stations';
import { stationBounds, useStationPins } from '@/lib/use-station-pins';
import { localCenter, rememberCamera } from '@/lib/map-camera';
import './map-experience.css';
import { buildUserMarker } from '@/lib/map-markers';
import { getTheme } from '@/lib/theme';
import { getPositionWithFallback } from '@/lib/geolocate';

maplibregl.setWorkerUrl(workerUrl);

const LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const DARK_STYLE = 'https://tiles.openfreemap.org/styles/dark';
const vectorStyle = () => (getTheme() === 'dark' ? DARK_STYLE : LIGHT_STYLE);

/**
 * Compact map preview for the driver home. Renders a lightweight MapLibre map
 * with nearby stations and an overlay CTA that opens the full map experience.
 * It only mounts while the home tab is active, so it never conflicts with the
 * full-screen DriverMap on the "mapa" tab.
 */
export function MapPreview({ onOpen }: { onOpen: () => void }) {
	const canvasRef = useRef<HTMLDivElement | null>(null);
	const mapRef = useRef<maplibregl.Map | null>(null);
	const requestRef = useRef(0);
	const [ready, setReady] = useState(false);
	const [failed,setFailed]=useState(false);
	const [loading, setLoading] = useState(false);
	const [features, setFeatures] = useState<StationCollection>({ type: 'FeatureCollection', features: [] });
	const count = features.features.length;
 const open = useCallback((station?:MapStation, locate = true)=>{
  const map = mapRef.current;
  if (map) rememberCamera(station ? {center:[station.longitude,station.latitude],zoom:16,station} : {center:map.getCenter().toArray(),zoom:map.getZoom(),locate});
  onOpen();
 },[onOpen]);
 useStationPins(ready ? mapRef.current : null, features, open);

 const loadStations = useCallback(async (map: maplibregl.Map) => {
		const bbox = stationBounds(map).join(',');
		const requestId = ++requestRef.current;
		setLoading(true);
		try {
			const response = await fetch(`/api/map/stations?bbox=${bbox}`, { method: 'POST' });
			if (!response.ok) throw new Error('stations');
			const data = (await response.json()) as StationCollection;
			if (requestId !== requestRef.current) return;
			setFailed(false); setFeatures(data);
		} catch {
			if (requestId === requestRef.current) setFailed(true);
		} finally {
			if (requestId === requestRef.current) setLoading(false);
		}
	}, []);

	useEffect(() => {
		if (!canvasRef.current || mapRef.current) return;
		let cancelled = false;
		const map = new maplibregl.Map({
			container: canvasRef.current,
			style: vectorStyle(),
			renderWorldCopies: false,
			center: localCenter,
			zoom: 11,
			attributionControl: { compact: true },
			cooperativeGestures: false,
		});
		mapRef.current = map;

		const themeObserver = new MutationObserver(() => {
			map.setStyle(vectorStyle());
		});
		themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-workspace'] });

		map.on('load', () => {
			if (cancelled) return;
			setReady(true);
			loadStations(map);
			// Try to center on the visitor silently.
			if (navigator.geolocation) {
				getPositionWithFallback(
					(position) => {
						if (cancelled) return;
						const { longitude, latitude, accuracy } = position.coords;
						const center: [number, number] = [longitude, latitude];
						new maplibregl.Marker({ element: buildUserMarker(), subpixelPositioning: true }).setLngLat(center).addTo(map);
						map.easeTo({ center, zoom: accuracy >= 5000 ? 10 : 12, duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600 });
					},
					() => {},
				);
			}
		});

		const onIdle = () => loadStations(map);
		map.on('moveend', onIdle);

		return () => {
			cancelled = true;
			requestRef.current++;
			themeObserver.disconnect();
			map.off('moveend', onIdle);


			map.remove();
			mapRef.current = null;
			setReady(false);
		};
	}, [loadStations]);

	return (
		<section className="panel map-preview" aria-label="Mapa de eletropostos">
			<div className="map-preview-head">
				<div className="flex items-center gap-2">
					<span className="map-preview-icon"><MapPin size={16} /></span>
					<div>
						<h2 className="section-title">Onde recarregar?</h2>
						<p className="map-preview-sub">Selecione um ponto para ver preço e conectores.</p>
					</div>
				</div>
				<button className="btn btn-primary" onClick={()=>open()}>
					Explorar mapa <ArrowUpRight size={14} />
				</button>
			</div>
			<div className="map-preview-stage" onClickCapture={e=>{if (!(e.target as Element).closest("a, .station-pin, .map-preview-locate, .map-preview-cta, .maplibregl-ctrl")) {e.stopPropagation();open();}}}>
				<div ref={canvasRef} className="map-preview-canvas" role="region" aria-label="Prévia do mapa de eletropostos" />
				{!ready && (
					<div className="map-preview-placeholder">
						<Loader2 size={22} className="animate-spin" />
						<p>Carregando mapa...</p>
					</div>
				)}
				{ready && (
					<>
						<button className="map-preview-locate" onClick={()=>open(undefined, true)} aria-label="Recentralizar na minha localização" title="Recentralizar na minha localização">
							<Crosshair size={16} />
						</button>
						<div className="map-preview-overlay">
							<span className="map-preview-count"><Zap size={12} fill="currentColor" /> {failed ? 'Falha ao atualizar a região' : <>{count} {count === 1 ? 'ponto' : 'pontos'} na região{features.externalUnavailable || features.zoomRequired ? ' · cobertura parcial' : ''}</>}</span>
							<button className="map-preview-cta" onClick={()=>open()}>
								Ver detalhes <ArrowUpRight size={13} />
							</button>
						</div>
						{loading && <div className="map-preview-loading"><Loader2 size={12} className="animate-spin" /> Atualizando</div>}
					</>
				)}
			</div>
		</section>
	);
}

export type { MapStation };
