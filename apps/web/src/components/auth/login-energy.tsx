import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Zap } from 'lucide-react';
import { animateMark } from './mark-loop';
import './login-energy.css';

export function LoginEnergy() {
	const canvas = useRef<HTMLCanvasElement>(null);
	const [paused, setPaused] = useState(false);
	useEffect(() => animateMark(canvas.current!), []);
	const Control = paused ? Play : Pause;
	return (
		<div className="login-energy">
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
