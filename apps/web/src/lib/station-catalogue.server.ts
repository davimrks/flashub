import { pocketbasePublic } from '@/lib/pocketbase-public.server';
import { fromPocketbase, type MapStation } from '@/lib/map-stations';

export async function readPublishedStations(request: Request, minLat: number, minLon: number, maxLat: number, maxLon: number) {
	const pb = pocketbasePublic(request);
	const readPage = (page: number) => pb.listRecords<Record<string, unknown>>('map_stations', {
		page, sort: 'id',
		filter: pb.filter(
			'published = true && deleted != true && latitude >= {:minLat} && latitude <= {:maxLat} && longitude >= {:minLon} && longitude <= {:maxLon}',
			{ minLat, maxLat, minLon, maxLon },
		),
		expand: 'station_operator',
		perPage: 500,
	});
	const records = await readPage(1);
	for (let page = 2; page <= records.totalPages; page++) {
		records.items.push(...(await readPage(page)).items);
	}
	return {
		stations: records.items.map(fromPocketbase).filter((s): s is MapStation => s !== null),
		limited: records.totalItems > records.items.length,
	};
}

