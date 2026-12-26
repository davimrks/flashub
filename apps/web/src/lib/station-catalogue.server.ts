import { rowsOf, tables } from '@/lib/supabase.server';
import { fromRecord, type MapStation } from '@/lib/map-stations';

const PAGE = 1000;

export async function readPublishedStations(minLat: number, minLon: number, maxLat: number, maxLon: number) {
	const read = tables();
	const page = (from: number) => rowsOf('map_stations', read('map_stations')
		.eq('published', true).not('deleted', 'is', true)
		.gte('latitude', minLat).lte('latitude', maxLat).gte('longitude', minLon).lte('longitude', maxLon)
		.order('id').range(from, from + PAGE - 1));
	const [first, operators] = await Promise.all([page(0), rowsOf('station_operators', read('station_operators'))]);
	const records = [...first];
	for (let last = first; last.length === PAGE;) {
		last = await page(records.length);
		records.push(...last);
	}
	const byId = new Map(operators.map((operator) => [operator.id, operator]));
	return records
		.map((record) => fromRecord({ ...record, operator: byId.get(record.station_operator) }))
		.filter((station): station is MapStation => station !== null);
}
