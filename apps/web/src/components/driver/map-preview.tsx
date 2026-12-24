import { useCallback, useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Crosshair, Loader2, Zap } from 'lucide-react';
import { type StationCollection, type MapStation } from '@/lib/map-stations';
import { stationBounds, useStationPins } from '@/lib/use-station-pins';
import { localCenter, rememberCamera } from '@/lib/map-camera';
import './map-experience.css';
import { buildUserMarker } from '@/lib/map-markers';
import { mapStyle } from '@/lib/map-style';
import { getPositionWithFallback } from '@/lib/geolocate';

maplibregl.setWorkerUrl(workerUrl);

/**
 * Compact map preview for the driver home. Renders a lightweight MapLibre map
 * with nearby stations. A tap anywhere opens the full map experience.
 * It only mounts while the home tab is active, so it never conflicts with the
 * full-screen DriverMap on the "mapa" tab.
 */
export function MapPreview({ onOpen }: { onOpen: () => void }) {
	const stageRef = useRef<HTMLDivElement | null>(null);
	const [near, setNear] = useState(false);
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
		// The map only starts when it is about to be seen.
		const watch = new IntersectionObserver(([entry]) => {
			if (!entry.isIntersecting) return;
			watch.disconnect();
			setNear(true);
		}, { rootMargin: '200px' });
		watch.observe(stageRef.current!);
		return () => watch.disconnect();
	}, []);

	useEffect(() => {
		if (!near || !canvasRef.current || mapRef.current) return;
		let cancelled = false;
		const map = new maplibregl.Map({
			container: canvasRef.current,
			style: mapStyle(),
			renderWorldCopies: false,
			center: localCenter,
			zoom: 11,
			attributionControl: { compact: true },
			// A still picture: dragging scrolls the page, and a tap opens the full map.
			interactive: false,
		});
		mapRef.current = map;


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
			map.off('moveend', onIdle);


			map.remove();
			mapRef.current = null;
			setReady(false);
		};
	}, [near, loadStations]);

	return (
		<section className="map-preview on-dark" aria-label="Mapa de eletropostos">
			<div className="map-preview-stage" ref={stageRef} onClickCapture={e=>{if (!(e.target as Element).closest("a, .station-pin, .map-preview-locate, .maplibregl-ctrl")) {e.stopPropagation();open();}}}>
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
							<span className="map-preview-count"><Zap size={12} fill="currentColor" /> {failed ? 'Falha ao atualizar a região' : loading && !count ? 'Buscando eletropostos' : <>{count} {count === 1 ? 'eletroposto' : 'eletropostos'} na região{features.externalUnavailable || features.zoomRequired ? ' · cobertura parcial' : ''}</>}</span>
						</div>
						{loading && count > 0 && <div className="map-preview-loading"><Loader2 size={12} className="animate-spin" /> Atualizando</div>}
					</>
				)}
			</div>
		</section>
	);
}

export type { MapStation };
