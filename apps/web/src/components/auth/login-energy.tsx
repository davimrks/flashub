import { useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Brand } from '@/components/brand';
import './login-energy.css';

const blocks = Array.from({ length: 25 }, (_, i) => {
	const row = Math.floor(i / 5);
	const col = i % 5;
	return { x: 320 + (col - row) * 66, y: 84 + (col + row) * 32, h: 14 + ((i * 37) % 60) };
});

function Network() {
	return (
		<g className="electric-city">
			{blocks.map(({ x, y, h }) => (
				<g key={x + '-' + y} transform={`translate(${x} ${y})`}>
					<path d="M-61 0 0-29 61 0 0 29Z" fill="#142e30" stroke="#35605e" />
					<g transform={`translate(-12 ${-h})`}>
						<path d={`M-22 0 0 11 22 0v${h}l-22 11-22-11Z`} fill="#08181e" stroke="#427071" />
						<path d="M-22 0 0-11 22 0 0 11Z" fill="#345357" />
						<path d={`M0 11v${h}`} stroke="#568581" />
						{Array.from({ length: Math.floor(h / 9) }, (_, j) => (
							<path
								key={j}
								d={`M3 ${16 + j * 9}l15-7`}
								stroke={j % 3 ? '#26515a' : '#98d8bb'}
								strokeDasharray="4 2"
							/>
						))}
					</g>
				</g>
			))}
			<g className="electric-grid">
				{blocks.map(({ x, y }, i) => (
					<g key={i} transform={`translate(${x + 32} ${y})`}>
						<path
							d={`M0 0 ${i % 5 === 4 ? '' : 'l66 32'} M0 0 ${i >= 20 ? '' : 'l-66 32'}`}
							stroke="currentColor"
							strokeDasharray="9 4"
						/>
						<circle r="8" fill="currentColor" opacity=".22" />
						<circle r="4" fill="currentColor" />
					</g>
				))}
			</g>
		</g>
	);
}

export function LoginEnergy() {
	const [take, replay] = useState(0);
	const [paused, pause] = useState(false);
	const [done, finish] = useState(false);
	function toggle() {
		if (done) {
			replay(take + 1);
			finish(false);
		} else pause(!paused);
	}
	const Control = done ? RotateCcw : paused ? Play : Pause;
	return (
		<div className="login-energy" data-paused={paused}>
			<div key={take} className="electric-film" aria-hidden="true">
				<div className="electric-word">
					<Brand />
				</div>
				<svg viewBox="0 0 640 408" fill="none">
					<defs>
						<linearGradient id="bodywork" x2="0" y2="1">
							<stop stopColor="#c9e5da" />
							<stop offset=".32" stopColor="#314e50" />
							<stop offset=".64" stopColor="#0d1c20" />
							<stop offset="1" stopColor="#52726b" />
						</linearGradient>
					</defs>
					<Network />
					<g className="electric-car" stroke="#bbd6ca" strokeWidth="2">
						<path
							fill="url(#bodywork)"
							d="M151 256 159 193 220 179Q324 92 436 178L540 199Q572 208 576 253L555 264H174Z"
						/>
						<path fill="#07171a" d="M245 178Q332 112 423 179L336 177 328 144 327 177Z" />
						<path d="M163 207h50m277 1 66 9M292 251h121" stroke="currentColor" strokeWidth="5" />
						{[235, 490].map((x) => (
							<g key={x} transform={`translate(${x} 253)`}>
								<circle r="42" fill="#071112" />
								<circle r="29" strokeWidth="5" />
								{[0, 72, 144, 216, 288].map((a) => (
									<path key={a} transform={`rotate(${a})`} d="M0 0 10-26" strokeWidth="6" />
								))}
							</g>
						))}
					</g>
					<g className="electric-port" stroke="currentColor" strokeWidth="3">
						<rect x="54" y="110" width="69" height="184" rx="12" fill="#112326" />
						<path fill="currentColor" d="M99 133 76 161H89L80 183 104 153H90Z" />
						<path
							className="electric-cable"
							d="M92 209C92 365 167 334 176 224"
							strokeDasharray="12 5"
							strokeWidth="5"
						/>
					</g>
				</svg>
				<div className="electric-caption" onAnimationEnd={event => { if (event.target === event.currentTarget) finish(true); }}>
					Simulação · <span className="live-count">25</span> pontos disponíveis
					<br />
					Economia de R$ 8 · Cashback de 2% · Prioridade
				</div>
			</div>
			<button
				type="button"
				onClick={toggle}
				aria-label={(done ? 'Repetir' : paused ? 'Retomar' : 'Pausar') + ' animação da rede'}
			>
				<Control size={17} />
			</button>
		</div>
	);
}
