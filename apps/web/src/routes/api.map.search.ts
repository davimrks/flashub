import { json, withApi, apiError } from '@/lib/api.server';
import { readPublishedStations } from '@/lib/station-catalogue.server';
import { normalizeMapText, rankStationSearch, stationSearchFields } from '@/lib/map-catalogue';

const searchHandler = withApi(async ({ request }) => {
 const q = normalizeMapText(new URL(request.url).searchParams.get('q') || '');
 if (!q || q.length > 120) return apiError(422, 'Informe entre 1 e 120 caracteres para pesquisar.');
 const { stations } = await readPublishedStations(request, -90, -180, 90, 180);
 const ranked = stations.map(station => ({ station, rank: rankStationSearch(stationSearchFields(station), q) }))
  .filter(({ rank }) => rank >= 0)
  .sort((a, b) => a.rank - b.rank || a.station.name.localeCompare(b.station.name, 'pt-BR'));
 return json({ stations: ranked.slice(0, 30).map(({ station }) => station), total: ranked.length });
});

export const loader = searchHandler;
export const action = searchHandler;
