import type { Route } from './+types/home';
import { seo } from '@/lib/seo';
import { FlashubShowcase } from '@/components/home/flashub-showcase';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo(
		{ matches, location },
		{
			title: 'Flashub — Recargas, pontos e benefícios',
			description:
				'Encontre eletropostos, acompanhe suas recargas e troque pontos por benefícios. Conheça as ferramentas do Flashub para motoristas e operadoras.',
			image: '/flashub-recarga-noturna.webp',
			jsonLd: [
				{ '@type': 'WebSite', name: 'Flashub' },
				{
					'@type': 'Organization',
					name: 'Flashub',
					description: 'Plataforma de inteligência comercial para eletromobilidade',
				},
			],
		},
	);
}

export default function HomePage() {
	return <FlashubShowcase />;
}
