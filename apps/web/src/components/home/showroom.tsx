import { useEffect, useRef, useState } from 'react';
import { DriverPreview, paint } from './driver-preview';
import { Trophy } from 'lucide-react';

export function Showroom({ xp }: { xp: number }) {
	const [tone, setTone] = useState(1),
		[angle, rotate] = useState(-32);
	const [mode, set] = useState<'still' | 'loading' | 'ready' | 'failed'>('still');
	const host = useRef<HTMLDivElement>(null),
		draw = useRef<(n: number, c: string) => void>(undefined);
	const [bronze, award] = useState(false);
	useEffect(() => {
		const el = host.current;
		if (!el) return;
		const io = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					set('loading');
					io.disconnect();
				}
			},
			{ rootMargin: '360px' },
		);
		io.observe(el);
		return () => io.disconnect();
	}, []);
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
						Experimente uma pintura e gire o carro. Na sua conta, use pontos Flashub para personalizar a garagem e exiba
						suas conquistas.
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
				<div className="show-floor" data-live={mode === 'ready'}>
					<div
						ref={host}
						className="rotor"
						role="img"
						aria-label="BYD Dolphin em 3D"
						onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
						onPointerMove={(e) => {
							if (e.pointerType === 'mouse' && !e.buttons) {
								const rect = e.currentTarget.getBoundingClientRect();
								rotate(Math.round(360 * ((e.clientX - rect.left) / rect.width - 0.5)));
							} else if (e.currentTarget.hasPointerCapture(e.pointerId))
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
					{mode === 'failed' && <p role="status">Prévia 3D indisponível neste navegador.</p>}
					<small>
						Cores do GS · modelo de referência ·{' '}
						<a href="https://sketchfab.com/3d-models/2024-byd-dolphin-premium-long-range-8d30880667524cf3abb9e3e66c5299b5">
							Dolphin Premium por Nazh Design
						</a>{' '}
						· <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · pintura adaptada
					</small>
				</div>
			</div>
		</section>
	);
}
