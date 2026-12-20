import { mapPower, FAST_KW, freeCharging, isOpenAllDay, type MapStation } from './map-stations.ts';

export type MapFilters = {
	power: 'under60' | 0 | 60 | 80 | 120;
	connectors: string[];
	operators: string[];
	fullDay: boolean;
	free: boolean;
};

export const DEFAULT_MAP_FILTERS: MapFilters = {
	power: 0, connectors: [], operators: [],
	fullDay: false, free: false,
};

export const normalizeMapText = (text: string) => text.normalize('NFD')
	.replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');

const CONNECTOR_NAMES: Record<string, string> = {
	type1: 'Tipo 1', tipo1: 'Tipo 1', j1772: 'Tipo 1',
	type2: 'Tipo 2', tipo2: 'Tipo 2', mennekes: 'Tipo 2', iec621962: 'Tipo 2',
	ccs: 'CCS', ccs1: 'CCS1', ccs2: 'CCS2', combo1: 'CCS1', ccscombo2: 'CCS2', ccs2combo: 'CCS2', ccs2dc: 'CCS2', type2ac: 'Tipo 2', tipo2ac: 'Tipo 2', combo2: 'CCS2',
	type2combo: 'CCS2', iec62196t2combo: 'CCS2', chademo: 'CHAdeMO',
	iec62196t2: 'Tipo 2', iec62196t1: 'Tipo 1', schuko: 'Schuko', nacs: 'Tesla/NACS', teslanacs: 'Tesla/NACS', tesla: 'Tesla', gbt: 'GB/T', iec62196t1combo: 'CCS1',
	gbtac: 'GB/T AC', gbtdc: 'GB/T DC',
};

export function stationConnectors(station: MapStation) {
	return station.connector.replace(/\bN\/A\b/gi, '').replace(/GB\s*\/\s*T/gi,'GBT').replace(/Tesla\s*\/\s*NACS/gi,'NACS').split(/[,;|+\n/]/)
		.map(value => value.replace(/^\s*\d+\s*[×x]\s*/i, '').replace(/\s*[×x]\s*\d+$/i, '').trim())
		.filter(value => value && !/^(?:nao informad[oa]|desconhecid[oa]|-|unknown|n\/a)$/.test(normalizeMapText(value)))
		.map(value => CONNECTOR_NAMES[normalizeMapText(value).replace(/[^a-z0-9]/g, '')] || value);
}

export function matchesMapFilters(station: MapStation, filters: MapFilters) {
	if (filters.power) {
		const power = mapPower(station);
		if (!power || (filters.power === 'under60' ? power >= FAST_KW : power < filters.power)) return false;
	}
	if (filters.connectors.length && !stationConnectors(station).some(name => filters.connectors.includes(normalizeMapText(name)))) return false;
	if (filters.operators.length && !filters.operators.includes(normalizeMapText(station.operator_name))) return false;
	if (filters.fullDay && !isOpenAllDay(station.hours)) return false;
	if (filters.free && !freeCharging(station)) return false;
	return true;
}

export function stationSearchFields(station: MapStation) {
	return [station.name, station.operator_name, station.city, station.address, station.state, station.cep].map(normalizeMapText);
}

export function rankStationSearch(fields: string[], term: string) {
	if (fields[0] === term) return 0;
	if (fields[0].startsWith(term)) return 1;
	if (fields.some(field => field.startsWith(term))) return 2;
	if (fields.some(field => field.includes(term))) return 3;
	return -1;
}
