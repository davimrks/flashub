import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Coffee, Gift, MapPin, Zap } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

const stations = [
	{ name: 'Alameda', connector: 'CCS2', power: 120, x: 35, y: 30 },
	{ name: 'Parque Central', connector: 'Tipo 2', power: 22, x: 74, y: 52 },
	{ name: 'Centro', connector: 'CCS2', power: 60, x: 20, y: 61 },
];

function MapDemo() {
	const [active, select] = useState(0);
	const station = stations[active];
	return (
		<div className="discovery-map">
			<svg aria-hidden="true" viewBox="0 0 500 400" preserveAspectRatio="none">
				<defs>
					<pattern id="blocks" width="96" height="76" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)">
						<rect width="96" height="76" fill="#334641" />
						{[0, 1, 2, 3, 4, 5].map((i) => (
							<rect
								key={i}
								x={3 + (i % 3) * 31}
								y={3 + Math.floor(i / 3) * 37}
								width="27"
								height="33"
								rx="3"
								fill="#192927"
							/>
						))}
					</pattern>
				</defs>
				<rect width="500" height="400" fill="url(#blocks)" />
				<path d="M340 -40Q240 100 375 117T543 380" stroke="#2c5661" strokeWidth="42" fill="none" />
				<path d="M0 74 74 36 122 130 0 186Z M382 292 480 245 536 396H433Z" fill="#244b35" />
				<path
					d="M-5 206 475 -26M30 -18 182 286Q240 358 520 207M166 -10 380 410M70 410 520 6"
					fill="none"
					stroke="#53645e"
					strokeWidth="7"
				/>
				<path
					key={active}
					className="route-ink"
					d={['M0 205L160 128L175 120', 'M0 205L190 113L230 189L320 164L370 208', 'M0 205L65 174L100 244'][active]}
					pathLength="1"
					fill="none"
					stroke="#d0fa64"
					strokeWidth="4"
				/>
			</svg>
			{stations.map((point, index) => (
				<button
					className="discovery-pin"
					key={point.name}
					style={{ left: point.x + '%', top: point.y + '%' }}
					aria-pressed={index === active}
					aria-label={point.name + ' · ' + point.power + ' kW'}
					onClick={() => select(index)}
				>
					{point.power}
				</button>
			))}
			<div className="station-readout" aria-live="polite">
				<MapPin size={19} />
				<b>{station.name}</b>
				<span>
					{station.power} kW · {station.connector}
				</span>
			</div>
		</div>
	);
}

const offers = [
	{
		label: 'Café no eletroposto',
		kind: 'Comércio parceiro',
		detail: 'Selecione o eletroposto em Comércios. O café vale só na loja parceira daquela unidade.',
		cost: 20,
		icon: Coffee,
	},
	{
		label: 'Capa para a garagem',
		kind: 'Flashub Rewards',
		detail: 'Resgate com o saldo geral. A capa fica na sua coleção para usar e trocar na Garagem.',
		cost: 60,
		icon: Zap,
	},
	{
		label: 'Desconto na recarga',
		kind: 'Operadora',
		detail: 'Use os pontos da operadora para obter um cupom. Confira quais estações da rede aceitam o desconto.',
		cost: 80,
		icon: Gift,
	},
];

export function BenefitDemo({ energy, offer }: { energy: number; offer?: number }) {
	const [selected, choose] = useState<number>();

	const index = selected ?? offer ?? 0;
	const { label, kind, detail, cost, icon: Icon } = offers[index];
	return (
		<div className="offer-preview">
			<div className="offer-ticket" key={label} aria-live="polite">
				<Icon size={38} strokeWidth={1.5} />
				<small>{kind}</small>
				<strong>{label}</strong>
				<p>{detail}</p>
				<div>
					<b>{cost} pts</b>
					<span>
						{energy >= cost
							? 'Saldo suficiente'
							: cost - energy === 1
								? 'Falta 1 pt'
								: 'Faltam ' + (cost - energy) + ' pts'}
					</span>
				</div>
			</div>
			<div className="demo-options">
				{offers.map((item, i) => (
					<button key={item.kind} aria-pressed={i === index} onClick={() => choose(i)}>
						{['Comércio', 'Flashub', 'Rede'][i]}
					</button>
				))}
			</div>
		</div>
	);
}

export function WalletDemo({
	energy,
	onEnergy,
	wallet,
}: {
	energy: number;
	onEnergy: (value: number) => void;
	wallet?: boolean;
}) {
	const [selected, setGeneral] = useState<boolean>();
	const general = selected ?? wallet ?? true;
	return (
		<div className="wallet-preview">
			<div className="demo-options">
				<button aria-pressed={general} onClick={() => setGeneral(true)}>
					Saldo geral
				</button>
				<button aria-pressed={!general} onClick={() => setGeneral(false)}>
					Por operadora
				</button>
			</div>
			<div className="demo-wallet" data-network={!general}>
				<b>
					<Zap size={19} fill="currentColor" />
					{general ? 'Flashub Rewards' : 'Programa da rede'}
				</b>
				<strong>
					{energy} <small>{energy === 1 ? 'ponto' : 'pontos'}</small>
				</strong>
			</div>
			<label>
				Energia da recarga <output>{energy} kWh</output>
				<input type="range" min="1" max="100" value={energy} onChange={(e) => onEnergy(+e.target.value)} />
			</label>
			<p>Simulação de 1 ponto por kWh em cada carteira.</p>
		</div>
	);
}

export const sections = [
	{
		id: 'mapa',
		label: 'Encontrar uma estação',
		short: 'Mapa',
		title: 'Onde você',
		accent: 'vai parar?',
		copy: 'Toque nos pinos para comparar potência e conector. No mapa do Flashub, filtre também por rede, preço e horário.',
		action: 'Abrir mapa',
	},
	{
		id: 'programas',
		label: 'Simular os pontos',
		short: 'Pontos',
		title: 'Energia vira',
		accent: 'pontos.',
		copy: 'Ajuste os kWh para simular uma recarga confirmada. Cada programa tem sua própria regra de pontuação e validade.',
		action: 'Ver programas',
	},
	{
		id: 'beneficios',
		label: 'Explorar benefícios',
		short: 'Benefícios',
		title: 'Uma pausa',
		accent: 'para o café?',
		copy: 'Veja o que cabe no saldo da simulação. Na sua conta, escolha a estação para descobrir os parceiros locais ou consulte as ofertas da sua rede.',
		action: 'Ver benefícios',
	},
];

export function seekChapter(id: string) {
	const track = document.getElementById('charge-track');
	if (!track) return;
	const suite = track.children[0] as HTMLElement;
	const offset = track.classList.contains('guided') ? parseFloat(getComputedStyle(suite).top) : 16;
	const ratio = (sections.findIndex((s) => s.id === id) + 0.5) / sections.length;
	window.scrollBy({
		top: track.getBoundingClientRect().top - offset + (track.offsetHeight - suite.offsetHeight) * ratio,
		behavior: 'instant',
	});
}

export function Discover({
	signedIn,
	stage,
	onStage,
	energy,
	onEnergy,
}: {
	signedIn: boolean;
	stage: string;
	onStage: (value: string) => void;
	energy: number;
	onEnergy: (value: number) => void;
}) {
	const track = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const node = track.current!;
		const suite = node.children[0] as HTMLElement;
		const motion = matchMedia('(prefers-reduced-motion: no-preference)');
		let top = 0;
		let previous = '';
		function follow() {
			if (!node.classList.contains('guided')) return;
			const offset = top - node.getBoundingClientRect().top;
			const distance = node.offsetHeight - suite.offsetHeight;
			if (offset < -window.innerHeight || offset > distance + suite.offsetHeight) return;
			const progress = Math.min(1, Math.max(0, offset / distance));
			const chapter = progress * sections.length;
			const index = Math.min(sections.length - 1, Math.floor(chapter));
			const current = sections[index].id;
			if (previous !== current) {
				previous = current;
				onStage(current);
			}
			// Ease the copy out in the last fifth of a chapter, then bring the next one in.
			const shift = chapter - index;
			const fade =
				(index === 0 && shift < 0.5) || (index === sections.length - 1 && shift > 0.5)
					? 0
					: Math.sign(0.5 - shift) * Math.max(0, Math.abs(shift - 0.5) * 5 - 1.5);
			suite.style.setProperty('--charge', String(progress));
			suite.style.setProperty('--slide', String(fade));
		}
		function layout() {
			top = Math.max(8, (window.innerHeight - suite.offsetHeight) / 2);
			previous = '';
			node.classList.toggle('guided', motion.matches && suite.offsetHeight + 16 <= window.innerHeight);
			suite.style.top = top + 'px';
			follow();
		}
		const observer = new ResizeObserver(layout);
		observer.observe(suite);
		layout();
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
		<section className="story-width discovery" id="motoristas" aria-label="Como funciona para motoristas">
			<div ref={track} id="charge-track">
				<Tabs
					value={stage}
					onValueChange={(id) => {
						onStage(id);
						if (track.current?.classList.contains('guided')) seekChapter(id);
					}}
					className="discovery-suite"
				>
					<div className="passing-bolts" aria-hidden="true">
						{Array.from({ length: 24 }, (_, i) => ((i * 37) % 104) - 5).map((x, i) => (
							<Zap
								key={x}
								fill="currentColor"
								size={18 + (i % 3) * 10}
								style={{
									left: x + '%',
									animationDuration: 9 + (i % 6) + 's',
									animationDelay: -i * 3.71 + 's',
								}}
							/>
						))}
					</div>
					<TabsList className="discovery-tabs" aria-label="Experimente o Flashub">
						{sections.map(({ id, short }, i) => (
							<TabsTrigger key={id} value={id}>
								<small>0{i + 1}</small>
								{short}
							</TabsTrigger>
						))}
					</TabsList>
					{sections.map(({ id, title, accent, copy, action }) => {
						const to = '/motorista?aba=' + id;
						return (
							<TabsContent forceMount key={id} value={id} className="discovery-content">
								<div className="discovery-copy">
									<h2>
										{title}
										<br />
										<em>{accent}</em>
									</h2>
									<p>{copy}</p>
									<Link className="flashub-text-link" to={signedIn ? to : '/login?next=' + encodeURIComponent(to)}>
										{action}
										<ArrowUpRight size={19} />
									</Link>
								</div>
								<figure className="discovery-stage">
									<figcaption>Demonstração · {id === 'mapa' ? 'Estações fictícias' : energy + ' kWh'}</figcaption>
									{id === 'mapa' ? (
										<MapDemo />
									) : id === 'programas' ? (
										<WalletDemo energy={energy} onEnergy={onEnergy} />
									) : (
										<BenefitDemo energy={energy} />
									)}
								</figure>
							</TabsContent>
						);
					})}
				</Tabs>
			</div>
		</section>
	);
}
