import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MAP_FILTERS, matchesMapFilters, type MapFilters } from '../src/lib/map-catalogue.ts';
import { mapPower, powerLabel, chargingSpeed, type MapStation } from '../src/lib/map-stations.ts';
import { acceptPosition } from '../src/lib/geolocate.ts';

const station = {
	power_kw: 120, individual_power: 0, connector: 'CCS2, Type 2',
	operator_name: 'Rede Á', hours: '24 horas', is_free: false, price_per_kwh: 0,
} as MapStation;
const matches = (filter: Partial<MapFilters>, data: Partial<MapStation> = {}) =>
	matchesMapFilters({ ...station, ...data }, { ...DEFAULT_MAP_FILTERS, ...filter });

test('total de 120 kW sem valor individual passa nos três limites inclusivos', () => {
	assert.equal(powerLabel(station), '120 kW total');
	assert.equal(chargingSpeed(station), 'Super-rápida');
	for (const power of [0, 60, 80, 120] as const) assert(matches({ power }));
	assert(!matches({ power: 'under60' }));
	assert.equal(mapPower({ ...station, charger_powers: [22, 60] }), 60);
	assert(!matches({ power: 80 }, { individual_power: 60 }));
});

test('todas as faixas usam o mesmo valor e ignoram potência ausente', () => {
	for (const kw of [0, 22, 59, 59.9, 60, 79.9, 80, 119.9, 120, 180]) {
		for (const power of [0, 'under60', 60, 80, 120] as const) {
			const wanted = power === 0 || (power === 'under60' ? kw > 0 && kw < 60 : kw >= power);
			assert.equal(matches({ power }, { power_kw: kw }), wanted);
			assert.equal(matches({ power }, { power_kw: null, individual_power: kw }), wanted);
		}
	}
});

test('conectores equivalentes, escolha múltipla e interseção com rede', () => {
	for (const connector of ['CCS 2', 'CCS Combo 2', 'Type 2 Combo', 'CCS2 ×2']) {
		assert(matches({ connectors: ['ccs2'] }, { connector }));
		assert(!matches({ connectors: ['tipo 2'] }, { connector }));
	}
	assert(matches({ connectors: ['ccs2', 'tipo 2'], operators: ['rede a'] }, { connector: '2x Type 2' }));
	assert(!matches({ connectors: ['tipo 2'], operators: ['rede b'] }));
	assert(!matches({ connectors: ['ccs2'] }, { connector: 'CCS1' }));
});

test('preço ausente não significa grátis e horário parcial não vale por 24h', () => {
	const all: Partial<MapFilters> = { power: 120, connectors: ['tipo 2'], free: true, fullDay: true };
	assert(!matches(all));
	assert(!matches(all, { is_free: true, price_per_kwh: 1.5 }));
	for (const hours of ['24h', '24 horas', '24/7', 'Mo-Su 00:00–24:00', '00:00 - 23:59']) {
		assert(matches(all, { is_free: true, hours }));
	}
	for (const hours of ['', '06h–24h', 'Seg a sex 24h']) assert(!matches(all, { is_free: true, hours }));
});

test('uma posição precisa substitui a estimativa, sem retroceder para leituras antigas', () => {
	const fix = { latitude: -15, longitude: -48, accuracy: 12 } as GeolocationCoordinates;
	const coarse = { ...fix, accuracy: 5000 } as GeolocationCoordinates;
	assert(acceptPosition(coarse, 100, fix, 101));
	assert(!acceptPosition(fix, 100, coarse, 101));
	assert(!acceptPosition(coarse, 100, fix, 99));
	assert(acceptPosition(fix, 100, coarse, 40000));
});
