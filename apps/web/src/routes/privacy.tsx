import type { Route } from './+types/privacy';
import { LegalPage } from '@/components/help/legal-page';
import { privacy } from '@/data/legal';
import { seo } from '@/lib/seo';

/** Out of the search engines while the company details are still blank. */
export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, { title: 'Política de privacidade — Flashub', description: 'Quais dados o Flashub usa, por que usa, com quem compartilha e o que você pode decidir sobre eles.', noindex: privacy.draft });
}

export default function PrivacyPage() {
	return <LegalPage key="privacy" title="Sua |privacidade." document={privacy} />;
}
