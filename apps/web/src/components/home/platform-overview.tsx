import { UsersRound, Megaphone, Gift, MapPin, Sparkles, ShieldCheck } from 'lucide-react';

/**
 * Didactic overview of what FlashMob does, shown below the profile selector.
 * References real platform capabilities — no invented features.
 */
const PILLARS = [
	{
		icon: UsersRound,
		title: 'CRM de motoristas',
		description: 'Cadastre, segmente e entenda cada motorista da sua rede com dados reais de recarga.',
	},
	{
		icon: Megaphone,
		title: 'Campanhas e cupons',
		description: 'Crie campanhas, distribua cupons e QR Codes com regras claras de elegibilidade.',
	},
	{
		icon: Gift,
		title: 'Fidelidade e recompensas',
		description: 'Programa próprio por operador e carteira geral FlashMob Rewards compartilhada.',
	},
	{
		icon: MapPin,
		title: 'Mapa de eletropostos',
		description: 'Rede de estações com geolocalização, operadoras, conectores e preços atualizados.',
	},
	{
		icon: Sparkles,
		title: 'FlashMob Copilot',
		description: 'Assistente de IA que transforma seus dados em oportunidades de aquisição e fidelização.',
	},
	{
		icon: ShieldCheck,
		title: 'Acessos e auditoria',
		description: 'Permissões por perfil, dados isolados por empresa e trilha de auditoria das operações.',
	},
];

export function PlatformOverview() {
	return (
		<section className="platform-overview">
			<div className="platform-overview-head">
				<span className="landing-kicker"><span /> PARA OPERADORES</span>
				<h2>Sua rede, do primeiro contato à próxima recarga.</h2>
				<p>Conheça as ferramentas de gestão da FlashMob.</p>
			</div>
			<div className="platform-pillars">
				{PILLARS.map((p) => (
					<article key={p.title} className="platform-pillar">
						<span className="platform-pillar-icon"><p.icon size={20} strokeWidth={1.7} /></span>
						<h3>{p.title}</h3>
						<p>{p.description}</p>
					</article>
				))}
			</div>
		</section>
	);
}
