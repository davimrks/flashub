/** The address of Supabase and the key that may be public. The secret one never comes here. */
export type PublicConfig = { url: string; key: string };

declare global {
	interface Window { __FLASHUB__?: PublicConfig }
}

export function publicConfig(): PublicConfig {
	const config = typeof window === 'undefined'
		? { url: process.env.SUPABASE_URL || '', key: process.env.SUPABASE_PUBLISHABLE_KEY || '' }
		: window.__FLASHUB__;
	if (!config?.url || !config.key) throw new Error('O endereço do Supabase não está configurado.');
	return config;
}

/** Address of a photo that anybody may see: people, networks and stations. */
export const photoUrl = (table: 'users' | 'station_operators' | 'map_stations', id: string, name: string) =>
	publicConfig().url + '/storage/v1/object/public/fotos/' + table + '/' + id + '/' + encodeURIComponent(name);
