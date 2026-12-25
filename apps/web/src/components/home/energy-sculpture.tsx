import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { boltPath } from './city/bolt-path';

/** kWh for each millisecond of holding: the whole battery takes less than five seconds. */
const PACE = 0.022;

export function EnergySculpture({ energy, onEnergy, onHold }: { energy: number; onEnergy: (n: number) => void; onHold: (held: boolean) => void }) {
	const [held, setHeld] = useState(false);
	const run = useRef(0);
	const now = useRef(energy);
	useEffect(() => {
		now.current = energy;
	}, [energy]);
	useEffect(() => () => cancelAnimationFrame(run.current), []);

	const change = (value: number) => {
		const next = Math.min(100, Math.max(1, value));
		now.current = next;
		onEnergy(next);
	};
	const stop = () => {
		cancelAnimationFrame(run.current);
		run.current = 0;
		setHeld(false);
		onHold(false);
	};
	const start = () => {
		if (run.current) return;
		setHeld(true);
		onHold(true);
		// A full bolt starts over.
		let level = now.current >= 100 ? 1 : now.current + 1;
		change(Math.floor(level));
		let last = performance.now();
		const tick = (time: number) => {
			level = Math.min(100, level + (time - last) * PACE);
			last = time;
			if (Math.floor(level) !== now.current) change(Math.floor(level));
			if (level < 100) run.current = requestAnimationFrame(tick);
			else stop();
		};
		run.current = requestAnimationFrame(tick);
	};

	return (
		<div className="energy-object">
			<button
				type="button"
				className="bolt-hold"
				data-held={held || undefined}
				aria-describedby="bolt-level"
				onPointerDown={(e) => {
					if (e.button) return;
					e.currentTarget.setPointerCapture(e.pointerId);
					start();
				}}
				onPointerUp={stop}
				onPointerCancel={stop}
				onLostPointerCapture={stop}
				onBlur={stop}
				onContextMenu={(e) => e.preventDefault()}
				onKeyDown={(e) => {
					if (e.key !== ' ' && e.key !== 'Enter') return;
					e.preventDefault();
					start();
				}}
				onKeyUp={stop}
			>
				<svg viewBox="0 0 520 410" fill="none" aria-hidden="true">
					<defs>
						<linearGradient id="glass-edge" x2="1" y2="1">
							<stop stopColor="#132f25" />
							<stop offset=".34" stopColor="#5b8850" />
							<stop offset=".5" stopColor="#f8ffce" />
							<stop offset=".72" stopColor="#253f26" />
							<stop offset="1" stopColor="#8cb042" />
						</linearGradient>
						<linearGradient id="glass-face" x2=".8" y2="1">
							<stop stopColor="#193b29" />
							<stop offset=".48" stopColor="#0d211f" />
							<stop offset="1" stopColor="#4c7734" />
						</linearGradient>
						<path
							id="flash-edge"
							d={boltPath}
						/>
						<clipPath id="flash-shape">
							<use href="#flash-edge" />
						</clipPath>
						<linearGradient id="flash-charge" gradientUnits="userSpaceOnUse" x1="0" y1="376" x2="0" y2="16">
							<stop stopColor="#7fae3d" />
							<stop offset="1" stopColor="#e2f7a0" />
						</linearGradient>
					</defs>
					<g className="glass-bolt">
						{Array.from({ length: 36 }, (_, i) => (
							<use
								href="#flash-edge"
								key={i}
								transform={`translate(${(35 - i) * 2.4} ${(35 - i) * 0.58})`}
								fill="#24422d"
								stroke="url(#glass-edge)"
								strokeWidth="1.7"
							/>
						))}
						<use href="#flash-edge" fill="url(#glass-face)" stroke="#e6ffab" strokeWidth="2" />
						<g clipPath="url(#flash-shape)">
							<rect x="40" y={376 - energy * 3.6} width="345" height={energy * 3.6} fill="url(#flash-charge)" />
							<rect x="40" y={376 - energy * 3.6} width="345" height="4" fill="#f8ffd9" />
						</g>
						<use href="#flash-edge" className="bolt-trace" stroke="#fff" strokeWidth="3" />
					</g>
				</svg>
				<span>Segure o raio para recarregar</span>
			</button>
			<div className="charge-dial">
				<div className="charge-steps" role="group" aria-label="Ajustar a recarga de um em um kWh">
					<button type="button" aria-label="Menos 1 kWh" disabled={energy <= 1} onClick={() => change(energy - 1)}>
						<Minus size={18} />
					</button>
					<strong id="bolt-level">{energy} kWh</strong>
					<button type="button" aria-label="Mais 1 kWh" disabled={energy >= 100} onClick={() => change(energy + 1)}>
						<Plus size={18} />
					</button>
				</div>
				<output aria-live={held ? 'off' : 'polite'}>
					{energy} {energy === 1 ? 'ponto' : 'pontos'} no Flashub Rewards
				</output>
				<small>
					kWh é a medida da energia que entra na bateria. Exemplo com 1 ponto por kWh. Cada programa define a própria
					regra.
				</small>
			</div>
		</div>
	);
}
