/**
 * Shared types and helpers for the intelligent EV charging map.
 *
 * Pure and client-safe so both the server route (`/api/map/stations`) and the
 * browser map component can use the same operator/status colour logic.
 */

export type StationStatus = 'available' | 'occupied' | 'offline' | 'maintenance' | 'unknown';

export type MapStation = {
	id: string;
	name: string;
	operator_name: string;
	operator_color: string;
	operator_id: string;
	operator_logo: string;
	cep: string;
	description: string;
	phone: string;
	address: string;
	city: string;
	state: string;
	country: string;
	latitude: number;
	longitude: number;
	power_kw: number | null;
	individual_power: number | null;
	charger_powers?: number[];
	connector: string;
	technology: string;
	num_chargers: number | null;
	num_connectors: number | null;
	available: number | null;
	occupied: number | null;
	unavailable_connectors: number | null;
	available_connectors: number | null;
	occupied_connectors: number | null;
	price_per_kwh: number | null;
	parking_fee: string;
	activation_fee: string;
	other_fees: string;
	currency: string;
	is_free: boolean;
	price_source: string;
	price_updated: string | null;
	price_notes: string;
	status: StationStatus;
	hours: string;
	source: string;
	source_id: string;
	origin: 'manual' | 'integrated' | 'manual_integrated';
	deleted: boolean;
	ocpi_operator_id: string;
	ocpi_location_id: string;
	ocpi_evse_uid: string;
	ocpi_last_sync: string | null;
	ocpi_sync_error: string;
	manual_overrides: string[];
	reliability: 'confirmed' | 'pending';
	sponsored: boolean;
	featured: boolean;
	published: boolean;
	last_updated: string | null;
	website: string;
	navigation_url: string;
	observations: string;
	photos: string[];
};

export type GeoJSONFeature = {
	type: 'Feature';
	geometry: { type: 'Point'; coordinates: [number, number] };
	properties: MapStation;
};

export type StationCollection = {
	type: 'FeatureCollection';
	features: GeoJSONFeature[];
	zoomRequired?: boolean;
	limited?: boolean;
	externalUnavailable?: boolean;
};

/** Status → ring colour (availability, independent of operator). */
export const STATUS_COLORS: Record<StationStatus, string> = {
	available: '#47e6af',
	occupied: '#ffd167',
	offline: '#ff637d',
	maintenance: '#88aeff',
	unknown: '#b9b6ce',
};

export const STATUS_LABEL: Record<StationStatus, string> = {
	available: 'Disponível',
	occupied: 'Ocupado',
	offline: 'Fora de operação',
	maintenance: 'Em manutenção',
	unknown: 'Status desconhecido',
};

const OPERATOR_PALETTE: { match: RegExp; color: string }[] = [
	{ match: /tupi/i, color: '#e11d2a' },
	{ match: /turbo\s*station/i, color: '#16a34a' },
	{ match: /yellot/i, color: '#06b6d4' },
	{ match: /isofen/i, color: '#7c3aed' },
	{ match: /shell/i, color: '#facc15' },
	{ match: /ion/i, color: '#1d4ed8' },
	{ match: /engie/i, color: '#0ea5e9' },
	{ match: /tesla/i, color: '#e11d48' },
	{ match: /eletropostos|eletroposto/i, color: '#0d9488' },
	{ match: /waze|movida/i, color: '#f97316' },
	{ match: / Porsche/i, color: '#111827' },
];

const DEFAULT_OPERATOR_COLOR = '#8caa28';

/** Resolve a brand colour for an operator name. */
export function operatorColor(name: string | undefined | null): string {
	if (!name) return DEFAULT_OPERATOR_COLOR;
	const found = OPERATOR_PALETTE.find((o) => o.match.test(name));
	return found ? found.color : DEFAULT_OPERATOR_COLOR;
}

/** Derive a status from raw availability counts. */
export function deriveStatus(available: number | null, occupied: number | null, total: number | null): StationStatus {
	if (available === null && occupied === null) return 'unknown';
	const avail = available ?? 0;
	if (total && avail === 0 && (occupied ?? 0) >= total) return 'occupied';
	if (avail > 0) return 'available';
	if ((occupied ?? 0) > 0) return 'occupied';
	return 'offline';
}

/** Parse OSM tags into a normalized station. */
export function fromOsm(tags: Record<string, string>, id: string, lat: number, lon: number): MapStation | null {
	if (!validLocation(lat, lon)) return null;
	const operatorName = tags.operator || tags['operator:wikidata'] || 'Operadora não informada';

	const readKw = (value: string) => {
		const match = /^(\d+(?:[.,]\d+)?)\s*(kW|W)$/i.exec(value.trim());
		return match ? Number(match[1].replace(',', '.')) / (match[2].length === 1 ? 1000 : 1) : 0;
	};
	const powers = Object.entries(tags).filter(([key]) => /^socket:.*:output$/.test(key)).map(([,value]) => readKw(value)).filter(value => value > 0);
	const socketKw = Math.max(0,...powers);
	const powerKw = socketKw || readKw(tags['charging_station:output'] || '') || null;
	const connectors: string[] = [];
	if (tags['socket:type2']) connectors.push(`Type 2 ×${tags['socket:type2']}`);
	if (tags['socket:type2_combo'] || tags['socket:type2_combo:output']) connectors.push('CCS2');
	if (tags['socket:chademo']) connectors.push(`CHAdeMO ×${tags['socket:chademo']}`);
	if (tags['socket:schuko']) connectors.push('Schuko');
	const technology = [/type 2|schuko/i.test(connectors.join(',')) && 'AC', /ccs|chademo/i.test(connectors.join(',')) && 'DC'].filter(Boolean).join('/');
	const capacity = parseInt(tags.capacity || '1', 10) || 1;
	const status = deriveStatus(null, null, capacity);
	return {
		id: `osm_${id}`,
		name: tags.name || tags['name:pt'] || `${operatorName} · Eletroposto`,
		operator_name: operatorName,
		operator_color: operatorColor(operatorName),
		operator_id: '',
		operator_logo: '',
		cep: '',
		description: '',
		phone: tags.phone || tags['contact:phone'] || '',
		address: tags['addr:street'] ? `${tags['addr:street']} ${tags['addr:housenumber'] || ''}`.trim() : '',
		city: tags['addr:city'] || tags['addr:town'] || tags['addr:village'] || '',
		state: tags['addr:state'] || '',
		country: 'Brasil',
		latitude: lat,
		longitude: lon,
		power_kw: Number.isFinite(powerKw as number) ? powerKw : null,
		individual_power: socketKw || null,
		charger_powers: powers,
		connector: connectors.join(', ') || 'Não informado',
		technology,
		num_chargers: capacity,
		num_connectors: null,
		available: null,
		occupied: null,
		available_connectors: null,
		occupied_connectors: null,
		unavailable_connectors: null,
		price_per_kwh: null,
		parking_fee: '',
		activation_fee: '',
		other_fees: tags.fee === 'yes' ? 'Tarifa aplicável' : '',
		currency: 'BRL',
		is_free: (tags['charging_station:fee'] ?? tags.fee) === 'no',
		price_source: 'manual',
		price_updated: null,
		price_notes: '',
		status,
		hours: tags.opening_hours || 'Não informado',
		source: 'openstreetmap',
		source_id: `osm_${id}`,
		origin: 'manual',
		deleted: false,
		ocpi_operator_id: '',
		ocpi_location_id: '',
		ocpi_evse_uid: '',
		ocpi_last_sync: null,
		ocpi_sync_error: '',
		manual_overrides: [],
		reliability: 'confirmed',
		sponsored: false,
		featured: false,
		published: true,
		last_updated: null,
		website: tags.website || tags['contact:website'] || '',
		navigation_url: '',
		observations: '',
		photos: [],
	};
}

export function fromPocketbase(rec: Record<string, unknown>): MapStation | null {
	const lat = Number(rec.latitude);
	const lon = Number(rec.longitude);
	if (!validLocation(lat, lon)) return null;
	const expand = (rec.expand as Record<string, Record<string, unknown>> | undefined) || undefined;
	const op = expand?.station_operator;
	const opName = op?.name ? String(op.name) : String(rec.operator_name || 'Operadora não informada');
	const opColor = op?.color ? String(op.color) : String(rec.operator_color || operatorColor(opName));
	const opLogo = op?.logo ? String(op.logo) : '';
	const opId = op?.id ? String(op.id) : String(rec.station_operator || '');
	const status = (rec.status as StationStatus) || deriveStatus(rec.available as number, rec.occupied as number, rec.num_chargers as number);
	const photosRaw = rec.photos as string[] | string | undefined;
	const photos = Array.isArray(photosRaw) ? photosRaw : photosRaw ? String(photosRaw).split(',') : [];
	return {
		id: rec.id as string,
		name: String(rec.name || 'Eletroposto'),
		operator_name: opName,
		operator_color: opColor,
		operator_id: opId,
		operator_logo: opLogo,
		cep: String(rec.cep || ''),
		description: String(rec.description || ''),
		phone: String(rec.phone || ''),
		address: String(rec.address || ''),
		city: String(rec.city || ''),
		state: String(rec.state || ''),
		country: String(rec.country || 'Brasil'),
		latitude: lat,
		longitude: lon,
		power_kw: rec.power_kw != null ? Number(rec.power_kw) : null,
		charger_powers: Array.isArray(rec.charger_powers) ? rec.charger_powers.map(Number).filter(value => Number.isFinite(value) && value > 0) : [],
		individual_power: rec.individual_power != null ? Number(rec.individual_power) : null,
		connector: String(rec.connector || ''),
		technology: String(rec.technology || ''),
		num_chargers: rec.num_chargers != null ? Number(rec.num_chargers) : null,
		num_connectors: rec.num_connectors != null ? Number(rec.num_connectors) : null,
		available: rec.available != null ? Number(rec.available) : null,
		occupied: rec.occupied != null ? Number(rec.occupied) : null,
		available_connectors: rec.available_connectors != null ? Number(rec.available_connectors) : null,
		occupied_connectors: rec.occupied_connectors != null ? Number(rec.occupied_connectors) : null,
		unavailable_connectors: rec.unavailable_connectors != null ? Number(rec.unavailable_connectors) : null,
		price_per_kwh: rec.price_per_kwh != null ? Number(rec.price_per_kwh) : null,
		parking_fee: String(rec.parking_fee || ''),
		activation_fee: String(rec.activation_fee || ''),
		other_fees: String(rec.other_fees || ''),
		currency: String(rec.currency || 'BRL'),
		is_free: rec.is_free === true || rec.is_free === 'true' || rec.is_free === 1,
		price_source: String(rec.price_source || 'manual'),
		price_updated: (rec.price_updated as string) || null,
		price_notes: String(rec.price_notes || ''),
		status,
		hours: String(rec.hours || ''),
		source: String(rec.source || 'manual'),
		source_id: String(rec.source_id || rec.id),
		origin: (rec.origin as 'manual' | 'integrated' | 'manual_integrated') || 'manual',
		deleted: Boolean(rec.deleted),
		ocpi_operator_id: String(rec.ocpi_operator_id || ''),
		ocpi_location_id: String(rec.ocpi_location_id || ''),
		ocpi_evse_uid: String(rec.ocpi_evse_uid || ''),
		ocpi_last_sync: (rec.ocpi_last_sync as string) || null,
		ocpi_sync_error: String(rec.ocpi_sync_error || ''),
		manual_overrides: Array.isArray(rec.manual_overrides) ? (rec.manual_overrides as string[]) : [],
		reliability: (rec.reliability as 'confirmed' | 'pending') || 'confirmed',
		sponsored: Boolean(rec.sponsored),
		featured: Boolean(rec.featured),
		published: rec.published != null ? Boolean(rec.published) : true,
		last_updated: (rec.last_updated as string) || (rec.updated as string) || null,
		website: String(rec.website || ''),
		navigation_url: String(rec.navigation_url || ''),
		observations: String(rec.observations || ''),
		photos,
	};
}

export function toFeature(s: MapStation): GeoJSONFeature {
	return {
		type: 'Feature',
		geometry: { type: 'Point', coordinates: [s.longitude, s.latitude] },
		properties: s,
	};
}

/** Haversine distance in km between two lat/lng points. */
export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const R = 6371;
	const toRad = (d: number) => (d * Math.PI) / 180;
	const dLat = toRad(lat2 - lat1);
	const dLon = toRad(lon2 - lon1);
	const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
	return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Human-readable distance label in pt-BR. */
export function distanceLabel(km: number | null): string {
	if (km == null || !Number.isFinite(km)) return '—';
	if (km < 1) return `${Math.round(km * 1000)} m`;
	if (km < 10) return `${km.toFixed(1)} km`;
	return `${Math.round(km)} km`;
}

export function validLocation(lat: number, lon: number) {
	return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat !== 0 || lon !== 0);
}

export function hasTechnology(station: MapStation, technology: string) {
	return station.technology.toUpperCase().split(/[^A-Z]+/).includes(technology);
}

export function individualPowers(station: MapStation) {
	const values = [...(station.charger_powers ?? []), station.individual_power ?? 0];
	return [...new Set(values.filter(value => Number.isFinite(value) && value > 0))].sort((a,b) => b - a);
}

export function chargerPower(station: MapStation) {
	return individualPowers(station)[0] ?? null;
}

// Match the value shown in the station sheet, including records with only a site total.
export function mapPower(station: MapStation) {
	const total = station.power_kw;
	return chargerPower(station) ?? (total && Number.isFinite(total) && total > 0 ? total : null);
}

export const FAST_KW = 60;
export const SUPER_FAST_KW = 120;

export function isOpenAllDay(hours?: string) {
	const value = hours?.trim().toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ') ?? '';
	return /^(?:(?:todos os dias|mo-su|seg(?:unda)? a dom(?:ingo)?)[, ]+)?(?:24\s*(?:h|hs|horas)(?:\s*[,·-]?\s*todos os dias)?|24\s*\/\s*7|00:00\s*-\s*(?:24:00|23:59)|0{1,2}h\s*-\s*24h)$/.test(value);
}

export function freeCharging(station: { is_free?: boolean; price_per_kwh?: number | null; other_fees?: string }) {
	return !(Number(station.price_per_kwh) > 0) && (station.is_free === true || /^(gr[aá]tis|gratuit[oa])$/i.test(station.other_fees?.trim() ?? ''));
}

export function chargingSpeed(station: MapStation) {
	const kw = mapPower(station);
	if (kw && kw >= SUPER_FAST_KW) return 'Super-rápida';
	if (kw) return kw >= FAST_KW ? 'Rápida' : 'Lenta';
	return 'Não informada';
}

export function powerLabel(s: MapStation) {
	const value = mapPower(s);
	if (!value) return 'Sem kW';
	return value.toLocaleString('pt-BR') + ' kW' + (!chargerPower(s) ? ' total' : '');
}
