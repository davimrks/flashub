import type { Route } from './+types/terms';
import { LegalPage } from '@/components/help/legal-page';
import { terms } from '@/data/legal';
import { seo } from '@/lib/seo';

/** Out of the search engines while the company details are still blank. */
export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, { title: 'Termos de uso — Flashub', description: 'As regras para usar o Flashub: conta, pontos, benefícios, cartão fidelidade, rankings e convites.', noindex: terms.draft });
}

export default function TermsPage() {
	return <LegalPage key="terms" title="Termos |de uso." document={terms} />;
}
