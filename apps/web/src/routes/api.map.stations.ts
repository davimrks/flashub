import { json, withApi, apiError } from '@/lib/api.server';
import { readPublishedStations } from '@/lib/station-catalogue.server';
import {
	fromOsm,
	toFeature,
	type StationCollection,
	type MapStation,
} from '@/lib/map-stations';

type OverpassElement = {
	type: 'node' | 'way';
	id: number;
	lat?: number;
	lon?: number;
	center?: { lat: number; lon: number };
	tags?: Record<string, string>;
};

// Cache only the external data; administrative changes must be visible on the next request.
const CACHE_TTL = 10 * 60 * 1000;
const cache = new Map<string, { at: number; stations: MapStation[] }>();



const OVERPASS_ENDPOINTS = [
	'https://overpass.kumi.systems/api/interpreter',
	'https://overpass-api.de/api/interpreter',
	'https://overpass.private.coffee/api/interpreter',
];

async function fetchOverpass(minLat: number, minLon: number, maxLat: number, maxLon: number): Promise<MapStation[] | null> {
	const query = `[out:json][timeout:25];
(node["amenity"="charging_station"](${minLat},${minLon},${maxLat},${maxLon});way["amenity"="charging_station"](${minLat},${minLon},${maxLat},${maxLon}););
out center;`;

	const body = `data=${encodeURIComponent(query)}`;

	for (const endpoint of OVERPASS_ENDPOINTS) {
		try {
			const response = await fetch(endpoint, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/x-www-form-urlencoded',
					'User-Agent': 'EV-Intelligence-Map/1.0 (contato@evintelligence.com.br)',
				},
				body,
				signal: AbortSignal.timeout(3500),
			});

			if (!response.ok) continue;

			const body_text = (await response.json()) as { elements?: OverpassElement[] };
			const stations: MapStation[] = [];

			for (const el of body_text.elements || []) {
				const lat = el.lat ?? el.center?.lat;
				const lon = el.lon ?? el.center?.lon;
				if (lat == null || lon == null || !el.tags) continue;
				const station = fromOsm(el.tags, `${el.type}_${el.id}`, lat, lon);
				if (station) stations.push(station);
			}

			return stations;
		} catch {
			// try the next endpoint
		}
	}

	return null;
}

const stationsHandler = withApi(async ({ request }) => {
	const url = new URL(request.url);
	const bbox = url.searchParams.get('bbox');

	if (url.searchParams.has('catalogue')) {
  const { stations } = await readPublishedStations(request, -90, -180, 90, 180);
  return json({ stations });
 }

 if (url.searchParams.has('regions')) {
  const { stations } = await readPublishedStations(request, -90, -180, 90, 180);
  const states = new Map<string, [number,number,number,number]>();
  for (const {state, longitude:x, latitude:y} of stations) {
   if (!state) continue;
   const [w,s,e,n] = states.get(state) || [x,y,x,y];
   states.set(state,[Math.min(w,x),Math.min(s,y),Math.max(e,x),Math.max(n,y)]);
  }
  return json(Object.fromEntries(states));
 }

 if (!bbox) {
		return apiError(422, 'bbox (minLon,minLat,maxLon,maxLat) é obrigatório');
	}

	const parts = bbox.split(',');
	const [minLon, minLat, maxLon, maxLat] = parts.map(Number);
	if (parts.length !== 4 || parts.some((part) => !part.trim()) || ![minLon, minLat, maxLon, maxLat].every(Number.isFinite) || minLat < -90 || maxLat > 90 || minLon < -180 || maxLon > 180 || minLat >= maxLat || minLon >= maxLon) {
		return apiError(422, 'bbox inválido');
	}

	// Keep showing registered stations at national zoom, but limit external queries.
	const zoomRequired = maxLat - minLat > 8 || maxLon - minLon > 8;
	const key = `${minLat},${minLon},${maxLat},${maxLon}`;
	const cached = cache.get(key);
	const osmPromise = zoomRequired || url.searchParams.has('local') ? Promise.resolve([] as MapStation[]) : cached && Date.now() - cached.at < CACHE_TTL
		? Promise.resolve(cached.stations)
		: fetchOverpass(minLat, minLon, maxLat, maxLon).then((stations) => {
			if (stations) {
				cache.set(key, { at: Date.now(), stations });
				if (cache.size > 100) cache.delete(cache.keys().next().value!);
			}
			return stations;
		});
	const [externalStations, pbResult] = await Promise.all([osmPromise, readPublishedStations(request, minLat, minLon, maxLat, maxLon)]);
	const osmStations = externalStations || [];
	const pbStations = pbResult.stations;

	const seen = new Set<string>();
	const merged: MapStation[] = [];

	for (const s of pbStations) {
		seen.add(s.source_id);
		merged.push(s);
	}
	for (const s of osmStations) {
		if (!seen.has(s.source_id)) {
			seen.add(s.source_id);
			merged.push(s);
		}
	}

	const data: StationCollection = {
		type: 'FeatureCollection',
		features: merged.map(toFeature),
		zoomRequired,
		limited: pbResult.limited,
		externalUnavailable: externalStations === null,
	};
	return json(data);
});

export const loader = stationsHandler;
export const action = stationsHandler;
