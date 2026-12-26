import './driver-nav.css';
import { useLayoutEffect, useRef } from 'react';
import { driverNavigation } from '@/data/navigation';

/** The sections of the driver's area. The light slides from the last one to the one just opened. */
export function DriverNav({ tab, onTab }: { tab: string; onTab: (id: string) => void }) {
	const nav = useRef<HTMLElement>(null);
	const light = useRef<HTMLSpanElement>(null);
	useLayoutEffect(() => {
		const bar = nav.current!, lit = light.current!;
		const place = () => {
			const open = bar.querySelector<HTMLElement>('.selected');
			// Until it is measured, and outside the sections, the button lights itself.
			if (!open) { delete bar.dataset.ready; return; }
			lit.style.width = open.offsetWidth + 'px';
			lit.style.transform = `translateX(${open.offsetLeft}px)`;
			if (bar.dataset.ready) return;
			void lit.offsetWidth;
			bar.dataset.ready = '1';
		};
		place();
		const watch = new ResizeObserver(place);
		watch.observe(bar);
		return () => watch.disconnect();
	}, [tab]);
	return (
		<nav ref={nav} className="driver-nav on-dark" aria-label="Navegação do motorista">
			<span ref={light} aria-hidden="true" />
			{driverNavigation.map((n) => (
				<button key={n.id} className={tab === n.id ? 'selected' : undefined} aria-current={tab === n.id ? 'page' : undefined} onClick={() => onTab(n.id)}>
					<n.icon size={22} strokeWidth={1.9} aria-hidden="true" />
					{n.label}
				</button>
			))}
		</nav>
	);
}
