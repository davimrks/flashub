import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowRight, ArrowUpRight, CarFront, ChartNoAxesColumnIncreasing, Gift, MapPin, Trophy, Wallet } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { PublicHeader } from './public-header';
import { LandingFooter } from './landing-footer';
import { Discover, seekChapter } from './discover';
import './flashub-showcase.css';

const journey = [
	{ id: 'mapa', label: 'Encontre um ponto', detail: 'Mapa de eletropostos', icon: MapPin },
	{ id: 'programas', label: 'Acumule pontos', detail: 'Programas das redes', icon: Wallet },
	{ id: 'beneficios', label: 'Escolha um benefício', detail: 'Vantagens e parceiros', icon: Gift },
] as const;

export function FlashubShowcase() {
	const { user } = useAuth();
	const [stage, setStage] = useState('mapa');
	function driverLink(tab: string) {
		const path = '/motorista?aba=' + tab;
		return user ? path : '/login?next=' + encodeURIComponent(path);
	}

	return (
		<div className="flashub-showcase">
			<PublicHeader />
			<main id="conteudo">
				<section className="charge-film" aria-labelledby="flashub-title">
					<picture className="charge-film-photo">
						<source media="(max-width: 640px)" srcSet="/flashub-pavilhao-mobile.webp" />
						<img src="/flashub-pavilhao.webp" alt="" width={1920} height={800} fetchPriority="high" />
					</picture>
					<div className="charge-film-copy">
						<h1 id="flashub-title">Sua recarga<br /><em>vale mais.</em></h1>
						<p>Encontre eletropostos, acumule pontos nas redes participantes e troque por benefícios.</p>
						<div className="flashub-hero-actions">
							<Link className="flashub-primary" to={driverLink('mapa')}>Explorar mapa <ArrowUpRight size={18} /></Link>
							<a className="flashub-secondary" href="#motoristas">Como funciona <ArrowDown size={16} /></a>
						</div>
					</div>
				</section>
				<nav className="charge-journey" aria-label="Explore a jornada de recarga">
					{journey.map(({ id, label, detail, icon: Icon }) => (
						<a key={id} href="#motoristas" onClick={event => {
							event.preventDefault();
							setStage(id);
							seekChapter(id);
						}}>
							<Icon size={23} strokeWidth={1.55} aria-hidden="true" />
							<span><small>{detail}</small><strong>{label}</strong></span>
							<ArrowDown size={16} aria-hidden="true" />
						</a>
					))}
				</nav>
				<Discover signedIn={!!user} stage={stage} onStage={setStage} />
				<section className="flashub-section flashub-activity" aria-labelledby="activity-title">
					<h2 id="activity-title">Depois de tirar o carro da tomada.</h2>
					<div>
						{[
							{ icon: ChartNoAxesColumnIncreasing, title: 'Histórico de recargas', copy: 'Confira energia, gastos e média por sessão.', tab: 'inicio' },
							{ icon: Trophy, title: 'Rankings e conquistas', copy: 'Acompanhe sua posição e a evolução do seu nível.', tab: 'rankings' },
							{ icon: CarFront, title: 'Sua garagem', copy: 'Cadastre o carro e personalize seu perfil com itens resgatados.', tab: 'perfil' },
						].map(({ icon: Icon, title, copy, tab }) => (
							<Link className="journey-link" to={driverLink(tab)} key={tab}>
								<Icon size={21} aria-hidden="true" /><span><b>{title}</b><small>{copy}</small></span><ArrowUpRight size={16} />
							</Link>
						))}
					</div>
				</section>
				<section className="network-spread" id="operadoras" aria-labelledby="operator-title">
					<div className="flashub-section network-inner">
						<div><h2 id="operator-title">Sua rede de recarga<br /><em>no Flashub.</em></h2>
							<Link className="flashub-primary" to="/cadastro-empresa">Cadastrar minha empresa <ArrowRight size={17} /></Link>
						</div>
						<dl>
							<dt>Operação</dt><dd>Organize os eletropostos e importe as sessões da rede.</dd>
							<dt>Relacionamento</dt><dd>Acompanhe o histórico dos motoristas e a participação em campanhas.</dd>
							<dt>Fidelidade</dt><dd>Configure os pontos do seu programa e os benefícios disponíveis para resgate.</dd>
						</dl>
					</div>
				</section>
				<section className="flashub-section flashub-start">
					<h2>Pronto para a próxima recarga?</h2>
					<Link className="flashub-primary" to={user ? '/motorista' : '/login?modo=cadastro'}>
						{user ? 'Abrir área do motorista' : 'Criar conta de motorista'} <ArrowRight size={17} />
					</Link>
				</section>
			</main>
			<LandingFooter />
		</div>
	);
}
