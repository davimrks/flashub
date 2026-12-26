import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Zap } from 'lucide-react';
import { animateMark, type MarkState } from './mark-loop';
import './login-energy.css';

/** The logo beside every access form. `state` follows the answer of the server and never holds it back. */
export function LoginEnergy({ state = 'idle' }: { state?: MarkState }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const flood = useRef<HTMLSpanElement>(null);
	const mark = useRef<ReturnType<typeof animateMark>>(undefined);
	const [paused, setPaused] = useState(false);
	useEffect(() => {
		mark.current = animateMark(canvas.current!);
		return () => mark.current?.stop();
	}, []);
	useEffect(() => {
		mark.current?.set(state);
		const { current: tile } = flood, { current: view } = canvas;
		if (state !== 'open' || !tile || !view || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		// The tile starts with the size and place of the drawn logo and grows until it covers the panel.
		const side = Math.min(view.clientWidth, view.clientHeight * 1.6) * 0.535;
		const panel = tile.parentElement!;
		tile.style.width = side + 'px';
		const cover = (Math.hypot(panel.clientWidth, panel.clientHeight) * 1.15) / side;
		const grow = tile.animate(
			[{ opacity: 1, transform: 'scale(.9)' }, { opacity: 1, transform: 'scale(' + cover + ')' }],
			{ duration: 550, delay: 260, easing: 'cubic-bezier(0.77, 0, 0.175, 1)', fill: 'forwards' },
		);
		return () => grow.cancel();
	}, [state]);
	const Control = paused ? Play : Pause;
	return (
		<div className="login-energy">
			<span className="login-flood" ref={flood} aria-hidden="true" />
			<canvas ref={canvas} width="960" height="600" aria-hidden="true" data-paused={paused} />
			<span className="brand-mark" aria-hidden="true">
				<Zap fill="currentColor" />
			</span>
			<button
				type="button"
				aria-label={paused ? 'Retomar animação' : 'Pausar animação'}
				onClick={() => setPaused(!paused)}
			>
				<Control size={16} />
			</button>
		</div>
	);
}
