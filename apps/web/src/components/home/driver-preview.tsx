import { useScrollDemo } from './use-scroll-demo';
import { paints } from '@/lib/vehicle-colors';
import { Trophy, Check } from 'lucide-react';
import './driver-preview.css';

const visits = [12, 26, 15, 22, 32, 25, 36];
const palette = paints['BYD Dolphin'].colors;
export const paint = Object.values(palette);
const colors = Object.keys(palette);

export function DriverPreview({
	tab,
	tone = 1,
	setTone = () => {},
}: {
	tab: string;
	tone?: number;
	setTone?: (n: number) => void;
}) {
	const [bars, visit, setVisit] = useScrollDemo(6, [0, 1, 2, 3, 4, 5, 6]);
	const [podium, hybrid, setHybrid] = useScrollDemo(false, [false, true, false]);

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
					<div ref={bars} className="sample-bars">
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
					<div ref={podium} className="preview-podium">
						{(hybrid
							? [
									['Caio', 78],
									['Bia', 92],
									['Ivo', 51],
								]
							: [
									['Você', 168],
									['Ana', 210],
									['Leo', 145],
								]
						).map(([name, kwh], i) => (
							<div key={name}>
								<b>{name}</b>
								<span>{kwh} kWh</span>
								<strong>{[2, 1, 3][i]}º</strong>
							</div>
						))}
					</div>
					<span>
						<Trophy size={17} /> {hybrid ? 'Comparação · categoria híbrida' : 'Você entrou no pódio dos elétricos'}
					</span>
				</>
			) : (
				<>
					<b>BYD Dolphin GS · {colors[tone]}</b>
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
						Escolha a cor
					</div>
				</>
			)}
		</div>
	);
}
