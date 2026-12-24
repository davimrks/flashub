import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, Zap } from 'lucide-react';
import { PublicHeader, usePublicDestination } from './public-header';
import { LandingFooter } from './landing-footer';
import { Discover, sections, seekChapter } from './discover';
import './flashub-showcase.css';

import { ChargingCity } from './charging-city';
import { DriverFaq } from './driver-faq';
import './driver-guide.css';
import { DriverPreview } from './driver-preview';
import { NetworkStory } from './network-story';

function EnergySculpture({ energy, onEnergy }: { energy: number; onEnergy: (n: number) => void }) {
	return (
		<div className="energy-object">
			<svg viewBox="0 0 520 410" fill="none" aria-hidden="true">
				<defs>
					<linearGradient id="glass-edge" x2="1" y2="1">
						<stop stopColor="#132f25" />
						<stop offset=".34" stopColor="#5b8850" />
						<stop offset=".5" stopColor="#f8ffce" />
						<stop offset=".72" stopColor="#253f26" />
						<stop offset="1" stopColor="#8cb042" />
					</linearGradient>
					<linearGradient id="glass-face" x2=".8" y2="1">
						<stop stopColor="#193b29" />
						<stop offset=".48" stopColor="#0d211f" />
						<stop offset="1" stopColor="#4c7734" />
					</linearGradient>
					<path
						id="flash-edge"
						d="M258 20Q271 10 268 30L239 152L357 146Q385 146 365 169L163 371Q148 384 153 362L190 234L68 240Q44 240 58 220Z"
					/>
				</defs>
				<g className="glass-bolt">
					{Array.from({ length: 36 }, (_, i) => (
						<use
							href="#flash-edge"
							key={i}
							transform={`translate(${(35 - i) * (1.9 + energy * 0.017)} ${(35 - i) * 0.58})`}
							fill="#24422d"
							stroke="url(#glass-edge)"
							strokeWidth="1.7"
						/>
					))}
					<use href="#flash-edge" fill="url(#glass-face)" stroke="#e6ffab" strokeWidth="2" />
					<use href="#flash-edge" className="bolt-trace" stroke="#fff" strokeWidth="3" />
				</g>
			</svg>
			<label className="charge-dial">
				<span>Simule uma recarga</span>
				<strong>{energy} kWh</strong>
				<input
					type="range"
					min="1"
					max="100"
					value={energy}
					onChange={(e) => onEnergy(+e.target.value)}
					aria-label="Simular energia em kWh"
				/>
				<output>
					{energy} {energy === 1 ? 'ponto' : 'pontos'} ·{' '}
					{energy >= 20
						? 'Já dá para um café'
						: energy === 19
							? 'Falta 1 pt para um café'
							: 'Faltam ' + (20 - energy) + ' pts para um café'}
				</output>
				<small>Exemplo de 1 ponto por kWh. Cada rede define suas regras.</small>
			</label>
		</div>
	);
}

const activity = [
	[
		'inicio',
		'Minhas recargas',
		'Quanto você gastou neste mês? Veja o histórico, a energia e o custo médio por sessão.',
	],
	['programas', 'Programas', 'Acompanhe o saldo de cada rede e consulte quanto uma sessão acrescenta à carteira.'],
	[
		'rankings',
		'Ranking por veículo',
		'Compare sua posição com motoristas de elétricos ou híbridos. Confira as regras e premiações de cada disputa.',
	],
	['conquistas', 'Conquistas', 'Veja como uma medalha contribui para o próximo nível.'],
	['beneficios', 'Benefícios', 'Escolha a oferta e confira onde usar os pontos.'],
	[
		'perfil',
		'Minha garagem',
		'Cadastre o modelo e a cor do carro. Complete conquistas e use seus pontos para personalizar o perfil.',
	],
];

export function FlashubShowcase() {
	const { user, destination } = usePublicDestination();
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
				<section id="energia" className="charge-film" aria-labelledby="flashub-title">
					<div className="story-width hero-grid">
						<div className="charge-film-copy">
							<h1 id="flashub-title">
								Recarregue.
								<br />
								<em>Ganhe pontos.</em>
							</h1>
							<p>
								Encontre eletropostos compatíveis com o seu carro. Nas redes participantes, troque pontos das recargas
								por descontos, cafés e itens para sua garagem.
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
						<EnergySculpture energy={energy} onEnergy={setEnergy} />
					</div>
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
						<div className="driver-heading">
							<img loading="lazy" src="/flashub-recarga-noturna.webp" alt="Veículo em uma estação de recarga à noite" />
							<p className="story-kicker">Área do motorista</p>
							<h2>
								Cada recarga
								<br />
								<em>conta.</em>
							</h2>
						</div>
						<div>
							{activity.map(([tab, title, description]) => (
								<article className="driver-example" key={tab} id={tab === 'perfil' ? 'garagem' : undefined}>
									<Link className="journey-link" to={driverLink(tab === 'conquistas' ? 'perfil' : tab)}>
										<span>
											<b>{title}</b>
											<small>{description}</small>
										</span>
										<ArrowUpRight />
									</Link>
									<DriverPreview tab={tab} />
								</article>
							))}
						</div>
					</div>
				</section>
				<NetworkStory />
				<DriverFaq driverLink={driverLink} />
				<section id="rede" className="flashub-start">
					<ChargingCity />
					<span className="brand-mark">
						<Zap fill="currentColor" size={22} strokeWidth={1.6} />
					</span>
					<h2>
						Sua próxima recarga
						<br />
						<em>é só o começo.</em>
					</h2>
					<Link className="flashub-primary" to={user ? destination : '/cadastro-motorista'}>
						{user ? 'Meu ambiente' : 'Criar conta de motorista'} <ArrowUpRight size={20} />
					</Link>
				</section>
			</main>
			<LandingFooter />
		</div>
	);
}
