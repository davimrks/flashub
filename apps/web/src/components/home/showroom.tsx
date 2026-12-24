import { useEffect, useRef, useState } from 'react';
import { DriverPreview, paint } from './driver-preview';
import { Trophy } from 'lucide-react';

export function Showroom({ xp }: { xp: number }) {
	const [tone, setTone] = useState(1),
		[angle, rotate] = useState(-42),
		[accent, light] = useState(false);
	const [mode, set] = useState<'still' | 'loading' | 'ready' | 'failed'>('still');
	const host = useRef<HTMLDivElement>(null),
		draw = useRef<(n: number, c: string) => void>(undefined);
	const [bronze, award] = useState(false);
	const live = mode === 'loading' || mode === 'ready';
	useEffect(() => {
		if (!live) return;
		const controller = new AbortController();
		import('./car-stage')
			.then(({ mountCar }) => (host.current ? mountCar(host.current, controller.signal) : undefined))
			.then((fn) => {
				if (fn && !controller.signal.aborted) {
					draw.current = fn;
					set('ready');
				}
			})
			.catch(() => {
				if (!controller.signal.aborted) set('failed');
			});
		return () => {
			controller.abort();
			draw.current = undefined;
		};
	}, [live]);
	useEffect(() => {
		if (mode === 'ready') draw.current?.(angle, paint[tone]);
	}, [angle, tone, mode]);
	return (
		<section id="garagem" className="showroom">
			<div className="story-width bay">
				<div>
					<p className="story-kicker">Flashub Garage · demonstração</p>
					<h2>
						Seu carro.
						<br />
						<em>Seu espaço.</em>
					</h2>
					<p>
						Experimente uma pintura e mude a iluminação. Na sua conta, use pontos Flashub para personalizar a garagem e
						exiba suas conquistas.
					</p>
					<div className="milestone">
						<Trophy size={21} /> Nível {bronze ? 2 : 1} · {bronze ? xp + 500 : xp} XP no total
						<progress aria-label="Progresso no nível" value={bronze ? 250 : xp} max={bronze ? 250 : 200} />
						<button aria-pressed={bronze} onClick={() => award(!bronze)}>
							{bronze ? 'Remover medalha simulada' : 'Simular conquista de bronze · +500 XP'}
						</button>
						<small>
							{bronze
								? 'Com uma única recarga, você chega ao nível 2. O XP excedente fica guardado até a próxima recarga confirmada.'
								: 'O primeiro avanço exige 200 XP e uma recarga confirmada. Experimente o bônus de uma conquista.'}
						</small>
					</div>
				</div>
				<div className="show-floor" data-warm={accent} data-live={mode === 'ready'}>
					<div
						ref={host}
						className="rotor"
						role="img"
						aria-label="GWM Ora 03 em 3D"
						onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
						onPointerMove={(e) => {
							if (e.currentTarget.hasPointerCapture(e.pointerId))
								rotate((n) => ((n + Math.round(e.movementX) + 540) % 360) - 180);
						}}
					/>
					<DriverPreview tab="perfil" tone={tone} setTone={setTone} />
					{mode === 'ready' && (
						<label>
							Girar veículo
							<input
								aria-label="Girar veículo"
								type="range"
								min="-180"
								max="180"
								value={angle}
								onChange={(e) => rotate(+e.target.value)}
							/>
						</label>
					)}
					<div className="lab-row">
						<button disabled={mode === 'loading'} onClick={() => set(live ? 'still' : 'loading')}>
							{mode === 'ready' ? 'Usar ilustração' : mode === 'loading' ? 'Carregando…' : 'Ver Ora 03 em 3D'}
						</button>
						<button aria-pressed={accent} onClick={() => light(!accent)}>
							Luz âmbar
						</button>
					</div>
					{mode === 'failed' && <p role="status">3D indisponível. Continue pela ilustração.</p>}
					<small>
						Prévia de cores ilustrativas ·{' '}
						<a href="https://sketchfab.com/3d-models/gwm-ora-good-cat-03-es11-97956f36470c4ec4aa5a85164d2e22f3">
							Ora 03 por Nieve5677
						</a>{' '}
						· <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · pintura adaptada
					</small>
				</div>
			</div>
		</section>
	);
}
