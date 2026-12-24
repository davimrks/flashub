import { useScrollDemo } from './use-scroll-demo';
import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, ArrowRight, MapPin } from 'lucide-react';

const chapters = [
	{
		label: 'Estações',
		title: 'Qual estação aparece na busca?',
		copy: 'Uma motorista procura CCS2 com pelo menos 60 kW. Alterne entre as unidades para ver como os dados do cadastro afetam o resultado no mapa.',
	},
	{
		label: 'Retorno',
		title: 'Quem ainda não voltou?',
		copy: 'Compare dois períodos após importar as recargas. Quem fez só uma visita é um público possível para uma campanha de retorno.',
	},
	{
		label: 'Fidelidade',
		title: 'Quanto falta para o cupom?',
		copy: 'Ajuste a taxa da sua rede. Veja em quantas visitas de 30 kWh a motorista consegue trocar 240 pontos por um cupom.',
	},
];

export function NetworkStory() {
	const [lab, chapter, select] = useScrollDemo(0, [0, 1, 2]);
	const [rate, change] = useState(2);
	const [unit, choose] = useState(0);
	const [days, period] = useState(30);
	const drivers = unit ? (days === 30 ? 80 : 180) : days === 30 ? 120 : 280;
	const returning = unit ? (days === 30 ? 24 : 81) : days === 30 ? 54 : 168;
	const station = unit ? 'Centro' : 'Alameda';
	const current = chapters[chapter];
	const [crm, segment, filter] = useScrollDemo(0, [0, 1]);
	return (
		<section className="network-spread" id="operadoras">
			<div className="story-width">
				<div className="network-pitch story-reveal">
					<p className="story-kicker">Flashub Business · para operadoras</p>
					<h2>
						Quantos motoristas <em>voltam à sua rede?</em>
					</h2>
					<p>
						Veja quais estações atraem novos motoristas e quem volta a carregar. Crie um programa com a sua marca para
						recompensar essas visitas.
					</p>
					<div ref={crm} className="crm">
						<p className="story-kicker">CRM · exemplo fictício / {station}</p>
						<div className="demo-options">
							{['Primeira visita', 'Recorrentes'].map((name, i) => (
								<button key={name} aria-pressed={segment === i} onClick={() => filter(i)}>
									{name}
								</button>
							))}
						</div>
						<div aria-live="polite">
							<strong>{segment ? returning : drivers - returning}</strong> motoristas em {days} dias
							<div className="cohort">
								{Array.from({ length: 40 }, (_, i) => (
									<i
										key={i}
										data-active={i < Math.round((40 * (segment ? returning : drivers - returning)) / drivers)}
									/>
								))}
							</div>
							<b>Campanha sugerida</b>
							<p>
								{segment
									? 'Ofereça um bônus na próxima visita a quem já voltou.'
									: 'Ofereça um cupom para a segunda recarga a quem veio uma vez.'}
							</p>
						</div>
						<small>
							O Copilot pode apoiar a análise quando os serviços de IA estão configurados. Este exemplo não usa IA nem
							envia campanhas.
						</small>
					</div>
					<Link className="flashub-primary" to="/cadastro-empresa">
						Cadastrar minha empresa <ArrowUpRight size={18} />
					</Link>
					<small>A equipe Flashub analisa o cadastro antes de liberar o painel.</small>
				</div>
				<div className="network-lab" ref={lab}>
					<p className="story-kicker">Painel da rede · Dados fictícios</p>
					<div className="demo-options">
						{chapters.map(({ label }, i) => (
							<button key={label} aria-pressed={chapter === i} onClick={() => select(i)}>
								{i + 1} · {label}
							</button>
						))}
					</div>
					<div className="network-controls">
						{['Alameda', 'Centro'].map((name, i) => (
							<button
								key={name}
								aria-pressed={unit === i}
								onClick={() => {
									select(chapter);
									choose(i);
								}}
							>
								<MapPin size={16} />
								{name}
							</button>
						))}
					</div>
					<div key={chapter} className="lab-panel">
						<h3>{current.title}</h3>
						<p>{current.copy}</p>
						{chapter === 0 ? (
							<div className="lab-sheet" aria-live="polite">
								<div className="match-demo">
									<span data-ok={!unit}>CCS2 {unit ? '×' : '✓'}</span>
									<span data-ok={!unit}>60+ kW {unit ? '×' : '✓'}</span>
								</div>
								<strong>{unit === 0 ? '120 kW' : '22 kW'}</strong>
								<div>{unit === 0 ? 'CCS2 · 24 horas · R$ 1,90/kWh' : 'Tipo 2 · 8h às 20h · R$ 1,40/kWh'}</div>
								<b className="lab-outcome">
									{unit
										? 'Fora da busca · Tipo 2 e apenas 22 kW. Aparece para quem procura Tipo 2 sem potência mínima.'
										: 'Alameda aparece no mapa · o conector é CCS2 e a potência supera 60 kW.'}
								</b>
							</div>
						) : chapter === 1 ? (
							<div className="lab-sheet">
								<div className="lab-row">
									<b>{station}</b>
									{[30, 90].map((n) => (
										<button
											key={n}
											aria-pressed={days === n}
											onClick={() => {
												select(chapter);
												period(n);
											}}
										>
											{n} dias
										</button>
									))}
								</div>
								<strong>{Math.round((100 * returning) / drivers)}%</strong>
								<meter min={0} max={drivers} value={returning} aria-label="Motoristas recorrentes" />
								<div>
									{returning} de {drivers} motoristas recarregaram mais de uma vez.
									<b className="lab-outcome">
										{drivers - returning} fizeram só uma visita. Experimente oferecer um cupom para a segunda recarga.
									</b>
								</div>
							</div>
						) : (
							<div className="lab-sheet">
								<label>
									{rate} {rate === 1 ? 'ponto' : 'pontos'} por kWh
									<input
										type="range"
										min={1}
										max={5}
										value={rate}
										onChange={(e) => {
											select(chapter);
											change(+e.target.value);
										}}
									/>
								</label>
								<div className="stamp-book">
									{Array.from({ length: Math.ceil(240 / (rate * 30)) }, (_, i) => (
										<span key={i}>{i === 0 ? '✓' : i + 1}</span>
									))}
								</div>
								<strong>{Math.ceil(240 / (rate * 30))} recargas</strong>
								<div>
									30 kWh × {rate} = {30 * rate} pontos por visita.
									<b className="lab-outcome">
										Depois do primeiro dia em {station}, faltam {240 - 30 * rate} pontos. O cupom usa o saldo desta
										rede.
									</b>
								</div>
							</div>
						)}
					</div>
					<button className="lab-next" onClick={() => select((chapter + 1) % 3)}>
						{['Ver quem voltou', 'Simular meu programa', 'Voltar às estações'][chapter]} <ArrowRight size={17} />
					</button>
				</div>
			</div>
		</section>
	);
}
