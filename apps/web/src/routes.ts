import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
	index('routes/home.tsx'),
	route('login', 'routes/login.tsx'),
	route('cadastro-empresa', 'routes/company-signup.tsx'),
	route('app/:module?', 'routes/workspace.tsx'),
	route('motorista', 'routes/driver.tsx'),
	route('comercio', 'routes/merchant.tsx'),
	route('admin', 'routes/admin.tsx'),
	route('api/integrated-ai/stream', 'routes/api.integrated-ai.stream.ts'),
	route('api/map/config', 'routes/api.map.config.ts'),
	route('api/map/stations', 'routes/api.map.stations.ts'),
	route('api/map/search', 'routes/api.map.search.ts'),
	route('api/map/geocode', 'routes/api.map.geocode.ts'),
	route('api/connections', 'routes/api.connections.ts'),
	route('convite/:code', 'routes/invite.tsx'),
	route('sitemap.xml', 'routes/sitemap.xml.ts'),
	route('robots.txt', 'routes/robots.txt.ts'),
	route('api/health', 'routes/api.health.ts'),
	route('api/*', 'routes/api.$.ts'),
] satisfies RouteConfig;
