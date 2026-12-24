import { useScrollDemo } from './use-scroll-demo';
import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, Zap } from 'lucide-react';
import { usePublicDestination } from './public-header';
import { PublicHeader } from './public-header';
import { LandingFooter } from './landing-footer';
import { Discover } from './discover';
import './flashub-showcase.css';
import './arrival.css';

import { ChargingCity } from './charging-city';
import { Showroom } from './showroom';
import { NetworkStory } from './network-story';

function Counter({ value }: { value: number }) {
	const [shown, set] = useState(value);
	const last = useRef(value);
	useEffect(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
			last.current = value;
			set(value);
			return;
		}
		const from = last.current,
			start = performance.now();
		let frame = 0;
		function step(now: number) {
			const t = Math.min(1, Math.max(0, (now - start) / 210));
			last.current = Math.round(from + (value - from) * t);
			set(last.current);
			if (t < 1) frame = requestAnimationFrame(step);
		}
		frame = requestAnimationFrame(step);
		return () => cancelAnimationFrame(frame);
	}, [value]);
	return <>{shown}</>;
}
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
				<small>Simulação · primeira recarga confirmada nesta estação, com adesão aos dois programas.</small>
			</label>
		</div>
	);
}

export function FlashubShowcase() {
	const { user, destination } = usePublicDestination();
	const [energy, setEnergy] = useState(36);
	const walletDemo = useScrollDemo(false, [false, true, false]);
	const simulation = { general: Math.floor(energy), network: Math.floor(energy * 2), xp: 60 + Math.floor(energy) };
	const root = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!root.current || !('IntersectionObserver' in window)) return;
		const origin = root.current.querySelector<HTMLElement>('.bolt-origin')!;
		const bolt = origin.firstElementChild as HTMLElement;
		const dock = root.current.querySelector<HTMLElement>('.bolt-dock')!;
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		let frame = 0;
		function place() {
			frame = 0;
			const start = origin.getBoundingClientRect();
			const end = dock.getBoundingClientRect();
			const distance = end.top - start.top + (end.height - start.height) / 2;
			const remaining = dock.closest('section')!.getBoundingClientRect().top - 100;
			const t = motion.matches ? 0 : Math.max(0, Math.min(1, 1 - remaining / Math.max(1, distance - 90)));
			bolt.style.transform = 'translateY(' + distance * t + 'px)';
			bolt.classList.toggle('docked', t > 0.45);
		}
		function schedule() {
			if (!frame) frame = requestAnimationFrame(place);
		}
		const resize = new ResizeObserver(schedule);
		resize.observe(origin);
		resize.observe(dock);
		resize.observe(root.current);
		window.addEventListener('scroll', schedule, { passive: true });
		motion.addEventListener('change', schedule);
		const io = new IntersectionObserver((entries) =>
			entries.forEach((e) => e.target.classList.toggle('in-frame', e.isIntersecting)),
		);
		root.current.querySelectorAll('main>section').forEach((el) => io.observe(el));
		return () => {
			io.disconnect();
			resize.disconnect();
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', schedule);
			motion.removeEventListener('change', schedule);
		};
	}, []);

	return (
		<div className="flashub-showcase" ref={root}>
			<PublicHeader />
			<main id="conteudo">
				<section className="charge-film" aria-labelledby="flashub-title">
					<div className="hero-grid story-width">
						<div className="charge-film-copy">
							<h1 id="flashub-title">
								Sua energia
								<br />
								<em>vale mais.</em>
							</h1>
							<p>
								Encontre eletropostos, acumule pontos nas redes participantes e transforme suas recargas em novas
								experiências.
							</p>
							<div className="flashub-hero-actions">
								<Link className="flashub-primary" to={user ? destination : '/cadastro-motorista'}>
									{user ? 'Meu ambiente' : 'Criar minha conta'} <ArrowUpRight size={19} />
								</Link>
								<a className="flashub-secondary" href="#energia">
									Conhecer o Flashub <ArrowDown size={17} />
								</a>
							</div>
						</div>
						<div className="bolt-origin">
							<EnergySculpture energy={energy} onEnergy={setEnergy} />
						</div>
					</div>
				</section>
				<section id="energia">
					<div className="story-width conversion">
						<div className="bolt-dock" aria-hidden="true" />
						<div>
							<p className="story-kicker">Simulador · taxas ilustrativas</p>
							<h2>
								Uma recarga,
								<br />
								<em>três efeitos.</em>
							</h2>
							<dl aria-live="polite">
								{[
									['Flashub Rewards', '1 ponto por kWh · personalização', simulation.general],
									['Carteira da rede', '2 pontos por kWh · ofertas da operadora', simulation.network],
									['Experiência', '20 pela sessão + 40 pela nova estação + 1 por kWh inteiro', simulation.xp],
								].map(([name, hint, n], i) => (
									<div key={name}>
										<dt>
											<button
												onClick={() => {
													const target = document.getElementById(i === 2 ? 'garagem' : 'wallet-demo');
													if (i !== 2) walletDemo[2](i === 1);
													target?.scrollIntoView({
														block: 'center',
														behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
													});
												}}
											>
												{name} <ArrowUpRight size={16} />
											</button>
											<small>{hint}</small>
										</dt>
										<dd>
											<Counter value={Number(n)} /> {i === 2 ? 'XP' : 'pts'}
										</dd>
									</div>
								))}
							</dl>
							<p>Os saldos são independentes. XP faz seu nível subir e não pode ser gasto.</p>
						</div>
					</div>
				</section>

				<Discover walletDemo={walletDemo} simulation={simulation} />
				<Showroom xp={simulation.xp} />
				<NetworkStory />
				<section className="ecosystem story-width" id="rede">
					<p className="story-kicker">Ecossistema Flashub</p>
					<h2>
						A energia que <em>conecta tudo.</em>
					</h2>
					<div>
						<p>
							<b>01　Motorista</b>Escolha uma estação compatível e confira as ofertas disponíveis ali.
						</p>
						<p>
							<b>02　Operadora</b>A rede confirma a sessão. Cada programa elegível credita sua própria carteira.
						</p>
						<p>
							<b>03　Comércio</b>Resgate a oferta e apresente o vale ao parceiro indicado para validação.
						</p>
					</div>
				</section>
				<section className="story-width faqs" id="duvidas">
					<h2>
						Antes de <em>recarregar.</em>
					</h2>
					<div>
						{[
							[
								'Como sei se o carregador serve para o meu carro?',
								'No mapa, filtre pelo conector do veículo. Abra a estação e confira potência, preço e horário. A potência que o carro aceita pode ser menor que a indicada no posto.',
							],
							[
								'Preciso liberar a localização?',
								'Não. Busque uma cidade, endereço ou estação. Se quiser centralizar o mapa em você, use Minha localização e autorize o navegador.',
							],
							[
								'Toda recarga gera pontos?',
								'A recarga precisa ser confirmada e atender às regras do programa participante. Em Programas, confira a adesão, a taxa por kWh, a validade e o extrato de cada carteira.',
							],
							[
								'Posso juntar os saldos das carteiras?',
								'Cada carteira tem seu próprio saldo. Use o Flashub Rewards para personalizações e os pontos da operadora nas ofertas da respectiva rede.',
							],
							[
								'Onde vejo os comércios parceiros?',
								'Abra Benefícios, escolha Comércios e selecione o eletroposto. Cada unidade tem seus próprios parceiros. Confira a validade e as condições antes do resgate.',
							],
							[
								'Preciso cadastrar o carro?',
								'Você pode criar a conta sem o veículo. Para resgatar benefícios, cadastre o carro em Perfil, na Garagem. O modelo também define a categoria nos rankings.',
							],
							[
								'Minha recarga não apareceu. E agora?',
								'Confira a rede e a data em Minhas recargas. A sessão depende da confirmação da operadora. Se continuar ausente, consulte a rede com o comprovante.',
							],
							[
								'Onde confiro a validade dos pontos?',
								'Em Programas, abra os detalhes da carteira e consulte o extrato. Cada rede define suas regras de acúmulo e validade.',
							],
							[
								'XP e pontos são a mesma coisa?',
								'XP aumenta seu nível ao recarregar e desbloquear conquistas. Para resgatar um benefício, use o saldo da carteira indicada na oferta.',
							],
							[
								'Como funciona a premiação do ranking?',
								'Abra Rankings e confira categoria, período, colocações premiadas e desempate. A comparação geral inclui outros tipos de veículos, mas cada disputa segue suas próprias regras.',
							],
							[
								'Como cadastro minha rede?',
								'Escolha Cadastrar minha empresa na área de operadoras. Depois da análise do cadastro, você poderá gerenciar estações e configurar o programa da rede.',
							],
						].map(([question, answer]) => (
							<details key={question}>
								<summary>{question}</summary>
								<p>{answer}</p>
							</details>
						))}
					</div>
				</section>
				<section className="flashub-start">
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
