import { useScrollDemo } from './use-scroll-demo';
import { DriverPreview } from './driver-preview';
import './suite.css';
import { ArrowUpRight, Coffee, Gift, MapPin, Zap } from 'lucide-react';
const stations = [
	{ name: 'Alameda', connector: 'CCS2', power: 120, x: 35, y: 30 },
	{ name: 'Parque Central', connector: 'Tipo 2', power: 22, x: 74, y: 52 },
	{ name: 'Centro', connector: 'CCS2', power: 60, x: 20, y: 61 },
];

function MapDemo() {
	const [map, { active, filter }, show] = useScrollDemo({ active: 0, filter: 'Todos' }, [
		{ active: 0, filter: 'Todos' },
		{ active: 2, filter: 'CCS2' },
		{ active: 1, filter: 'Tipo 2' },
		{ active: 0, filter: 'Todos' },
	]);
	const matches = (n: number, f = filter) =>
		f === 'Todos' || (f === '120+ kW' ? stations[n].power >= 120 : stations[n].connector === f);
	const station = stations[active];
	return (
		<div className="map-tour" ref={map}>
			<div className="demo-options">
				{['Todos', '120+ kW', 'CCS2', 'Tipo 2'].map((f) => (
					<button
						key={f}
						aria-pressed={filter === f}
						onClick={() => {
							show({ filter: f, active: matches(active, f) ? active : stations.findIndex((_, i) => matches(i, f)) });
						}}
					>
						{f}
					</button>
				))}
			</div>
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
				<span className="station-count">{stations.filter((_, i) => matches(i)).length} de 3 eletropostos</span>
				{stations.map((point, index) => (
					<button
						hidden={!matches(index)}
						data-power={point.power}
						className="discovery-pin"
						key={point.name}
						style={{ left: point.x + '%', top: point.y + '%' }}
						aria-pressed={index === active}
						aria-label={point.name + ' · ' + point.power + ' kW'}
						onClick={() => show({ active: index, filter })}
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
		</div>
	);
}

const offers = [
	{
		label: 'Café no eletroposto',
		kind: 'Comércio · carteira da rede',
		detail: 'Na Alameda, use a carteira da rede para um café no parceiro desta estação.',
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

type Simulation = { general: number; network: number };
function BenefitDemo({ simulation }: { simulation: Simulation }) {
	const [ticket, index, choose] = useScrollDemo(0, [0, 1, 2]);
	const balance = index === 1 ? simulation.general : simulation.network;
	const { label, kind, detail, cost, icon: Icon } = offers[index];
	return (
		<div ref={ticket} className="offer-preview">
			<div className="offer-ticket" key={label} aria-live="polite">
				<progress aria-label="Saldo para resgate" value={Math.min(balance, cost)} max={cost} />
				<Icon size={32} strokeWidth={1.5} />
				<small>{kind}</small>
				<strong>{label}</strong>
				<p>{detail}</p>
				<div>
					<b>{cost} pts</b>
					<span>
						{balance >= cost
							? 'Saldo suficiente'
							: cost - balance === 1
								? 'Falta 1 pt'
								: 'Faltam ' + (cost - balance) + ' pts'}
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

export function Discover({
	simulation,
	walletDemo,
}: {
	simulation: Simulation;
	walletDemo: ReturnType<typeof useScrollDemo<boolean>>;
}) {
	const [wallet, network, choose] = walletDemo;
	return (
		<section id="motoristas" className="suite story-width">
			<div className="bolt-rain" aria-hidden="true">
				{Array.from({ length: 32 }, (_, i) => (
					<Zap
						key={i}
						fill="currentColor"
						size={15 + (i % 5) * 7}
						style={{
							left: ((i * 37) % 100) + '%',
							animationDelay: -((i * 3.71) % 14) + 's',
							animationDuration: 10 + (i % 7) + 's',
						}}
					/>
				))}
			</div>
			<p className="story-kicker">Área do motorista · exemplos fictícios</p>
			<h2>
				Antes, durante e <em>depois da parada.</em>
			</h2>
			<div className="mosaic">
				<article>
					<h3>Encontre um conector</h3>
					<MapDemo />
				</article>
				<article id="wallet-demo">
					<h3>Suas carteiras</h3>
					<div className="demo-options">
						{['Geral', 'Operadora'].map((name, i) => (
							<button key={name} aria-pressed={network === !!i} onClick={() => choose(!!i)}>
								{name}
							</button>
						))}
					</div>
					<div ref={wallet} className="demo-wallet" data-network={network}>
						<b>
							<Zap size={19} />
							{network ? 'Rede Alameda' : 'Flashub Rewards'}
						</b>
						<strong>
							{network ? simulation.network : simulation.general} <small>pts</small>
						</strong>
					</div>
					<a href="#energia">
						Ajustar a recarga simulada <ArrowUpRight size={16} />
					</a>
				</article>
				<article>
					<h3>Minhas recargas</h3>
					<DriverPreview tab="inicio" />
				</article>
				<article>
					<h3>Benefícios</h3>
					<BenefitDemo simulation={simulation} />
				</article>
				<article>
					<h3>Ranking por veículo</h3>
					<DriverPreview tab="rankings" />
				</article>
			</div>
		</section>
	);
}
