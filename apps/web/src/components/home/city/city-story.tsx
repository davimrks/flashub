import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, BadgePercent, Coins, Eye, EyeOff, Info, Minus, Plus, RotateCw, Wallet as WalletIcon, Zap } from 'lucide-react';
import { EnergySculpture } from '../energy-sculpture';
import { HowItWorks } from './how-it-works';
import { LoyaltyCard, Receipt, Tickets, walletLines, type Stage, type Ticket, type Wallet } from './papers';
import type { CityState, createCityScene } from './scene';
import { coins, coinsFor, deals, example, inWords, networkStamps, plural, prizes, recharge, visitLimits, type Side } from './story';
import { stations } from '../driver/data';
import './city.css';

/** `text` is what the server sends, `live` has the model running, `flat` is the illustrated version. */
type Mode = 'text' | 'live' | 'flat';

/** The columns of points of the illustrated station, drawn over the picture with the camera that took it. */
function FlatCoins({ kwh, joined }: { kwh: number; joined: Record<Side, boolean> }) {
	const unit = 50.55;
	const [sin, cos] = [0.5948, 0.8038];
	return (
		<svg viewBox="0 0 1500 1334" aria-hidden="true">
			{coins.columns.map(({ side, x, z }) => {
				const [rx, ry] = [coins.radius * unit, coins.radius * unit * sin];
				const cx = 750 + unit * Math.SQRT1_2 * (x - z + 0.135);
				const foot = 667 - unit * (cos * (coins.base - 1.5) - sin * Math.SQRT1_2 * (x + z - 0.095));
				const rise = coins.height * unit * cos;
				const count = joined[side] ? coinsFor(side, kwh) : 0;
				const [body, line, top] = side === 'general' ? ['#a9ca44', '#7f9a2c', '#d3ea72'] : ['#6340b8', '#46298c', '#8f6ae6'];
				const y = foot - rise * count;
				return (
					count > 0 && (
						<g key={side}>
							<path d={`M${cx - rx} ${y}V${foot}A${rx} ${ry} 0 0 0 ${cx + rx} ${foot}V${y}`} fill={body} />
							{Array.from({ length: count - 1 }, (_, i) => (
								<path key={i} d={`M${cx - rx} ${foot - rise * (i + 1)}a${rx} ${ry} 0 0 0 ${rx * 2} 0`} stroke={line} strokeWidth="1.4" />
							))}
							<ellipse cx={cx} cy={y} rx={rx} ry={ry} fill={top} />
						</g>
					)
				);
			})}
		</svg>
	);
}

/** Same order as the model: the station of the story, then the others. */
const places = ['Alameda', 'Hospital', 'Shopping', 'Praia', 'Mercado', 'Parque'].map((name) => stations.find((s) => s.name === name)!);
/** The stations of the network on the illustrated city, in percent. */
const onPicture: Record<string, [number, number]> = { Alameda: [42.6, 34.5], Hospital: [56, 29.5], Mercado: [16.1, 41.6] };
const prizeIcons = [<Zap key={0} />, <BadgePercent key={1} />, <WalletIcon key={2} />, <Coins key={3} />];

const Picture = ({ name, alt }: { name: string; alt: string }) => <img src={`/cidade/${name}.webp`} alt={alt} loading="lazy" />;

function Options({ legend, name, list, icons, chosen, onChoose }: { legend: string; name: string; list: string[]; icons: ReactNode[]; chosen: number; onChoose: (i: number) => void }) {
	return (
		<fieldset className="city-options">
			<legend>{legend}</legend>
			{list.map((label, i) => (
				<label key={label}>
					<input type="radio" className="sr-only" name={name} checked={i === chosen} onChange={() => onChoose(i)} />
					<span>
						{icons[i]} {label}
					</span>
				</label>
			))}
		</fieldset>
	);
}

export function CityStory({
	energy,
	onEnergy,
	spent,
	onSpend,
	driverLink,
}: {
	energy: number;
	onEnergy: (value: number) => void;
	/** The offer of the café already left the balance. */
	spent: boolean;
	onSpend: (spent: boolean) => void;
	driverLink: (tab: string) => string;
}) {
	const [mode, setMode] = useState<Mode>('text');
	const [held, setHeld] = useState(false);
	const [touched, setTouched] = useState(false);
	const [wallet, setWallet] = useState<Wallet>('general');
	const [hidden, setHidden] = useState(false);
	const [point, setPoint] = useState(0);
	const [joined, setJoined] = useState({ general: true, network: true });
	const [prize, setPrize] = useState(0);
	const [deal, setDeal] = useState(0);
	const [visits, setVisits] = useState(10);
	const [done, setDone] = useState<number | null>(null);
	const [stamped, setStamped] = useState({ network: networkStamps.length, shop: 7 });
	const [ticket, setTicket] = useState(0);
	/** Benefits redeemed besides the offer, and the codes already shown at the counter. */
	const [taken, setTaken] = useState([false, false]);
	const [used, setUsed] = useState([false, false, false]);
	const root = useRef<HTMLDivElement>(null);
	const receipt = useRef<HTMLDivElement>(null);
	const card = useRef<HTMLDivElement>(null);
	const scene = useRef<Awaited<ReturnType<typeof createCityScene>>>(undefined);
	const state = useRef<CityState>({ kwh: energy, held, touched, joined, point, deal, visits, done });

	useEffect(() => {
		Object.assign(state.current, { kwh: energy, held, touched, joined, point, deal, visits, done });
		scene.current?.wake();
	}, [energy, held, touched, joined, point, deal, visits, done]);

	useEffect(() => {
		const node = root.current!;
		const one = <E extends Element = HTMLElement>(selector: string) => node.querySelector<E>(selector)!;
		let gone = false;
		import('./scene')
			.then(({ createCityScene }) =>
				createCityScene(
					{
						root: node,
						stage: one('.city-stage'),
						canvas: one<HTMLCanvasElement>('canvas'),
						wash: one('.city-wash'),
						veil: one('.city-veil'),
						labels: [...node.querySelectorAll<HTMLElement>('.city-spot')],
						card: card.current!,
						anchor: one('.bolt-hold svg'),
						opening: one('.hero-grid'),
						acts: [...node.querySelectorAll<HTMLElement>('.city-act')],
						receipt: receipt.current!,
						onStamps: (network, shop) => setStamped({ network, shop }),
					},
					state.current,
				),
			)
			.then((made) => {
				if (gone) return made.stop();
				scene.current = made;
				setMode('live');
			})
			.catch((error) => {
				console.warn('Cidade em 3D indisponível', error);
				if (!gone) setMode('flat');
			});
		return () => {
			gone = true;
			scene.current?.stop();
			scene.current = undefined;
		};
	}, []);

	const points = recharge(energy);
	const flat = mode === 'flat';
	const statement = walletLines(energy, wallet);
	const shopDone = Math.min(visits, done ?? stamped.shop);
	const word = inWords(visits);
	const tickets: Ticket[] = [
		{ key: 'deal', owner: 'shop', from: 'Café da Alameda', name: deals[deal].ticket, code: 'EV-7K2M9QXA', where: 'Só nesta loja', limit: `Até o ${example.expires}` },
		{ key: 'card', owner: 'shop', from: 'Café da Alameda', name: '1 ' + deals[deal].prize, code: 'EV-9H3B5LPD', where: `${word} visitas`, limit: `Até o ${example.expires}` },
		{ key: 'network', owner: 'network', from: example.network, name: prizes[prize].name, code: 'EV-4R8T6WNC', where: 'Em toda a rede', limit: prizes[prize].limit },
	];
	const redeemed = [spent, ...taken];
	const stages = redeemed.map((yes, i): Stage => (!yes ? 'kept' : used[i] ? 'used' : 'open'));
	const stage = stages[ticket];
	const put = (list: boolean[], at: number, value: boolean) => list.map((old, i) => (i === at ? value : old));
	const redeem = (yes: boolean) => {
		if (ticket === 0) onSpend(yes);
		else setTaken(put(taken, ticket - 1, yes));
		setUsed(put(used, ticket, false));
	};
	const place = ticket === 2 ? 'na recarga' : 'no balcão';
	const next = {
		kept: { label: 'Resgatar', act: () => redeem(true) },
		open: { label: 'Usar ' + place, act: () => setUsed(put(used, ticket, true)) },
		used: { label: 'Ver de novo', act: () => redeem(false) },
	}[stage];
	const cost = {
		kept: [
			`Custa ${example.deal} dos seus ${points.generalBalance} pontos do Flashub Rewards.`,
			'Vem do cartão fidelidade da loja. Não gasta pontos.',
			`Vem do cartão fidelidade da ${example.network}. Não gasta pontos.`,
		][ticket],
		open: ticket === 0 ? `${example.deal} pontos saíram do Flashub Rewards. Restam ${points.afterDeal}.` : `Código pronto. Mostre ${place} na hora de usar.`,
		used: 'Código usado. Ele vale uma vez só.',
	}[stage];

	return (
		<div className="city" data-mode={mode} ref={root}>
			<div className="city-stage">
				<canvas aria-hidden="true" />
				<div className="city-wash" />
				<div className="city-veil" />
				{places.map(({ name, network, power }, i) => (
					<button key={name} type="button" className="city-spot" aria-label={name} aria-pressed={i === point} onClick={() => setPoint(i)}>
						<span className="city-spot-label">
							<b>{name}</b> <span>{`${network}, ${power} kW`}</span>
						</span>
					</button>
				))}
				{!flat && <Receipt ref={receipt} kwh={energy} wallet={wallet} hidden={hidden} />}
			</div>

			<div className="city-story">
				<section className="charge-film" aria-labelledby="flashub-title">
					<div className="story-width hero-grid">
						<div className="charge-film-copy">
							<h1 id="flashub-title">
								Recarregue.
								<br />
								<em>Ganhe pontos.</em>
							</h1>
							<p>
								Encontre eletropostos no mapa e recarregue nas redes participantes. Cada recarga soma pontos e carimbos,
								que viram descontos, combos e até recarga grátis. É gratuito para quem dirige.
							</p>
							<div className="flashub-hero-actions">
								<Link className="flashub-primary" to={driverLink('mapa')}>
									Explorar mapa <ArrowUpRight size={20} />
								</Link>
								<Link className="flashub-secondary" to="#motoristas">
									Seguir esta recarga <ArrowDown size={17} />
								</Link>
							</div>
						</div>
						<EnergySculpture energy={energy} onEnergy={onEnergy} onHold={setHeld} />
					</div>
				</section>

				<section id="motoristas" className="city-act city-arrival city-dark" aria-labelledby="chegada-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="chegada-title">
								Escolha <em>onde parar.</em>
							</h2>
							<p>Cada raio aceso é um eletroposto parceiro. A cor mostra a rede: os violetas são da {example.network} e os verdes, de outra rede.</p>
							<p className="sr-only">
								{places.map(({ name, network, power }) => `${name}, ${network}, ${power} kW`).join('. ')}.
							</p>
							{mode === 'live' && (
								<button type="button" className="city-more city-turn" onClick={() => scene.current?.turn()}>
									<RotateCw size={17} /> Girar a maquete
								</button>
							)}
						</div>
						<div data-window>{flat && <Picture name="chegada" alt="Maquete da cidade à noite, com seis eletropostos acesos e a praia na borda" />}</div>
						<div className="city-panel">
							<Link className="city-button" to="#energia">
								Recarregar em um eletroposto parceiro
							</Link>
							<p className="city-notice">
								<Info size={18} aria-hidden="true" /> Cidade, redes, lojas e benefícios fictícios.
							</p>
						</div>
					</div>
				</section>

				<section id="energia" className="city-act city-side city-station" aria-labelledby="energia-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="energia-title">
								A energia entra, <em>os pontos sobem.</em>
							</h2>
							<p>Quem participa de um programa ganha pontos quando a recarga é confirmada. Entre em quantos quiser.</p>
							<HowItWorks title="Da recarga aos pontos">
								<p>kWh é a medida da energia que entra na bateria.</p>
								<p>Vale a parte inteira da conta: uma recarga de 18,5 kWh a 2 pontos por kWh rende 37 pontos.</p>
								<p>O app não inicia nem paga a recarga. Essa parte continua com a rede.</p>
							</HowItWorks>
						</div>
						<div data-window>
							{flat && (
								<div className="city-pins">
									<Picture name="estacao" alt="Carro conectado à estação, ao lado das colunas de pontos dos dois programas" />
									<FlatCoins kwh={energy} joined={joined} />
								</div>
							)}
						</div>
						<div className="city-panel">
							<label className="city-dial">
								<span>Energia desta recarga</span>
								<strong>
									{energy} <small>kWh</small>
								</strong>
								<input
									type="range"
									min="1"
									max="100"
									value={energy}
									aria-valuetext={`${energy} kWh`}
									onChange={(e) => {
										setTouched(true);
										onEnergy(+e.target.value);
									}}
								/>
							</label>
							<div className="city-rates">
								{(
									[
										['general', 'Flashub Rewards', '1 ponto por kWh', points.general],
										['network', example.network, '2 pontos por kWh', points.network],
									] as const
								).map(([key, name, rate, value]) => (
									<label key={key} data-side={key}>
										<span>
											{name} <small>{joined[key] ? rate : 'Sem participar, não soma'}</small>
										</span>
										<strong>+{joined[key] ? value : 0}</strong>
										<input type="checkbox" role="switch" aria-label={`Participar do programa ${name}`} checked={joined[key]} onChange={(e) => setJoined({ ...joined, [key]: e.target.checked })} />
									</label>
								))}
							</div>
							{!(joined.general && joined.network) && <small role="status">A história segue com os dois programas ligados.</small>}
							<Link className="city-button" to="#pontos">
								Puxar o comprovante
							</Link>
						</div>
					</div>
				</section>

				<section id="pontos" className="city-act city-paper" aria-labelledby="pontos-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="pontos-title">
								Cada programa <em>tem o seu saldo.</em>
							</h2>
							<p>Você escolhe em quais programas entrar. O Flashub Rewards soma em qualquer rede participante. O da rede soma só nela. Os saldos nunca se misturam.</p>
							<HowItWorks title="Programas e carteiras">
								<ol>
									<li>
										<b>Entre.</b> Escolha os programas. Só contam as recargas confirmadas depois da sua entrada.
									</li>
									<li>
										<b>Recarregue.</b> Cada programa define os pontos por kWh e a validade. Tudo fica no extrato da carteira.
									</li>
									<li>
										<b>Troque.</b> Use os pontos em benefícios do mesmo programa.
									</li>
								</ol>
								<p>Esta foi a décima recarga do exemplo. Por isso a medalha Frequente trouxe 75 pontos a mais.</p>
							</HowItWorks>
						</div>
						<div data-window data-slot>{flat && <Receipt kwh={energy} wallet={wallet} hidden={hidden} />}</div>
						<div className="city-panel">
							<fieldset className="city-wallets">
								<legend>Abrir o extrato</legend>
								{(['general', 'network'] as const).map((side) => (
									<label key={side} data-side={side}>
										<input type="radio" name="carteira" checked={wallet === side} onChange={() => setWallet(side)} />
										<span>{side === 'general' ? 'Flashub Rewards' : example.network}</span>
									</label>
								))}
							</fieldset>
							<button type="button" className="city-more" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>
								{hidden ? <Eye size={17} /> : <EyeOff size={17} />} {hidden ? 'Mostrar pontos' : 'Ocultar pontos'}
							</button>
							<p className="sr-only" role="status">
								{statement.name}:{' '}
								{hidden
									? 'pontos ocultos.'
									: `${statement.lines.map((line) => line.join(' ')).join(', ')}. Saldo ${plural(statement.balance, 'ponto', 'pontos')}.`}
							</p>
						</div>
					</div>
				</section>

				<section id="cartao-da-rede" className="city-act city-side city-network" aria-labelledby="cartao-rede-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="cartao-rede-title">
								A rede inteira <em>no mesmo cartão.</em>
							</h2>
							<p>Cada recarga na rede participante vale um carimbo, em qualquer eletroposto dela. A rede define o prêmio.</p>
						</div>
						<div data-window>
							{flat && (
								<div className="city-pins city-web">
									<Picture name="rede" alt="Cidade com os três eletropostos da Rede Violeta ligados por linhas" />
									{Object.entries(onPicture).map(([name, [left, top]]) => (
										<span key={name} data-lit={name === places[point].name || undefined} style={{ left: left + '%', top: top + '%' }}>
											{name}
										</span>
									))}
								</div>
							)}
						</div>
						<div className="city-over">
							<LoyaltyCard
								ref={card}
								owner="network"
								title={`Dez recargas valem ${prizes[prize].card}`}
								total={networkStamps.length}
								done={stamped.network}
								gift={prizes[prize].gift}
								places={networkStamps}
								lit={places[point].name}
								onPlace={(name) => setPoint(places.findIndex((p) => p.name === name))}
							/>
						</div>
						<div className="city-panel">
							<Options legend="Escolha o prêmio do cartão" name="premio" list={prizes.map((p) => p.short)} icons={prizeIcons} chosen={prize} onChoose={setPrize} />
							<p className="sr-only" role="status">
								Cartão da {example.network}: dez recargas valem {prizes[prize].card}.
							</p>
						</div>
					</div>
				</section>

				<section id="comercio" className="city-act city-side city-shop" aria-labelledby="comercio-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="comercio-title">
								A loja ao lado <em>também premia.</em>
							</h2>
							<p>O comércio tem o próprio programa, separado do da rede de carregadores. Ele publica descontos, combos e promoções da loja.</p>
						</div>
						<div data-window>{flat && <Picture name="cafe-aberto" alt="Café ao lado da estação, com o telhado levantado e o balcão à vista" />}</div>
						<div className="city-panel">
							<fieldset className="city-deals">
								<legend>Escolha o que você quer ganhar</legend>
								{deals.map(({ name, off, prize: free }, i) => (
									<label key={name}>
										<input type="radio" name="oferta" checked={i === deal} onChange={() => setDeal(i)} />
										<span>
											<b>{name}</b>
											<small>{`${off} por ${example.deal} pontos`}</small>
											<small>{`Ou 1 ${free} no cartão fidelidade`}</small>
										</span>
									</label>
								))}
							</fieldset>
						</div>
					</div>
				</section>

				<section id="fidelidade" className="city-act city-side city-counter" aria-labelledby="fidelidade-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="fidelidade-title">
								{word} visitas, <em>um {deals[deal].prize}.</em>
							</h2>
							<p>Cada consumo confirmado no balcão vale um carimbo. A loja escolhe quantas visitas e qual é o prêmio.</p>
						</div>
						<div data-window>{flat && <Picture name="balcao" alt="Balcão do café, com o cartão fidelidade na parede" />}</div>
						<div className="city-over">
							<LoyaltyCard owner="shop" title={`Complete e ganhe um ${deals[deal].prize.replace(' grátis', '')}`} total={visits} done={shopDone} gift="Grátis" />
						</div>
						<div className="city-panel">
							<div className="city-stepper" role="group" aria-label="Visitas para ganhar">
								<span>Visitas para ganhar</span>
								<button type="button" aria-label="Menos visitas" disabled={visits === visitLimits.min} onClick={() => setVisits(visits - 1)}>
									<Minus size={18} />
								</button>
								<strong role="status">{visits}</strong>
								<button type="button" aria-label="Mais visitas" disabled={visits === visitLimits.max} onClick={() => setVisits(visits + 1)}>
									<Plus size={18} />
								</button>
							</div>
							<button type="button" className="city-button" onClick={() => setDone(shopDone >= visits ? 1 : shopDone + 1)}>
								{shopDone >= visits ? 'Começar outro cartão' : 'Carimbar uma visita'}
							</button>
							<p className="sr-only" role="status">
								{done === null ? '' : shopDone >= visits ? `Cartão completo. Um ${deals[deal].prize}.` : `${shopDone} de ${visits} carimbos.`}
							</p>
						</div>
					</div>
				</section>

				<section id="beneficios" className="city-act city-side city-codes" aria-labelledby="beneficios-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="beneficios-title">
								Todo benefício <em>vira um código.</em>
							</h2>
							<p>O da rede vale nos eletropostos dela. O da loja vale no balcão. O código fica guardado no app até a hora de usar.</p>
							<HowItWorks title="Resgate e estoque">
								<p>O estoque é reservado na hora do resgate.</p>
								<p>Se um código disponível for estornado, os pontos voltam para a carteira de onde saíram.</p>
								<p>O código serve só no lugar indicado nele.</p>
							</HowItWorks>
						</div>
						<div data-window>{flat && <Picture name="dupla" alt="Café aberto ao lado da estação" />}</div>
						<div className="city-over">
							<Tickets list={tickets} chosen={ticket} onChoose={setTicket} stages={stages} onRedeem={() => redeem(true)} />
						</div>
						<div className="city-panel">
							<button type="button" className="city-button" onClick={next.act}>
								{next.label}
							</button>
							<p role="status">{cost}</p>
							<small>Exemplos. Cada rede e cada loja publica os seus.</small>
						</div>
					</div>
				</section>
			</div>
		</div>
	);
}
