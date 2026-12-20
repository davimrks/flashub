import { SUPER_FAST_KW, mapPower, powerLabel, FAST_KW, STATUS_LABEL, type MapStation } from './map-stations';

export const legendItems = [
	['high', '120+', 'Super-rápida'],
	['dc', '60+', 'Rápida · 60 a <120 kW'],
	['ac', '<60', 'Lenta · abaixo de 60 kW'],
	['unknown', '?', 'Sem potência informada'],
] as const;

export function pinClass(kind: typeof legendItems[number][0] | 'neutral' | 'group' | 'group-plain') {
	return 'station-symbol symbol-' + kind;
}

export function buildMarkerContent(station: MapStation) {
	const power = mapPower(station);
	const kind = !power ? 'unknown' : power >= SUPER_FAST_KW ? 'high'
		: power >= FAST_KW ? 'dc' : 'ac';
	const value = power?.toLocaleString('pt-BR') ?? '?';
	const label = power ? powerLabel(station) : 'Sem potência informada';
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
