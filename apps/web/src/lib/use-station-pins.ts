import { useEffect } from 'react';
import * as maplibregl from 'maplibre-gl';
import Supercluster from 'supercluster';
import { powerLabel, hasTechnology, type MapStation, type StationCollection } from './map-stations';
import { buildClusterContent, buildMarkerContent } from './map-markers';

export function stationBounds(map: maplibregl.Map): [number, number, number, number] {
	const b = map.getBounds();
	return [Math.max(-180, b.getWest()), Math.max(-90, b.getSouth()), Math.min(180, b.getEast()), Math.min(90, b.getNorth())];
}

export function useStationPins(map: maplibregl.Map | null, data: StationCollection, select: (s: MapStation) => void, selectedId?: string) {
	useEffect(() => {
		if (!map) return;
		const selected = data.features.find(feature => feature.properties.id === selectedId);
  const index = new Supercluster<MapStation, { dc: boolean }>({
			radius: 54, maxZoom: 20,
			map: station => ({ dc: hasTechnology(station, 'DC') }),
			reduce: (group, point) => { group.dc ||= point.dc; },
		})
   .load(selected ? data.features.filter(feature => feature !== selected) : data.features);
		const pins = new Map<string, maplibregl.Marker>();
		let popup: maplibregl.Popup | undefined;
		function draw() {
			if (!map) return;
			const zoom = Math.floor(map.getZoom());
			const keep = new Set<string>();
			const clusters = index.getClusters(stationBounds(map), Math.min(zoom, 20));
   if (selected) clusters.push(selected);
   for (const feature of clusters) {
				const item = feature.properties;
				if ('cluster' in item) {
					const id = item.cluster_id;
					const key = 'group-' + id;
					keep.add(key);
					if (pins.has(key)) continue;
					const center = feature.geometry.coordinates as [number, number];
					const el = buildClusterContent(item.point_count, item.dc);
					el.onclick = e => {
						e.stopPropagation();
						const target = index.getClusterExpansionZoom(id);
						if (zoom < 20) {
							map.easeTo({ center, zoom: Math.min(20, target) });
							return;
						}
						const list = document.createElement('div');
						list.className = 'fm-pin-list';
						for (const leaf of index.getLeaves(id, Infinity)) {
							const button = document.createElement('button');
							button.textContent = leaf.properties.name + ' · ' + powerLabel(leaf.properties);
							button.onclick = () => { popup?.remove(); select(leaf.properties); };
							list.append(button);
						}
						popup?.remove();
						popup = new maplibregl.Popup({ closeOnMove: true }).setLngLat(center).setDOMContent(list).addTo(map);
					};
					pins.set(key, new maplibregl.Marker({ element: el }).setLngLat(center).addTo(map));
					continue;
				}
				
				const key = item.id;
				keep.add(key);
				if (pins.has(key)) continue;
				const el = buildMarkerContent(item);
				el.setAttribute('aria-pressed',String(item.id===selectedId));
				el.onclick = e => { e.stopPropagation(); select(item); };
				// Use the original decimal coordinates, never a tile's quantized geometry.
				pins.set(key, new maplibregl.Marker({ element: el, anchor: 'bottom', offset:[0,0], subpixelPositioning: true })
					.setLngLat([item.longitude, item.latitude]).addTo(map));
			}
			for (const [key, pin] of pins) {
				if (!keep.has(key)) { pin.remove(); pins.delete(key); }
			}
		}
		draw();
		// MapLibre repositions DOM markers during pan. Recluster only at integer zoom changes and on arrival.
  let level = Math.floor(map.getZoom());
  const redrawZoom = () => {
   const next = Math.floor(map.getZoom());
   if (next !== level) {level = next; draw();}
  };
  map.on('zoom', redrawZoom);
  map.on('moveend',draw);
		return () => {
			map.off('zoom',redrawZoom);
   map.off('moveend',draw);
			popup?.remove();
			pins.forEach(pin => pin.remove());
		};
	}, [map, data, select, selectedId]);
}
