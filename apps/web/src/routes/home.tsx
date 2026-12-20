import type { Route } from './+types/home';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { PublicHeader } from '@/components/home/public-header';
import { ProfileSelector } from '@/components/home/profile-selector';
import { PlatformOverview } from '@/components/home/platform-overview';
import { LandingFooter } from '@/components/home/landing-footer';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'FlashMob — Inteligência comercial para eletropostos',
		description: 'A plataforma de eletromobilidade que conecta motoristas e operadores. Escolha seu perfil e transforme cada recarga em relacionamento.',
		image: BRAND_IMAGE,
		jsonLd: [
			{ '@type': 'WebSite', name: 'FlashMob' },
			{ '@type': 'Organization', name: 'FlashMob', description: 'Plataforma de inteligência comercial para eletromobilidade' },
		],
	});
}

export default function HomePage() {
	return (
		<div className="public-site">
			<div className="landing">
				<PublicHeader />
				<ProfileSelector />
				<PlatformOverview />
				<LandingFooter />
			</div>
		</div>
	);
}
