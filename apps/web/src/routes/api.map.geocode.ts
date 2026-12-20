import { json, withApi, apiError } from '@/lib/api.server';

type PhotonFeature = {
	geometry: { coordinates: [number, number] };
	properties: { name?: string; street?: string; housenumber?: string; district?: string; city?: string; state?: string; country?: string; postcode?: string; osm_id?: number | string };
};

type NominatimItem = { place_id: number | string; display_name: string; lat: string; lon: string };

type GeocodeResult = { id: string; label: string; latitude: number; longitude: number };

const USER_AGENT = 'EV-Intelligence-Map/1.0 (geocoding)';

const uniqueParts = (parts: Array<string | undefined>) => {
	const out: string[] = [];
	for (const part of parts) {
		const value = part ? String(part).trim() : '';
		if (value && !out.includes(value)) out.push(value);
	}
	return out;
};

/** Photon (Komoot): rápido e com viés de proximidade. Não aceita `lang=pt` (retorna 400), por isso o idioma não é enviado. */
async function searchPhoton(q: string, lat: number | null, lon: number | null): Promise<GeocodeResult[]> {
	const params = new URLSearchParams({ q, limit: '8' });
	if (lat !== null && lon !== null) {
		params.set('lat', String(lat));
		params.set('lon', String(lon));
	}
	const response = await fetch(`https://photon.komoot.io/api/?${params}`, {
		headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
		signal: AbortSignal.timeout(8000),
	});
	if (!response.ok) throw new Error(`photon geocode failed: ${response.status} ${response.statusText}`);
	const body = (await response.json()) as { features?: PhotonFeature[] };
	return (body.features || []).map((f) => {
		const [lon2, lat2] = f.geometry.coordinates;
		const p = f.properties;
		const street = uniqueParts([p.street, p.housenumber]).join(', ');
		const label = uniqueParts([p.name, street, p.district, p.city, p.state, p.country]).join(', ');
		return {
			id: String(p.osm_id || `${lat2},${lon2}`),
			label: label || `${lat2.toFixed(4)}, ${lon2.toFixed(4)}`,
			latitude: lat2,
			longitude: lon2,
		};
	});
}

/** Nominatim (OpenStreetMap): serviço reserva quando o Photon falha ou não encontra nada. */
async function searchNominatim(q: string): Promise<GeocodeResult[]> {
	const params = new URLSearchParams({ q, format: 'jsonv2', limit: '8', 'accept-language': 'pt-BR', countrycodes: 'br' });
	const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, {
		headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' },
		signal: AbortSignal.timeout(8000),
	});
	if (!response.ok) throw new Error(`nominatim geocode failed: ${response.status} ${response.statusText}`);
	const items = (await response.json()) as NominatimItem[];
	return (items || [])
		.map((item) => ({ id: String(item.place_id), label: item.display_name, latitude: Number(item.lat), longitude: Number(item.lon) }))
		.filter((item) => Number.isFinite(item.latitude) && Number.isFinite(item.longitude));
}

const parseCoord = (value: string | null, min: number, max: number) => {
	if (value === null || value.trim() === '') return null;
	const n = Number(value);
	return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

/**
 * Busca de endereço/local. Parâmetros: `q` (obrigatório) e, opcionalmente,
 * `lat`/`lon` para priorizar resultados perto do usuário ou do centro do mapa.
 * Usado pelo mapa do motorista e pelo seletor de estações do admin.
 */
export const loader = withApi(async ({ request }) => {
	const url = new URL(request.url);
	const q = url.searchParams.get('q');

	if (!q || q.trim().length < 3) {
		return apiError(422, 'Informe um local, cidade ou CEP para pesquisar.');
	}

	const term = q.trim().slice(0, 120);
	const lat = parseCoord(url.searchParams.get('lat'), -90, 90);
	const lon = parseCoord(url.searchParams.get('lon'), -180, 180);

	let results: GeocodeResult[] = [];
	let primaryError: unknown = null;

	try {
		results = await searchPhoton(term, lat, lon);
	} catch (error) {
		primaryError = error;
	}

	if (!results.length) {
		try {
			results = await searchNominatim(term);
			primaryError = null;
		} catch {
			// Só vira erro se o Photon também tiver falhado; se ele respondeu (vazio), devolvemos lista vazia.
			if (primaryError) throw primaryError;
		}
	}

	return json({ configured: true, results });
});
