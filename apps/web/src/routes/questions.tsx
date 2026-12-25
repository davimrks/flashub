import type { Route } from './+types/questions';
import { QuestionsPage } from '@/components/help/questions-page';
import { questions } from '@/data/faq';
import { seo } from '@/lib/seo';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo(
		{ matches, location },
		{
			title: 'Dúvidas — Flashub',
			description: 'Respostas sobre recargas, pontos, benefícios, cartão fidelidade, ranking e conta no Flashub, para motoristas, operadoras e lojas.',
			image: '/cidade/duvidas.webp',
			jsonLd: {
				'@context': 'https://schema.org',
				'@type': 'FAQPage',
				mainEntity: questions.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.flat().join(' ') } })),
			},
		},
	);
}

export default QuestionsPage;
