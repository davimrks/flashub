import { useState } from 'react';
import { Trophy, Check } from 'lucide-react';
import './driver-preview.css';

const visits = [12, 26, 15, 22, 32, 25, 36];
export const paint = ['#f3f6e8', '#72b6cf', '#df6270'];
const colors = ['Branco', 'Azul', 'Vermelho'];

export function DriverPreview({
	tab,
	tone = 1,
	setTone = () => {},
}: {
	tab: string;
	tone?: number;
	setTone?: (n: number) => void;
}) {
	const [visit, setVisit] = useState(6);
	const [hybrid, setHybrid] = useState(false);

	return (
		<div className="driver-sample">
			<small>Exemplo ilustrativo</small>
			{tab === 'inicio' ? (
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
								onFocus={() => setVisit(i)}
								onMouseEnter={() => setVisit(i)}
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
					<div key={String(hybrid)} aria-live="polite">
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
						<Trophy size={17} /> {hybrid ? 'Comparação · categoria híbrida' : 'Você entrou no pódio dos elétricos'}
					</span>
				</>
			) : (
				<>
					<img
						className="ora-still"
						loading="lazy"
						src={'/flashub-ora-' + tone + '.webp'}
						alt={'GWM Ora 03 · ' + colors[tone]}
					/>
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
