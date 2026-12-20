import { json, withApi } from '@/lib/api.server';

/**
 * Map configuration for the browser map.
 *
 * The map base now runs on OpenFreeMap/OpenMapTiles/OpenStreetMap tiles, which
 * are keyless — no credential is required to render the map. The endpoint
 * remains available for backwards compatibility and always reports configured
 * so the map loads immediately.
 */
export const action = withApi(async () => json({ configured: true }));
export const loader = withApi(async () => json({ configured: true }));
