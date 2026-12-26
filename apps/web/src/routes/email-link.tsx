import type { Route } from './+types/email-link';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { EmailLink } from '@/components/auth/email-link';
export function meta({ matches, location }: Route.MetaArgs) {
	return [...seo({ matches, location }, { title: 'Confirme seu acesso — Flashub', description: 'Confirme seu e-mail ou escolha uma nova senha.', image: BRAND_IMAGE }), { name: 'robots', content: 'noindex' }, { name: 'referrer', content: 'no-referrer' }];
}
export default function EmailLinkPage() { return <EmailLink />; }
