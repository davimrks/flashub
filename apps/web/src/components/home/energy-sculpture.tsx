export function EnergySculpture({ energy, onEnergy }: { energy: number; onEnergy: (n: number) => void }) {
	return (
		<div className="energy-object">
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
						d="M258 20Q271 10 268 30L239 152L357 146Q385 146 365 169L163 371Q148 384 153 362L190 234L68 240Q44 240 58 220Z"
					/>
				</defs>
				<g className="glass-bolt">
					{Array.from({ length: 36 }, (_, i) => (
						<use
							href="#flash-edge"
							key={i}
							transform={`translate(${(35 - i) * (1.9 + energy * 0.017)} ${(35 - i) * 0.58})`}
							fill="#24422d"
							stroke="url(#glass-edge)"
							strokeWidth="1.7"
						/>
					))}
					<use href="#flash-edge" fill="url(#glass-face)" stroke="#e6ffab" strokeWidth="2" />
					<use href="#flash-edge" className="bolt-trace" stroke="#fff" strokeWidth="3" />
				</g>
			</svg>
			<label className="charge-dial">
				<span>Simule uma recarga</span>
				<strong>{energy} kWh</strong>
				<input
					type="range"
					min="1"
					max="100"
					value={energy}
					onChange={(e) => onEnergy(+e.target.value)}
					aria-label="Simular energia em kWh"
				/>
				<output>
					{energy} {energy === 1 ? 'ponto' : 'pontos'} no Flashub Rewards
				</output>
				<small>
					kWh é a medida da energia que entra na bateria. Exemplo com 1 ponto por kWh. Cada programa define a própria
					regra.
				</small>
			</label>
		</div>
	);
}
