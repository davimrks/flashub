import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BatteryCharging, Check, Gift, MapPin, PlugZap, Wallet, Zap } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const stations = [
	{ name: 'Ponto Alameda', connector: 'CCS2', power: '120 kW', x: 32, y: 41 },
	{ name: 'Ponto Central', connector: 'Tipo 2', power: '22 kW', x: 69, y: 65 },
];

function MapDemo() {
	const [active, select] = useState(0);
	const station = stations[active];
	return (
		<div className="discovery-map">
			<div className="discovery-streets" aria-hidden="true">
				<i />
				<i />
				<i />
			</div>
			{stations.map((point, index) => (
				<button
					key={point.name}
					type="button"
					className="discovery-pin"
					style={{ left: point.x + '%', top: point.y + '%' }}
					aria-pressed={index === active}
					aria-label={point.name + ' · ' + point.power}
					onClick={() => select(index)}
				>
					<Zap size={15} fill="currentColor" aria-hidden="true" />
				</button>
			))}
			<div className="discovery-map-detail" aria-live="polite">
				<b>{station.name}</b>
				<span>
					<BatteryCharging size={17} aria-hidden="true" />
					{station.power}
					<i />
					{station.connector}
				</span>
			</div>
		</div>
	);
}

function PointsDemo() {
	const [wallet, select] = useState<'general' | 'operator'>('general');
	return (
		<div className="discovery-points">
			<div className="discovery-switch" role="group" aria-label="Carteiras da demonstração">
				<button type="button" aria-pressed={wallet === 'general'} onClick={() => select('general')}>
					Saldo geral
				</button>
				<button type="button" aria-pressed={wallet === 'operator'} onClick={() => select('operator')}>
					Por operadora
				</button>
			</div>
			<div className="discovery-wallet" data-network={wallet === 'operator'} aria-live="polite">
				<div>
					<Zap size={21} aria-hidden="true" />
					<b>{wallet === 'general' ? 'Flashub Rewards' : 'Programa da operadora'}</b>
				</div>
				<strong>
					{wallet === 'general' ? '280' : '75'} <small>pontos</small>
				</strong>
			</div>
			<div className="discovery-movement">
				<Check size={18} aria-hidden="true" />
				<span>Recarga confirmada</span>
				<b>{wallet === 'general' ? '+36 pts' : '+18 pts'}</b>
			</div>
		</div>
	);
}

const offers = [
	{
		label: 'Personalize o perfil',
		detail: 'Capas, emblemas e iluminação da Garagem.',
		icon: Zap,
		kind: 'Flashub Rewards',
	},
	{
		label: 'Aproveite uma vantagem da rede',
		detail: 'Ofertas vinculadas ao programa da operadora.',
		icon: Gift,
		kind: 'Operadora',
	},
	{
		label: 'Descubra comércios parceiros',
		detail: 'Benefícios disponíveis no eletroposto escolhido.',
		icon: MapPin,
		kind: 'No eletroposto',
	},
];

function BenefitsDemo() {
	return (
		<ul className="discovery-offers">
			{offers.map(({ label, detail, kind, icon: Icon }) => (
				<li key={kind}>
					<Icon size={21} aria-hidden="true" />
					<div>
						<small>{kind}</small>
						<b>{label}</b>
						<p>{detail}</p>
					</div>
				</li>
			))}
		</ul>
	);
}

const sections = [
	{
		id: 'mapa',
		label: 'Mapa',
		icon: MapPin,
		title: 'Escolha onde recarregar.',
		copy: 'Compare conectores, potência, horários e preços cadastrados. Toque nos pinos para experimentar.',
		action: 'Abrir mapa',
		demo: MapDemo,
	},
	{
		id: 'programas',
		label: 'Pontos',
		icon: Wallet,
		title: 'Acompanhe seus pontos.',
		copy: 'Veja pontos de recargas elegíveis, saldo geral e carteiras das operadoras. Consulte entradas e saídas no extrato.',
		action: 'Ver programas',
		demo: PointsDemo,
	},
	{
		id: 'beneficios',
		label: 'Benefícios',
		icon: Gift,
		title: 'Use o seu saldo.',
		copy: 'Encontre ofertas de redes, vantagens de comércios no ponto de recarga e personalizações para o seu perfil.',
		action: 'Ver benefícios',
		demo: BenefitsDemo,
	},
] as const;

export function seekChapter(id: string) {
	const track = document.getElementById('charge-track');
	if (!track) return;
	const distance = track.offsetHeight - track.children[0].clientHeight;
	const fraction = sections.findIndex((section) => section.id === id) / (sections.length - 1);
	window.scrollBy({ top: track.getBoundingClientRect().top - 24 + distance * fraction, behavior: 'instant' });
}

export function Discover({
	signedIn,
	stage,
	onStage,
}: {
	signedIn: boolean;
	stage: string;
	onStage: (value: string) => void;
}) {
	const track = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const node = track.current!;
		const suite = node.children[0] as HTMLElement;
		const motion = matchMedia('(prefers-reduced-motion: no-preference)');
		function layout() {
			node.classList.toggle('guided', motion.matches && suite.offsetHeight + 80 < window.innerHeight);
		}
		function follow() {
			if (!node.classList.contains('guided')) return;
			const distance = node.offsetHeight - suite.offsetHeight;
			const offset = 24 - node.getBoundingClientRect().top;
			if (offset < -window.innerHeight || offset > distance + suite.offsetHeight) return;
			const progress = Math.max(0, Math.min(1, offset / distance));
			suite.style.setProperty('--charge', String(progress));
			onStage(sections[Math.round(progress * (sections.length - 1))].id);
		}
		const observer = new ResizeObserver(layout);
		observer.observe(suite);
		layout();
		follow();
		window.addEventListener('resize', layout);
		window.addEventListener('scroll', follow, { passive: true });
		motion.addEventListener('change', layout);
		return () => {
			observer.disconnect();
			window.removeEventListener('resize', layout);
			window.removeEventListener('scroll', follow);
			motion.removeEventListener('change', layout);
		};
	}, [onStage]);
	return (
		<section className="flashub-section discovery" id="motoristas" aria-labelledby="discovery-title">
			<div className="section-intro">
				<h2 id="discovery-title">
					Da próxima recarga
					<br />
					ao próximo benefício.
				</h2>
				<p>Explore como o Flashub ajuda antes, durante e depois de carregar.</p>
			</div>
			<div ref={track} id="charge-track">
				<Tabs
					value={stage}
					onValueChange={(id) => {
						onStage(id);
						if (track.current?.classList.contains('guided')) seekChapter(id);
					}}
					className="discovery-suite"
				>
					<TabsList className="discovery-tabs" aria-label="Experimente o Flashub">
						{sections.map(({ id, label, icon: Icon }) => (
							<TabsTrigger key={id} value={id}>
								<Icon size={17} aria-hidden="true" />
								{label}
							</TabsTrigger>
						))}
					</TabsList>
					{sections.map(({ id, title, copy, action, demo: Demo }) => {
						const to = '/motorista?aba=' + id;
						return (
							<TabsContent forceMount key={id} value={id} className="discovery-content">
								<div className="discovery-copy">
									<h3>{title}</h3>
									<p>{copy}</p>
									<Link
										className="flashub-text-link"
										to={signedIn ? to : '/login?next=' + encodeURIComponent(to)}
									>
										{action}
										<ArrowRight size={17} aria-hidden="true" />
									</Link>
								</div>
								<figure className="discovery-stage">
									<figcaption>
										<PlugZap size={14} aria-hidden="true" />
										Demonstração
									</figcaption>
									<Demo />
								</figure>
							</TabsContent>
						);
					})}
				</Tabs>
			</div>
		</section>
	);
}
