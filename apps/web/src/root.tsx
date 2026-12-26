import {
	data,
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
	useLocation,
	useRouteLoaderData,
} from 'react-router';
import type { Route } from './+types/root';
import night from '@/night.css?url';
import stylesheet from '@/index.css?url';
import theme from '@/theme.css?url';
import { publicConfig } from '@/lib/public-config';
import { siteOrigin } from '@/lib/site-origin.server';
import { HorizonsPreviewScripts } from './horizons-preview-scripts';
import { CookieBanner } from '@/components/cookie-banner';

export const links: Route.LinksFunction = () => [
	{ rel: 'stylesheet', href: stylesheet, precedence: 'default' },
	{ rel: 'stylesheet', href: night, precedence: 'default' },
	{ rel: 'stylesheet', href: theme, precedence: 'default' },
	{ rel: 'icon', href: '/flashub-192.png', type: 'image/png' },
	{ rel: 'manifest', href: '/manifest.webmanifest' },
	{ rel: 'apple-touch-icon', href: '/flashub-192.png' },
	// Google Fonts is loaded on demand by <ConsentFonts /> inside <CookieBanner />
	// only after the visitor grants analytics consent, so no third-party cookies
	// are set before the visitor decides.
];

/**
 * Publishes the site's public origin, which `seo()` reads to build canonical and
 * `og:url` tags, and advertises the sitemap to crawlers that read response
 * headers rather than HTML.
 *
 * A `meta` export can only reach server data through `matches`, and the `headers`
 * export cannot see loader data at all, so both have to travel this way.
 */
export function loader({ request }: Route.LoaderArgs) {
	const origin = siteOrigin(request);

	return data(
		{ origin, supabase: publicConfig() },
		{ headers: { Link: `<${origin}/sitemap.xml>; rel="sitemap"; type="application/xml"` } },
	);
}

/**
 * A page route that exports `headers` replaces this one, so merge `parentHeaders`
 * there rather than returning only that route's own headers.
 */
export function headers({ loaderHeaders }: Route.HeadersArgs) {
	return loaderHeaders;
}

/** Questions, privacy and terms are light green, in help.css. */
const helpPage = /^\/(duvidas|privacidade|termos)\/?$/;
/** What opens after sign-in is cream. The public page, sign-in and sign-up stay dark green. */
const signedIn = /^\/(app|motorista|comercio|admin)(\/|$)/;

export function Layout({ children }: { children: React.ReactNode }) {
	const { pathname } = useLocation();
	const supabase = useRouteLoaderData<typeof loader>('root')?.supabase;
	const cream = signedIn.test(pathname);
	const help = helpPage.test(pathname);
	const ground = cream ? '#f6f1e3' : help ? '#e8edda' : '#0c1815';
	return (
		// suppressHydrationWarning absorbs attributes injected by browser extensions
		// and theme scripts before hydration; attribute-only, one element deep. Keep both.
		<html className="dark" data-theme={cream ? 'cream' : undefined} style={{ background: ground }} lang="pt-BR" suppressHydrationWarning>
			<head>
				<meta charSet="utf-8" />
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta name="color-scheme" content={cream || help ? 'light' : 'dark'} />
				<meta name="theme-color" content={ground} />
				<Meta />
				<Links />
				{/* Public by design: the browser needs both to talk to Supabase, and each person only reads what is theirs. */}
				{supabase && <script dangerouslySetInnerHTML={{ __html: 'window.__FLASHUB__=' + JSON.stringify(supabase).replaceAll('<', '\\u003c') }} />}
				<HorizonsPreviewScripts />
			</head>
			<body suppressHydrationWarning>
				<div id="root">{children}</div>
				<CookieBanner />
				<ScrollRestoration />
				<Scripts />
			</body>
		</html>
	);
}

export default function App() {
	return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	let message: React.ReactNode = 'Não foi possível abrir esta tela';
	let details = 'Tente recarregar a página ou volte ao início.';

	if (isRouteErrorResponse(error)) {
		message = error.status === 404 ? <>Não achamos <em>esta página.</em></> : 'Falha ao abrir a página';
		details = error.status === 404 ? 'Confira o endereço ou escolha outro caminho.' : error.statusText || details;
	}

	return (
		<main className="night-error">
			<h1 className={typeof message === 'string' ? undefined : 'duo'}>{message}</h1>
			<p>{details}</p><a className="btn btn-primary" href="/">Voltar ao início</a>
		</main>
	);
}
