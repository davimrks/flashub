import './benefit-map.css';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import Supercluster from 'supercluster';
import { affordable, type Place } from '@/lib/benefits';
import { buildUserMarker } from '@/lib/map-markers';
import { mapStyle } from '@/lib/map-style';
import { stationBounds } from '@/lib/use-station-pins';
import { NetworkMark } from './network-mark';
import { ShopIcon } from './shop-icon';

maplibregl.setWorkerUrl(workerUrl);

export type Box = [west: number, south: number, east: number, north: number];
export type Network = { name: string; color: string; id?: string; logo?: string };
type Totals = { benefits: number; fits: number };
type Props = {
	/** Every place that can appear on this map. */
	places: Place[];
	/** Where the camera rests while nothing is selected. */
	region: Place[];
	selected?: Place;
	shop?: string;
	hot?: string;
	network?: Network;
	user?: GeolocationCoordinates;
	/** Height hidden behind the sheet, in px. */
	cover?: number;
	/** A picture of the place: no gestures and no zoom buttons. */
	still?: boolean;
	onSelect?: (station: string) => void;
	onShop?: (shop: string) => void;
	onView?: (box: Box) => void;
};

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const settle = (t: number) => 1 - (1 - t) ** 4;
const at = (p: Place): [number, number] => [p.station.longitude, p.station.latitude];
const around = (places: Place[]) => places.reduce((b, p) => b.extend(at(p)), new maplibregl.LngLatBounds());
const frame = (cover: number) => (cover ? { top: 74, left: 60, right: 60, bottom: cover + 14 } : { top: 90, left: 90, right: 90, bottom: 110 });
const several = (n: number, one: string, many: string) => n.toLocaleString('pt-BR') + ' ' + (n === 1 ? one : many);

/** The city from above, with each shop named at the point where it is registered. */
export default function BenefitMap(props: Props) {
	const { places, region, selected, shop, hot, network, user, cover = 0, still, onSelect, onShop } = props;
	const live = useRef(props);
	live.current = props;
	const box = useRef<HTMLDivElement>(null);
	const [map, setMap] = useState<maplibregl.Map>();
	const [failed, setFailed] = useState(false);
	const [attempt, retry] = useState(0);

	// Stations with nothing to offer are painted by the map itself, so hundreds of them cost nothing.
	const plain = useMemo(
		() => ({
			type: 'FeatureCollection' as const,
			features: (network ? [] : places.filter(p => !p.count && !p.shops.length)).map(p => ({
				type: 'Feature' as const,
				geometry: { type: 'Point' as const, coordinates: at(p) },
				properties: { id: p.station.id },
			})),
		}),
		[places, network],
	);
	const plainRef = useRef(plain);
	plainRef.current = plain;

	useEffect(() => {
		let m: maplibregl.Map;
		const { selected, region, still, cover = 0 } = live.current;
		try {
			m = new maplibregl.Map({
				container: box.current!,
				style: mapStyle(),
				...(selected ? { center: at(selected), zoom: still ? 14.6 : 16.2 }
				: region.length ? { bounds: around(region), fitBoundsOptions: { padding: frame(cover), maxZoom: 13 } }
				: { center: [-51.9, -14.2] as [number, number], zoom: 3.4 }),
				maxPitch: 0,
				dragRotate: false,
				pitchWithRotate: false,
				touchPitch: false,
				renderWorldCopies: false,
				interactive: !still,
				attributionControl: { compact: true },
				fadeDuration: reduced() ? 0 : 200,
			});
		} catch {
			setFailed(true);
			return;
		}
		m.touchZoomRotate.disableRotation();
		if (!still) m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
		const late = setTimeout(() => setFailed(true), 15000);
		m.once('idle', () => {
			clearTimeout(late);
			setFailed(false);
			// The credits show up first and then fold into the information button.
			box.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
		});
		m.on('style.load', () => {
			m.addSource('plain', { type: 'geojson', data: plainRef.current });
			m.addLayer({
				id: 'plain',
				type: 'circle',
				source: 'plain',
				paint: {
					'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 2.5, 12, 5.5, 16, 8],
					'circle-color': '#8aa395',
					'circle-stroke-color': '#0c1815',
					'circle-stroke-width': 2,
				},
			});
		});
		m.on('click', 'plain', e => live.current.onSelect?.(String(e.features?.[0]?.properties?.id || '')));
		m.on('mouseenter', 'plain', () => (m.getCanvas().style.cursor = 'pointer'));
		m.on('mouseleave', 'plain', () => (m.getCanvas().style.cursor = ''));
		setMap(m);
		return () => {
			clearTimeout(late);
			setMap(undefined);
			m.remove();
		};
	}, [attempt]);

	useEffect(() => {
		(map?.getSource('plain') as maplibregl.GeoJSONSource | undefined)?.setData(plain);
	}, [map, plain]);

	useEffect(() => {
		if (!map || !user) return;
		const marker = new maplibregl.Marker({ element: buildUserMarker(), subpixelPositioning: true }).setLngLat([user.longitude, user.latitude]).addTo(map);
		return () => void marker.remove();
	}, [map, user]);

	// The camera follows the selection and goes back to the region when it is cleared.
	const target = selected?.station.id || region.map(p => p.station.id).join();
	const resting = useRef<{ target: string; cover: number }>(undefined);
	useEffect(() => {
		if (!map) return;
		const before = resting.current;
		resting.current = { target, cover };
		if (!before && !cover && !live.current.selected) return;
		// Moving the sheet keeps a chosen point in sight, but never undoes the region the person is looking at.
		if (before?.target === target && before.cover && !live.current.selected) return;
		const { selected, region, still } = live.current;
		const duration = still || !before || !before.cover !== !cover || reduced() ? 0 : before.target === target ? 250 : 800;
		if (selected) map.easeTo({ center: at(selected), zoom: still ? 14.6 : Math.max(16.2, map.getZoom()), padding: { bottom: cover }, offset: [0, still ? 14 : 36], duration, easing: settle });
		else if (region.length) {
			map.setPadding({ bottom: 0 });
			map.fitBounds(around(region), { padding: frame(cover), maxZoom: 13, duration, easing: settle });
		}
	}, [map, target, cover]);

	const index = useMemo(
		() =>
			new Supercluster<{ place: Place }, Totals>({
				radius: 56,
				maxZoom: 15,
				map: ({ place }) => ({ benefits: place.count, fits: place.fits }),
				reduce: (sum, item) => {
					sum.benefits += item.benefits;
					sum.fits += item.fits;
				},
			}).load(
				places
					.filter(p => p !== selected && (network || p.count || p.shops.length))
					.map(place => ({ type: 'Feature', geometry: { type: 'Point', coordinates: at(place) }, properties: { place } })),
			),
		[places, selected, network],
	);
	const [groups, setGroups] = useState<{ group: ReturnType<typeof index.getClusters>[number]; below: boolean }[]>([]);
	useEffect(() => {
		if (!map) return;
		let level = -1;
		const draw = () => {
			level = Math.floor(map.getZoom());
			// A label that would cover another one goes below its point, so both names stay readable.
			const taken: [number, number, number, number][] = [];
			setGroups(
				index.getClusters(stationBounds(map), level).map(group => ({ group, ...map.project(group.geometry.coordinates as [number, number]) })).sort((a, b) => a.y - b.y).map(({ group, x, y }) => {
					const place = 'cluster' in group.properties ? undefined : group.properties.place;
					const half = (place ? Math.min(190, (place.shops[0]?.shop.name.length || 0) * 8) + (place.shops.length > 1 ? 86 : 58) : 140) / 2;
					const free = (top: number) => taken.every(([l, t, r, b]) => x + half < l || x - half > r || top + 46 < t || top > b);
					const below = !free(y - 53) && free(y + 7);
					const top = below ? y + 7 : y - 53;
					taken.push([x - half, top, x + half, top + 46]);
					return { group, below };
				}),
			);
		};
		const zoomed = () => {
			if (Math.floor(map.getZoom()) !== level) draw();
		};
		draw();
		map.on('zoom', zoomed);
		map.on('moveend', draw);
		return () => {
			map.off('zoom', zoomed);
			map.off('moveend', draw);
		};
	}, [map, index]);

	// Only what is really visible counts as "this region": the sheet may cover part of the map.
	useEffect(() => {
		if (!map) return;
		const tell = () => {
			const { clientWidth: w, clientHeight: h } = map.getContainer();
			const a = map.unproject([0, 0]);
			const b = map.unproject([w, Math.max(80, h - (live.current.cover || 0))]);
			live.current.onView?.([a.lng, b.lat, b.lng, a.lat]);
		};
		tell();
		map.on('moveend', tell);
		return () => void map.off('moveend', tell);
	}, [map, cover]);

	return (
		<div className="bm" data-still={still || undefined}>
			<div ref={box} className="bm-canvas" role="region" aria-label="Mapa dos benefícios" />
			{failed && (
				<div className="bm-failed" role="status">
					<b>O mapa não abriu</b>
					<p>A lista continua funcionando.</p>
					{!still && (
						<button className="btn" onClick={() => { setFailed(false); retry(n => n + 1); }}>
							Tentar de novo
						</button>
					)}
				</div>
			)}
			{map && !still && groups.map(({ group, below }) => {
				const spot = group.geometry.coordinates as [number, number];
				if ('cluster' in group.properties) {
					const { cluster_id, point_count, benefits, fits } = group.properties;
					const text = benefits ? several(benefits, 'benefício', 'benefícios') : several(point_count, 'ponto', 'pontos');
					return (
						<Pin key={'g' + cluster_id} map={map} spot={spot}>
							<button className="bm-group" data-fits={fits > 0} aria-label={text + ' em ' + several(point_count, 'eletroposto', 'eletropostos') + '. Aproximar o mapa'}
								onClick={() => map.easeTo({ center: spot, zoom: Math.min(17, index.getClusterExpansionZoom(cluster_id) + 0.4), duration: reduced() ? 0 : 500, easing: settle })}>
								{network && <NetworkMark {...network} />}
								{text}
							</button>
						</Pin>
					);
				}
				const { place } = group.properties;
				const [main, ...others] = place.shops;
				return (
					<Pin key={place.station.id} map={map} spot={spot} raised={hot === place.station.id} anchor={below ? 'top' : 'bottom'}>
						<button className="bm-pin" data-below={below || undefined} data-fits={place.fits > 0} data-hot={hot === place.station.id || undefined} data-bare={!main || undefined} onClick={() => onSelect?.(place.station.id)}
							aria-label={(main ? place.shops.map(s => s.shop.name).join(', ') + ', em ' : '') + place.name + '. ' + (place.count ? several(place.count, 'benefício', 'benefícios') + (place.fits ? ', ' + several(place.fits, 'cabe', 'cabem') + ' no seu saldo' : '') : 'Sem benefícios de comércios')}>
							{network && <NetworkMark {...network} />}
							{main && (
								<>
									{!network && <i><ShopIcon kind={main.kind} /></i>}
									<span>{main.shop.name}</span>
									{others.length > 0 && <em>+{others.length}</em>}
								</>
							)}
						</button>
					</Pin>
				);
			})}
			{map && selected && (
				<Pin map={map} spot={at(selected)} raised>
					<div className="bm-here">
						<span className="bm-ring" />
						<div className="bm-shops">
							{(still ? selected.shops.filter(s => !shop || s.shop.id === shop).slice(0, 1) : selected.shops).map(({ shop: s, kind, benefits }) => (
								<button key={s.id} data-on={shop === s.id || undefined} data-off={(shop && shop !== s.id) || undefined} data-fits={benefits.some(affordable)} onClick={() => onShop?.(s.id)} tabIndex={still ? -1 : undefined}>
									<i><ShopIcon kind={kind} /></i>
									{s.name}
								</button>
							))}
						</div>
						<span className="bm-station">{selected.name}</span>
					</div>
				</Pin>
			)}
		</div>
	);
}

function Pin({ map, spot: [lng, lat], raised, anchor = 'bottom', children }: { map: maplibregl.Map; spot: [number, number]; raised?: boolean; anchor?: 'top' | 'bottom'; children: ReactNode }) {
	const [element] = useState(() => {
		const el = document.createElement('div');
		// The button inside is the control. Without this MapLibre would announce the wrapper as one too.
		el.setAttribute('role', 'presentation');
		el.setAttribute('aria-label', '');
		return el;
	});
	useEffect(() => {
		const marker = new maplibregl.Marker({ element, anchor, subpixelPositioning: true }).setLngLat([lng, lat]).addTo(map);
		return () => void marker.remove();
	}, [map, element, anchor, lng, lat]);
	useEffect(() => {
		element.style.zIndex = raised ? '3' : '';
	}, [element, raised]);
	return createPortal(children, element);
}
