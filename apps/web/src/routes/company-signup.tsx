import type { Route } from './+types/company-signup';
import { seo } from '@/lib/seo';
import { BRAND_IMAGE } from '@/constants/brand';
import { CompanySignupView } from '@/components/company-signup/company-signup-view';

export function meta({ matches, location }: Route.MetaArgs) {
	return seo({ matches, location }, {
		title: 'Cadastrar minha rede — FlashMob',
		description:
			'Solicite o cadastro da sua rede de eletropostos na FlashMob. Após aprovação da administração, você acessa o painel do operador com CRM, campanhas e fidelidade.',
		image: BRAND_IMAGE,
	});
}

export default function CompanySignupPage() {
	return <CompanySignupView />;
}
