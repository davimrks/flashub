import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, Plus, Zap } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { PublicHeader } from './public-header';
import { LandingFooter } from './landing-footer';
import { Discover, sections, seekChapter } from './discover';
import './flashub-showcase.css';

const network = [
	[
		'Eletropostos e sessões',
		'Cadastre as unidades da rede, informe conectores, potência e preços. Importe as sessões de recarga para acompanhar a operação.',
	],
	[
		'Motoristas e campanhas',
		'Consulte a frequência de recarga dos motoristas e defina quem pode participar de cada campanha da rede.',
	],
	[
		'Fidelidade e resgates',
		'Escolha a pontuação por kWh, a validade do saldo e os benefícios que os motoristas podem resgatar na sua rede.',
	],
];

const activity = [
	[
		'inicio',
		'Minhas recargas',
		'Quanto você gastou neste mês? Veja o histórico, a energia e o custo médio por sessão.',
	],
	[
		'rankings',
		'Rankings e conquistas',
		'Compare sua posição com motoristas de elétricos ou híbridos. Confira as regras e premiações de cada disputa.',
	],
	[
		'perfil',
		'Minha garagem',
		'Cadastre o modelo e a cor do carro. Complete conquistas e use seus pontos para personalizar o perfil.',
	],
];

export function FlashubShowcase() {
	const { user } = useAuth();
	const [stage, setStage] = useState('mapa');
	const [energy, setEnergy] = useState(36);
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
						<h1 id="flashub-title">
							Sua recarga
							<br />
							<em>vale mais.</em>
						</h1>
						<p>
							Encontre uma estação para o seu carro e transforme recargas em benefícios nas redes
							participantes.
						</p>
						<div className="flashub-hero-actions">
							<Link className="flashub-primary" to={driverLink('mapa')}>
								Explorar mapa <ArrowUpRight size={20} />
							</Link>
							<a className="flashub-secondary" href="#motoristas">
								Como funciona <ArrowDown size={17} />
							</a>
						</div>
					</div>
					<label className="charge-dial">
						<span>Simule sua recarga</span>
						<strong>
							{energy} <small>kWh</small>
						</strong>
						<input
							type="range"
							min="1"
							max="100"
							value={energy}
							onChange={(e) => setEnergy(+e.target.value)}
							aria-label="Simular energia em kWh"
						/>
						<output>
							+{energy} {energy === 1 ? 'ponto' : 'pontos'} no exemplo
						</output>
					</label>
					<nav className="charge-journey" aria-label="Etapas da recarga">
						{sections.map(({ id, label }, i) => (
							<a
								key={id}
								href="#motoristas"
								onClick={(event) => {
									event.preventDefault();
									setStage(id);
									seekChapter(id);
								}}
							>
								<small>0{i + 1}</small>
								{label}
								<ArrowDown size={16} />
							</a>
						))}
					</nav>
				</section>

				<Discover signedIn={!!user} stage={stage} onStage={setStage} energy={energy} onEnergy={setEnergy} />

				<section className="flashub-activity">
					<div className="story-width">
						<div className="story-reveal">
							<p className="story-kicker">Área do motorista</p>
							<h2>
								Cada recarga
								<br />
								<em>conta.</em>
							</h2>
						</div>
						<div>
							{activity.map(([tab, title, description]) => (
								<Link className="journey-link story-reveal" to={driverLink(tab)} key={tab}>
									<span>
										<b>{title}</b>
										<small>{description}</small>
									</span>
									<ArrowUpRight />
								</Link>
							))}
						</div>
					</div>
				</section>
				<section className="network-spread" id="operadoras">
					<img src="/flashub-recarga-noturna.webp" loading="lazy" alt="" />
					<div className="story-width">
						<div className="story-reveal">
							<p className="story-kicker">Para operadoras</p>
							<h2>
								O que faz um motorista <em>voltar?</em>
							</h2>
							<p>
								Crie um programa de pontos com a identidade da sua rede. Acompanhe o caminho da primeira
								recarga ao próximo resgate.
							</p>
							{network.map(([title, detail], i) => (
								<details key={title} name="network" open={i === 0}>
									<summary>
										{title}
										<Plus size={21} />
									</summary>
									<p>{detail}</p>
								</details>
							))}
							<Link className="flashub-primary" to="/cadastro-empresa">
								Cadastrar minha empresa <ArrowUpRight size={18} />
							</Link>
						</div>
					</div>
				</section>
				<section className="flashub-start story-reveal">
					<Zap fill="currentColor" size={38} />
					<h2>
						Onde vai ser sua
						<br />
						<em>próxima recarga?</em>
					</h2>
					<Link className="flashub-primary" to={user ? '/motorista' : '/cadastro-motorista'}>
						{user ? 'Abrir área do motorista' : 'Criar conta de motorista'} <ArrowUpRight size={20} />
					</Link>
				</section>
			</main>
			<LandingFooter />
		</div>
	);
}
