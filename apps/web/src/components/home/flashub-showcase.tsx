import { Link } from 'react-router';
import {
	ArrowDown,
	ArrowRight,
	ChartNoAxesColumnIncreasing,
	ChevronRight,
	Gift,
	MapPin,
	Trophy,
	CarFront,
	Wallet,
} from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { PublicHeader } from './public-header';
import { LandingFooter } from './landing-footer';
import { Discover } from './discover';
import './flashub-showcase.css';

export function FlashubShowcase() {
	const { user } = useAuth();
	const map = user ? '/motorista?aba=mapa' : '/login?next=%2Fmotorista%3Faba%3Dmapa';
	return (
		<div className="flashub-showcase">
			<PublicHeader />
			<main id="conteudo">
				<section className="flashub-hero" aria-labelledby="flashub-title">
					<div className="flashub-hero-copy">
						<h1 id="flashub-title">
							Encontre onde recarregar. <span>Ganhe pontos.</span>
						</h1>
						<p>
							Localize eletropostos, acompanhe suas recargas e use os pontos das redes participantes em
							benefícios.
						</p>
						<div className="flashub-hero-actions">
							<Link to={map} className="flashub-primary">
								<MapPin size={19} aria-hidden="true" /> Explorar mapa{' '}
								<ArrowRight size={18} aria-hidden="true" />
							</Link>
							<a href="#motoristas" className="flashub-secondary">
								Como funciona <ArrowDown size={16} aria-hidden="true" />
							</a>
						</div>
					</div>
					<div className="flashub-hero-frame" aria-hidden="true">
						<img
							className="flashub-hero-photo"
							alt=""
							src="/flashub-recarga-noturna.webp"
							width={1440}
							height={960}
							fetchPriority="high"
						/>
					</div>
				</section>

				<Discover signedIn={!!user} />

				<section className="flashub-section flashub-activity" aria-labelledby="activity-title">
					<h2 id="activity-title">Sua evolução, recarga por recarga.</h2>
					<div>
						<article>
							<ChartNoAxesColumnIncreasing size={24} aria-hidden="true" />
							<h3>Histórico de recargas</h3>
							<p>Veja quanto recarregou, quanto gastou e a média por sessão.</p>
						</article>
						<article>
							<Trophy size={24} aria-hidden="true" />
							<h3>Rankings e conquistas</h3>
							<p>Compare sua posição e ganhe XP com recargas e conquistas.</p>
						</article>
						<article>
							<CarFront size={24} aria-hidden="true" />
							<h3>Garagem 3D</h3>
							<p>Cadastre seu carro e personalize o perfil com os itens que resgatar.</p>
						</article>
					</div>
				</section>

				<section className="flashub-section" id="operadoras" aria-labelledby="operator-title">
					<div className="flashub-operator">
						<div>
							<h2 id="operator-title">Fidelize quem recarrega na sua rede.</h2>
							<p>Gerencie unidades, recargas e incentivos no painel da operadora.</p>
							<Link className="flashub-primary" to="/cadastro-empresa">
								Cadastrar minha empresa <ArrowRight size={18} aria-hidden="true" />
							</Link>
						</div>
						<ul>
							<li>
								<MapPin size={20} aria-hidden="true" />
								<span>
									<b>Unidades e sessões</b>
									<small>Organize seus pontos e importe recargas.</small>
								</span>
							</li>
							<li>
								<Gift size={20} aria-hidden="true" />
								<span>
									<b>Campanhas e cupons</b>
									<small>Defina condições e acompanhe a participação.</small>
								</span>
							</li>
							<li>
								<Wallet size={20} aria-hidden="true" />
								<span>
									<b>Programas de fidelidade</b>
									<small>Configure pontos e recompensas para sua rede.</small>
								</span>
							</li>
						</ul>
					</div>
				</section>

				<section className="flashub-section flashub-start">
					<div>
						<h2>Sua próxima recarga começa aqui.</h2>
						<p>Crie sua conta para acompanhar recargas e acessar os programas disponíveis.</p>
					</div>
					<Link className="flashub-text-link" to={user ? '/motorista' : '/login?modo=cadastro'}>
						{user ? 'Abrir área do motorista' : 'Criar conta de motorista'}{' '}
						<ChevronRight size={18} aria-hidden="true" />
					</Link>
				</section>
			</main>
			<LandingFooter />
		</div>
	);
}
