import type { StyleSpecification, LayerSpecification, ExpressionSpecification } from 'maplibre-gl';

// The city drawn in the brand greens, seen straight from above, over the open data of OpenFreeMap.
const c = {
	land: '#0f1d19',
	block: '#13241e',
	park: '#173322',
	water: '#0b2a2f',
	road: '#20382f',
	mid: '#294a3e',
	main: '#3a6654',
	rail: '#24403a',
	building: '#1b322a',
	edge: '#274539',
	text: '#a3b9ac',
	strong: '#e3edd9',
	halo: '#0c1815',
	place: '#bdd3ae',
};

export function mapStyle(): StyleSpecification {
	const source = 'openmaptiles';
	const regular = ['Noto Sans Regular'];
	const name: ExpressionSpecification = ['coalesce', ['get', 'name:pt'], ['get', 'name']];
	const only = (...classes: string[]): ExpressionSpecification => ['match', ['get', 'class'], classes, true, false];
	const road = (id: string, classes: string[], color: string, width: number[], minzoom = 0): LayerSpecification => ({
		id,
		type: 'line',
		source,
		'source-layer': 'transportation',
		minzoom,
		filter: only(...classes),
		layout: { 'line-cap': 'round', 'line-join': 'round' },
		paint: {
			'line-color': color,
			'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], ...width] as unknown as ExpressionSpecification,
		},
	});
	return {
		version: 8,
		name: 'Flashub',
		glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
		sources: { openmaptiles: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
		layers: [
			{ id: 'land', type: 'background', paint: { 'background-color': c.land } },
			{
				id: 'block',
				type: 'fill',
				source,
				'source-layer': 'landuse',
				filter: only('residential', 'commercial', 'retail', 'industrial', 'school', 'hospital', 'university'),
				paint: { 'fill-color': c.block },
			},
			{
				id: 'woods',
				type: 'fill',
				source,
				'source-layer': 'landcover',
				filter: only('wood', 'grass', 'wetland'),
				paint: { 'fill-color': c.park, 'fill-opacity': 0.8 },
			},
			{ id: 'park', type: 'fill', source, 'source-layer': 'park', paint: { 'fill-color': c.park, 'fill-opacity': 0.7 } },
			{ id: 'water', type: 'fill', source, 'source-layer': 'water', paint: { 'fill-color': c.water } },
			{ id: 'river', type: 'line', source, 'source-layer': 'waterway', paint: { 'line-color': c.water, 'line-width': 1.4 } },
			{
				id: 'runway',
				type: 'line',
				source,
				'source-layer': 'aeroway',
				filter: ['==', ['geometry-type'], 'LineString'],
				paint: { 'line-color': c.mid, 'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 11, 1, 16, 26] },
			},
			road('road-service', ['service', 'track', 'path'], c.road, [13, 0.3, 18, 7], 13.5),
			road('road-minor', ['minor'], c.road, [11, 0.3, 18, 15], 11.5),
			road('road-mid', ['secondary', 'tertiary'], c.mid, [9, 0.5, 18, 22]),
			road('road-main', ['primary', 'trunk', 'motorway'], c.main, [6, 0.5, 18, 30]),
			road('rail', ['rail', 'transit'], c.rail, [10, 0.5, 18, 3], 11),
			{
				id: 'building',
				type: 'fill',
				source,
				'source-layer': 'building',
				minzoom: 13.5,
				paint: {
					'fill-color': c.building,
					'fill-outline-color': c.edge,
					'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13.5, 0, 14.5, 1],
				},
			},
			{
				id: 'road-name',
				type: 'symbol',
				source,
				'source-layer': 'transportation_name',
				minzoom: 13.5,
				layout: {
					'symbol-placement': 'line',
					'text-field': name,
					'text-font': regular,
					'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10.5, 17, 13],
				},
				paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.4 },
			},
			{
				id: 'flash-places',
				type: 'symbol',
				source,
				'source-layer': 'poi',
				minzoom: 14.5,
				filter: [
					'all',
					['has', 'name'],
					only(
						...['hospital', 'pharmacy', 'school', 'park', 'fuel', 'parking', 'cafe', 'restaurant', 'fast_food', 'bakery'],
						...['supermarket', 'grocery', 'mall', 'railway', 'bus', 'shop', 'college', 'university', 'stadium', 'museum', 'cinema'],
					),
				] as ExpressionSpecification,
				layout: {
					'text-field': ['get', 'name'],
					'text-font': regular,
					'text-size': 11.5,
					'text-padding': 12,
					'text-max-width': 9,
				},
				paint: { 'text-color': c.place, 'text-halo-color': c.halo, 'text-halo-width': 1.5 },
			},
			{
				id: 'district',
				type: 'symbol',
				source,
				'source-layer': 'place',
				minzoom: 11,
				maxzoom: 15.5,
				filter: only('suburb', 'neighbourhood', 'quarter'),
				layout: { 'text-field': name, 'text-font': regular, 'text-size': 12, 'text-padding': 18 },
				paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.3 },
			},
			{
				id: 'state',
				type: 'symbol',
				source,
				'source-layer': 'place',
				maxzoom: 6,
				filter: only('country', 'state'),
				layout: { 'text-field': name, 'text-font': regular, 'text-size': 12, 'text-padding': 12 },
				paint: { 'text-color': c.text, 'text-halo-color': c.halo, 'text-halo-width': 1.3 },
			},
			{
				id: 'city',
				type: 'symbol',
				source,
				'source-layer': 'place',
				maxzoom: 13,
				filter: only('city', 'town'),
				layout: {
					'text-field': name,
					'text-font': ['Noto Sans Bold'],
					'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 11, 17],
					'symbol-sort-key': ['get', 'rank'],
				},
				paint: { 'text-color': c.strong, 'text-halo-color': c.halo, 'text-halo-width': 1.6 },
			},
		],
	};
}
