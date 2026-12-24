import { BenefitDemo, WalletDemo } from './discover';
import { useState, useEffect, useRef } from 'react';
import { Trophy, Check } from 'lucide-react';
import './driver-preview.css';

const visits = [12, 26, 15, 22, 32, 25, 36];
const paint = ['#f3f6e8', '#72b6cf', '#df6270'];
const colors = ['Branco', 'Azul', 'Vermelho'];

export function DriverPreview({ tab }: { tab: string }) {
	const [visit, setVisit] = useState(2);
	const [hybrid, setHybrid] = useState(false);
	const [tone, setTone] = useState(1);
	const [energy, setEnergy] = useState(24),
		[earned, award] = useState(false);
	const [guided, guide] = useState(false);
	const manual = useRef(false);
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const el = host.current;
		if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.intersectionRatio < 0.6 || manual.current) return;
				guide(true);
				setHybrid(true);
				setTone(0);
				setEnergy(36);
				award(true);
				setVisit(6);
				observer.disconnect();
			},
			{ threshold: 0.6 },
		);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);
	return (
		<div
			onPointerDownCapture={() => {
				manual.current = true;
			}}
			onKeyDownCapture={() => {
				manual.current = true;
			}}
			ref={host}
			className="driver-sample"
		>
			<small>Demonstração · dados fictícios</small>
			{tab === 'programas' ? (
				<WalletDemo wallet={!guided} energy={energy} onEnergy={setEnergy} />
			) : tab === 'beneficios' ? (
				<BenefitDemo offer={guided ? 2 : 0} energy={energy} />
			) : tab === 'conquistas' ? (
				<>
					<Trophy size={48} />
					<strong>{earned ? 'Bronze conquistado' : 'Conquista de bronze'}</strong>
					<progress aria-label="Experiência demonstrativa" value={earned ? 600 : 100} max={650} />
					<span>{earned ? '600 XP · +500 XP pela conquista' : '100 XP antes da conquista'}</span>
					<button onClick={() => award(!earned)}>{earned ? 'Ver antes da conquista' : 'Simular conquista'}</button>
				</>
			) : tab === 'inicio' ? (
				<>
					<div aria-live="polite">
						<strong>{visits[visit]} kWh</strong> {visit + 1} de maio ·{' '}
						{(visits[visit] * 1.9).toLocaleString('pt-BR', {
							style: 'currency',
							currency: 'BRL',
						})}
					</div>
					<div className="sample-bars">
						{visits.map((energy, i) => (
							<button
								key={i}
								aria-label={i + 1 + ' de maio, ' + energy + ' kWh'}
								aria-pressed={visit === i}
								onClick={() => setVisit(i)}
							>
								<span
									style={{
										height: (energy / 36) * 100 + '%',
									}}
								/>
							</button>
						))}
					</div>
					Toque nas barras para comparar os gastos a R$ 1,90/kWh.
				</>
			) : tab === 'rankings' ? (
				<>
					<div className="lab-row">
						{['100% elétrico', 'Híbrido'].map((name, i) => (
							<button key={name} onClick={() => setHybrid(!!i)} aria-pressed={hybrid === !!i}>
								{name}
							</button>
						))}
					</div>
					<div className="guide-podium" key={String(hybrid)} aria-live="polite">
						{(hybrid ? ['Bia · 92', 'Caio · 78', 'Ivo · 51'] : ['Ana · 210', 'Você · 168', 'Leo · 145']).map(
							(row, i) => (
								<div className="sample-rank" key={row}>
									<b>{i + 1}º</b>
									{row} kWh
								</div>
							),
						)}
					</div>
					<span>
						<Trophy size={17} />{' '}
						{hybrid ? 'Comparação · categoria híbrida' : 'Você passou de 3º para 2º entre os elétricos'}
					</span>
				</>
			) : (
				<>
					<svg viewBox="0 0 360 135" role="img" aria-label={'Carro ilustrativo em ' + colors[tone]}>
						<path d="M4 122H356M5 119L109 15H251L355 119M0 60H360" fill="none" stroke="#415850" />
						<g fill="#060e0c">
							<rect x="76" y="86" width="34" height="41" rx="8" />
							<rect x="250" y="86" width="34" height="41" rx="8" />
						</g>
						<g className="sample-body" style={{ fill: paint[tone], transition: 'fill .35s' }}>
							<path d="M74 110V78Q75 65 96 55L119 20Q124 12 180 12T241 20L264 55Q285 65 286 78V110Q280 120 180 120T74 110" />
						</g>
						<path fill="#213532" d="M104 55L125 23Q180 16 235 23L256 55Z M99 112L111 96H249L261 112Z" />
						<path stroke="#fff" strokeWidth="5" fill="none" d="M82 73L122 81H238L278 73" />
						<path stroke="#14201d" strokeWidth="3" d="M123 81H237" />
					</svg>
					<div className="sample-paint">
						{colors.map((name, i) => (
							<button
								key={name}
								aria-label={name}
								aria-pressed={i === tone}
								onClick={() => setTone(i)}
								style={{ background: paint[i] }}
							>
								{i === tone && <Check size={16} />}
							</button>
						))}{' '}
						Experimente uma cor
					</div>
				</>
			)}
		</div>
	);
}
