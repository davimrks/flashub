import { useState } from 'react';
import { Zap } from 'lucide-react';
import './login-energy.css';

export function LoginEnergy({ compact = false }: { compact?: boolean }) {
	const [bright, setBright] = useState(false);
	return (
		<button
			type="button"
			className={compact ? 'login-energy login-energy-compact' : 'login-energy'}
			aria-label="Iluminar a marca Flashub"
			aria-pressed={bright}
			onClick={() => setBright(!bright)}
			onPointerMove={(event) => {
				if (event.pointerType === 'touch') return;
				const box = event.currentTarget.getBoundingClientRect();
				event.currentTarget.style.setProperty(
					'--energy-x',
					((event.clientX - box.left) / box.width) * 100 + '%',
				);
				event.currentTarget.style.setProperty(
					'--energy-y',
					((event.clientY - box.top) / box.height) * 100 + '%',
				);
			}}
			onPointerLeave={(event) => {
				event.currentTarget.style.removeProperty('--energy-x');
				event.currentTarget.style.removeProperty('--energy-y');
			}}
		>
			<span className="energy-grid" aria-hidden="true" />
			<span className="energy-orbit energy-orbit-outer" aria-hidden="true" />
			<span className="energy-orbit energy-orbit-inner" aria-hidden="true" />
			<span className="energy-tile" aria-hidden="true">
				<Zap fill="currentColor" strokeWidth={1.6} />
			</span>
		</button>
	);
}
