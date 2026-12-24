import { useId, type ReactNode } from 'react';

/** Rules and limits, one tap away. The browser handles focus, Esc and tapping outside. */
export function HowItWorks({ title, children }: { title: string; children: ReactNode }) {
	const id = useId();
	return (
		<>
			<button type="button" className="city-more" popoverTarget={id}>
				Como funciona
			</button>
			<div id={id} popover="auto" className="city-note" role="note" aria-label={title}>
				<h3>{title}</h3>
				{children}
				<button type="button" className="city-button" popoverTarget={id} popoverTargetAction="hide">
					Fechar
				</button>
			</div>
		</>
	);
}
