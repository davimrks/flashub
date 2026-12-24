import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUpRight, Eye, EyeOff, RotateCw } from 'lucide-react';
import { EnergySculpture } from '../energy-sculpture';
import { HowItWorks } from './how-it-works';
import { Receipt, Voucher, walletLines, type Wallet } from './papers';
import type { CityState, createCityScene } from './scene';
import { example, plural, recharge } from './story';
import './city.css';

/** `text` is what the server sends, `live` has the model running, `flat` is the illustrated version. */
type Mode = 'text' | 'live' | 'flat';

/** The pins of the illustrated station, over the same tray the picture shows. They follow the slider too. */
function FlatPins({ kwh }: { kwh: number }) {
	// Nearer pins come later, so they cover the ones behind.
	const pins = Array.from({ length: 100 }, (_, i) => (9 - Math.floor(i / 10)) * 10 + (i % 10)).filter((i) => i < kwh);
	return (
		<svg viewBox="0 0 1400 1334" aria-hidden="true">
			{pins.map((i) => {
				const col = i % 10;
				const row = Math.floor(i / 10);
				const x = 571.5 + (col + row) * 22.16;
				const y = 800.6 + (col - row) * 13.19;
				return (
					<g key={i} strokeWidth="21.7">
						<path d={`M${x} ${y - 4}v-31`} stroke="#a3c24b" />
						<path d={`M${x} ${y - 35}v-1`} stroke="#d3ea72" />
					</g>
				);
			})}
		</svg>
	);
}

const Picture = ({ name, alt }: { name: string; alt: string }) => <img src={`/cidade/${name}.webp`} alt={alt} loading="lazy" />;

export function CityStory({
	energy,
	onEnergy,
	torn,
	onTear: setTorn,
	driverLink,
}: {
	energy: number;
	onEnergy: (value: number) => void;
	torn: CityState['torn'];
	onTear: (by: CityState['torn']) => void;
	driverLink: (tab: string) => string;
}) {
	const [mode, setMode] = useState<Mode>('text');
	const [touched, setTouched] = useState(false);
	const [wallet, setWallet] = useState<Wallet>('general');
	const [hidden, setHidden] = useState(false);
	const root = useRef<HTMLDivElement>(null);
	const receipt = useRef<HTMLDivElement>(null);
	const voucher = useRef<HTMLDivElement>(null);
	const scene = useRef<Awaited<ReturnType<typeof createCityScene>>>(undefined);
	const state = useRef<CityState>({ kwh: energy, touched, torn });

	useEffect(() => {
		Object.assign(state.current, { kwh: energy, touched, torn });
		scene.current?.wake();
	}, [energy, touched, torn]);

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
						tag: one('.city-tag'),
						anchor: one('.energy-object > svg'),
						opening: one('.hero-grid'),
						acts: [...node.querySelectorAll<HTMLElement>('.city-act')],
						receipt: receipt.current!,
						voucher: voucher.current!,
						onTear: setTorn,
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
	const spent = `60 pontos saíram do Flashub Rewards. Restam ${points.afterCoffee}.`;

	return (
		<div className="city" data-mode={mode} data-torn={torn ? true : undefined} ref={root}>
			<div className="city-stage">
				<canvas aria-hidden="true" />
				<div className="city-wash" />
				<p className="city-tag" aria-hidden="true">
					<span>
						{example.station} <b>120 kW</b>
					</span>
				</p>
				{!flat && (
					<>
						<Receipt ref={receipt} kwh={energy} wallet={wallet} hidden={hidden} />
						<Voucher ref={voucher} torn={!!torn} />
					</>
				)}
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
								O Flashub mostra eletropostos que servem no seu carro. Nas redes participantes, cada kWh vira ponto, e o
								ponto vira café, desconto na recarga ou item para a sua garagem virtual. É gratuito para quem dirige.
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
						<EnergySculpture energy={energy} onEnergy={onEnergy} />
					</div>
				</section>

				<section id="motoristas" className="city-act city-arrival" aria-labelledby="chegada-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="chegada-title">
								Siga esta recarga <em>por um dia.</em>
							</h2>
							<p>
								Ela começa com quem dirige, passa pelo balcão do café e termina no painel de quem opera a estação. O que
								você escolher aqui aparece até o fim.
							</p>
							{mode === 'live' && (
								<button type="button" className="city-more city-turn" onClick={() => scene.current?.turn()}>
									<RotateCw size={17} /> Girar a maquete
								</button>
							)}
							<small>Cidade, estações, lojas e motoristas fictícios.</small>
						</div>
						<div data-window>{flat && <Picture name="chegada" alt="Maquete da cidade com a estação Alameda no centro" />}</div>
					</div>
				</section>

				<section id="energia" className="city-act city-station" aria-labelledby="energia-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="energia-title">
								Cada pino é <em>um kWh.</em>
							</h2>
							<p>O carro conecta e a energia sobe. Quando a operadora confirma a recarga, os pontos entram na sua conta.</p>
							<HowItWorks title="Da recarga aos pontos">
								<p>kWh é a medida da energia que entra na bateria.</p>
								<p>Vale a parte inteira da conta: uma recarga de 18,5 kWh a 2 pontos por kWh rende 37 pontos.</p>
								<p>O app não inicia nem paga a recarga. Essa parte continua com a rede.</p>
							</HowItWorks>
						</div>
						<div data-window>
							{flat && (
								<div className="city-pins">
									<Picture name="estacao" alt="Carro conectado à estação, ao lado do painel de pinos" />
									<FlatPins kwh={energy} />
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
							<dl className="city-rates">
								<div>
									<dt>
										Flashub Rewards <span>1 ponto por kWh</span>
									</dt>
									<dd>+{points.general}</dd>
								</div>
								<div data-network>
									<dt>
										{example.network} <span>2 pontos por kWh</span>
									</dt>
									<dd>+{points.network}</dd>
								</div>
							</dl>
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
								Um comprovante, <em>dois saldos.</em>
							</h2>
							<p>O Flashub Rewards soma em qualquer rede participante. O programa da rede vale só nela. Um saldo não entra no outro.</p>
							<HowItWorks title="Programas e carteiras">
								<p>Você decide em quais programas entrar. Só contam as recargas confirmadas depois da sua adesão.</p>
								<p>
									Cada programa define os pontos por kWh e a validade. O extrato separa entradas e saídas e pode ser filtrado
									por carteira.
								</p>
								<p>Esta foi a décima recarga do exemplo. Por isso a medalha Frequente trouxe 75 pontos a mais.</p>
							</HowItWorks>
						</div>
						<div data-window data-slot>{flat && <Receipt kwh={energy} wallet={wallet} hidden={hidden} />}</div>
						<div className="city-panel">
							<fieldset className="city-wallets">
								<legend>Virar o comprovante</legend>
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

				<section id="beneficios" className="city-act city-tear" aria-labelledby="beneficios-title">
					<div className="city-copy">
						<div className="city-words">
							<h2 id="beneficios-title">
								Este vale <em>já é seu.</em>
							</h2>
							<p>Puxe para destacar. O código fica guardado no app até a hora de usar.</p>
							<HowItWorks title="Resgate e estoque">
								<p>O estoque é reservado na hora do resgate.</p>
								<p>Se um vale disponível for estornado, os pontos voltam para a carteira de onde saíram.</p>
								<p>O vale serve só na loja e no eletroposto indicados nele.</p>
							</HowItWorks>
						</div>
						<div data-window>{flat && <Picture name="cafe" alt="Café da Alameda, ao lado da estação" />}</div>
						<div data-slot>{flat && <Voucher torn={!!torn} />}</div>
						<div className="city-panel">
							<button type="button" className="city-button" onClick={() => setTorn(torn ? false : 'hand')}>
								{torn ? 'Prender de novo' : 'Destacar o vale'}
							</button>
							<p role="status">{torn ? spent : `Um café custa 60 dos seus ${points.generalBalance} pontos.`}</p>
							<p className="sr-only">
								Vale de um café no Café da Alameda, código {example.code}, válido até o {example.expires}, só no ponto{' '}
								{example.station}.
							</p>
							<small>Oferta de demonstração. Cada loja publica as suas.</small>
						</div>
					</div>
				</section>
			</div>
		</div>
	);
}
