import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router';
import { HowItWorks } from '../city/how-it-works';
import { walletLines, type Wallet } from '../city/papers';
import { example, plural } from '../city/story';
import { money, offers, stations, summary, visits } from './data';

export type PanelProps = {
	kwh: number;
	/** The café voucher was torn off in the city, so its points already left the balance. */
	spent: boolean;
	link: (tab: string) => string;
};

const css = (vars: Record<string, string | number>) => vars as CSSProperties;
const picture = (name: string) => `/cidade/${name}.webp`;

function Words({ title, children }: { title: ReactNode; children: ReactNode }) {
	return (
		<div className="driver-words">
			<h3>{title}</h3>
			<p>{children}</p>
		</div>
	);
}

/** Radios drawn by the panel. The browser brings arrows, focus and the group name. */
function Choice({ name, legend, className, options }: { name: string; legend: string; className: string; options: { key: string; checked: boolean; pick: () => void; children: ReactNode; style?: CSSProperties; hover?: boolean; data?: Record<string, unknown> }[] }) {
	const group = useId();
	return (
		<fieldset className={className} data-choice={name}>
			<legend className="sr-only">{legend}</legend>
			{options.map(({ key, checked, pick, children, style, hover, data }) => (
				<label key={key} style={style} data-on={checked || undefined} onPointerMove={hover && !checked ? (e) => e.pointerType === 'mouse' && (e.movementX || e.movementY) && pick() : undefined} {...data}>
					<input type="radio" className="sr-only" name={group} checked={checked} onChange={pick} />
					{children}
				</label>
			))}
		</fieldset>
	);
}

/** One paper strip per recharge, as tall as its energy. */
export function Visits({ kwh, link }: PanelProps) {
	const [chosen, choose] = useState(9);
	const list = visits(kwh);
	const total = summary(kwh);
	const visit = list[chosen];
	const top = Math.max(...list.map((v) => v.kwh));
	return (
		<>
			<Words title="Sexta é o seu dia de tomada.">
				{total.count} recargas somam {total.kwh} kWh, a medida da energia, e {money(total.cost)}. {total.fridays} delas foram numa sexta.
			</Words>
			<p className="driver-readout" role="status">
				<span>
					{visit.weekday[0].toUpperCase() + visit.weekday.slice(1)}, {visit.date}, em {visit.station}
				</span>
				<strong>
					{visit.kwh} <small>kWh</small>
				</strong>
				<b>{money(visit.cost)}</b>
			</p>
			<Choice
				name="recargas"
				legend="Escolha uma recarga"
				className="driver-strips"
				options={list.map((v, i) => ({
					key: v.date,
					checked: i === chosen,
					pick: () => choose(i),
					hover: true,
					style: css({ '--share': v.kwh / top, '--i': i }),
					data: { 'data-friday': v.weekday === 'sexta' || undefined, 'data-short': v.kwh / top < 0.27 || undefined },
					children: (
						<>
							<span className="sr-only">
								{v.date}, {v.kwh} kWh, {money(v.cost)}
							</span>
							<span className="driver-strip" aria-hidden="true">
								<span>
									<i>{v.weekday.slice(0, 3)}</i>
									<b>{v.kwh}</b>
								</span>
							</span>
						</>
					),
				}))}
			/>
			<div className="driver-actions">
				<Link className="city-button" to={link('inicio')}>
					Ver minhas recargas
				</Link>
				<HowItWorks title="Minhas recargas">
					<p>Aparecem aqui as recargas que a operadora confirmou.</p>
					<p>O gráfico do app mostra até 12 recargas recentes. Os totais usam todo o seu histórico.</p>
				</HowItWorks>
			</div>
		</>
	);
}

const filters = [
	{ key: 'todos', label: 'Todas', hint: 'Qualquer tomada' },
	{ key: 'CCS2', label: 'CCS2', hint: 'Recarga rápida' },
	{ key: 'Tipo 2', label: 'Tipo 2', hint: 'Recarga mais lenta' },
];

export function Map({ link }: PanelProps) {
	const [filter, setFilter] = useState('todos');
	const [name, setName] = useState(example.station);
	const fits = stations.filter((s) => filter === 'todos' || s.connector === filter);
	const station = fits.find((s) => s.name === name) ?? fits[0];
	return (
		<>
			<div className="driver-map">
				<div>
					<img src={picture('mapa')} alt="" loading="lazy" decoding="async" width="2000" height="1000" />
					{stations.map((s) => {
						const off = !fits.includes(s);
						return (
							<button
								key={s.name}
								type="button"
								className="driver-pin"
								style={{ left: s.at[0] + '%', top: s.at[1] + '%' }}
								aria-label={`${s.name}, ${s.power} kW, ${s.connector}`}
								aria-pressed={s === station}
								disabled={off}
								onClick={() => setName(s.name)}
							>
								<svg viewBox="44 10 330 376" aria-hidden="true">
									<path d="M258 20Q271 10 268 30L239 152L357 146Q385 146 365 169L163 371Q148 384 153 362L190 234L68 240Q44 240 58 220Z" />
								</svg>
							</button>
						);
					})}
				</div>
			</div>
			<div className="driver-map-search">
				<Words title="Qual tomada serve no seu carro?">Escolha o conector. As estações que não servem se apagam no mapa.</Words>
				<Choice
					name="conector"
					legend="Conector do carro"
					className="driver-filters"
					options={filters.map((f) => ({
						key: f.key,
						checked: f.key === filter,
						pick: () => setFilter(f.key),
						children: (
							<span>
								{f.label} <small>{f.hint}</small>
							</span>
						),
					}))}
				/>
				<div className="driver-actions">
					<Link className="city-button" to={link('mapa')}>
						Abrir o mapa
					</Link>
					<HowItWorks title="Conector e potência">
						<p>CCS2 é o conector da recarga rápida. Tipo 2 é comum em recarga mais lenta. Muitos carros aceitam os dois.</p>
						<p>A localização é opcional. Você também pode buscar por cidade, endereço, estação ou rede.</p>
						<p>A potência do ponto pode ser maior que a de cada tomada. Confira a ficha antes de ir.</p>
					</HowItWorks>
				</div>
			</div>
			<div className="driver-station" role="status">
				<strong>{station.name}</strong>
				<span>{station.network}</span>
				<dl>
					<div>
						<dt>Potência</dt>
						<dd>{station.power} kW</dd>
					</div>
					<div>
						<dt>Conector</dt>
						<dd>{station.connector}</dd>
					</div>
					<div>
						<dt>Preço</dt>
						<dd>{station.price ? money(station.price) + ' por kWh' : 'Grátis'}</dd>
					</div>
				</dl>
				<span>{station.hours}</span>
			</div>
		</>
	);
}

export function Programs({ kwh, spent, link }: PanelProps) {
	const [side, setSide] = useState<Wallet>('general');
	return (
		<>
			<Words title="Dois saldos, cada um no seu lugar.">O Flashub Rewards soma em qualquer rede participante. O saldo da rede vale só nela.</Words>
			<Choice
				name="carteira"
				legend="Escolha a carteira"
				className="driver-wallets"
				options={(['general', 'network'] as const).map((key) => {
					const { name, lines, balance } = walletLines(kwh, key, spent);
					return {
						key,
						checked: side === key,
						pick: () => setSide(key),
						data: { 'data-side': key },
						children: (
							<>
								<span className="driver-wallet-name">{name}</span>
								<strong>
									{balance} <small>{balance === 1 ? 'ponto' : 'pontos'}</small>
								</strong>
								<span className="driver-statement">
									{lines.map(([label, value]) => (
										<span key={label}>
											{label} <b>{value.replace('-', '−')}</b>
										</span>
									))}
								</span>
								<span className="driver-wallet-hint" aria-hidden="true">
									Ver extrato
								</span>
							</>
						),
					};
				})}
			/>
			<div className="driver-actions">
				<Link className="city-button" to={link('programas')}>
					Ver meus programas
				</Link>
				<HowItWorks title="Programas e extrato">
					<p>Você decide em quais programas entrar. Só contam as recargas confirmadas depois da sua adesão.</p>
					<p>Cada programa define quantos pontos dá por kWh e até quando eles valem.</p>
				</HowItWorks>
			</div>
		</>
	);
}

export function Offers({ kwh, spent, link }: PanelProps) {
	const [chosen, choose] = useState(1);
	const list = offers(kwh, spent);
	const { name, cost, wallet, where, balance, done } = list[chosen];
	const left = balance - cost;
	return (
		<>
			<Words title="O que cabe no seu saldo?">Toque em um item da prateleira. O app diz se os seus pontos alcançam.</Words>
			<div className="driver-shelf" style={css({ '--at': chosen })}>
				<img src={picture('loja')} alt="Prateleira com uma xícara de café, um cupom de 20% e um estúdio em miniatura" loading="lazy" decoding="async" width="1500" height="545" />
				<Choice
					name="item"
					legend="Escolha um benefício"
					className="driver-prices"
					options={list.map((o, i) => ({
						key: o.short,
						checked: i === chosen,
						pick: () => choose(i),
						children: (
							<span>
								{o.short} <b>{o.cost} pontos</b>
							</span>
						),
					}))}
				/>
			</div>
			<p className="driver-verdict" role="status">
				<strong>{done ? 'Este vale já é seu.' : left >= 0 ? `Cabe. Sobram ${plural(left, 'ponto', 'pontos')}.` : `${left === -1 ? 'Falta' : 'Faltam'} ${plural(-left, 'ponto', 'pontos')}.`}</strong>
				<span>
					{done ? `Você destacou o café e ficou com ${plural(balance, 'ponto', 'pontos')} no ${wallet}.` : `${name} custa ${cost} dos seus ${balance} pontos ${wallet === example.network ? 'na' : 'no'} ${wallet}.`} {where}
				</span>
			</p>
			<div className="driver-actions">
				<Link className="city-button" to={link('beneficios')}>
					Escolher um benefício
				</Link>
				<HowItWorks title="Preço e estoque">
					<p>Cada benefício aceita um tipo de ponto. Confira o preço, o estoque e onde vale antes de resgatar.</p>
					<p>São exemplos. Cada loja e cada rede publica as suas ofertas.</p>
				</HowItWorks>
			</div>
		</>
	);
}

export {Garage,Awards,Ranking} from './previews';
