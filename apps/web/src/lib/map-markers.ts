import { SUPER_FAST_KW, chargerPower, hasTechnology, STATUS_LABEL, type MapStation } from './map-stations';

export const legendItems = [
	['high', '120+', 'Super-rápida'],
	['dc', 'DC', 'Rápida (DC)'],
	['ac', 'AC', 'Recarga lenta (AC)'],
	['unknown', '?', 'Sem potência informada'],
] as const;

export function pinClass(kind: typeof legendItems[number][0] | 'neutral' | 'group' | 'group-plain') {
	return 'station-symbol symbol-' + kind;
}

export function buildMarkerContent(station: MapStation) {
	const power = chargerPower(station);
	const kind = !power ? 'unknown' : power >= SUPER_FAST_KW ? 'high'
		: hasTechnology(station, 'DC') ? 'dc' : hasTechnology(station, 'AC') ? 'ac' : 'neutral';
	const value = power?.toLocaleString('pt-BR') ?? '?';
	const label = power ? value + ' kW' : 'Sem potência informada';
	const button = document.createElement('button');
	button.type = 'button';
	button.className = 'station-pin';
	button.title = [station.name, label, station.technology, STATUS_LABEL[station.status], station.sponsored && 'Patrocinado'].filter(Boolean).join(' · ');
	button.setAttribute('aria-label', button.title);
	const symbol = document.createElement('span');
	symbol.className = pinClass(kind);
	symbol.textContent = value;
	button.append(symbol);
	return button;
}

/** Compact marker. Accuracy is reported separately in metres. */
export function buildUserMarker(): HTMLElement {
	const el = document.createElement('div');
	el.className = 'fm-current-location';
	el.setAttribute('role', 'img');
	el.setAttribute('aria-label', 'Sua localização');
	return el;
}

/** Builds the cluster bubble element (count of stations). */
export function buildClusterContent(count: number, dc: boolean): HTMLElement {
	const el = document.createElement('button');
	el.type = 'button';
	el.title = count + ' eletropostos nesta região' + (dc ? ' · Com recarga DC' : '');
	el.setAttribute('aria-label', el.title);
	el.className = pinClass(dc ? 'group' : 'group-plain');
	el.textContent = count.toLocaleString('pt-BR');
	return el;
}
