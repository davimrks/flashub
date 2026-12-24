import { useEffect, useRef, useState } from 'react';

// Manual choices always take precedence over the guided tour.
export function useScrollDemo<T>(initial: T, steps: readonly T[]) {
	const ref = useRef<HTMLDivElement>(null);
	const [value, set] = useState(initial);
	const manual = useRef(false);
	const sequence = useRef(steps);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const reduced = matchMedia('(prefers-reduced-motion: reduce)');
		let frame = 0;
		const update = () => {
			frame = 0;
			if (manual.current || reduced.matches) return;
			const { top, height } = el.getBoundingClientRect();
			if (top > innerHeight || top + height < 0) return;
			const progress = (innerHeight * 0.85 - top) / (innerHeight * 0.58 + height * 0.32);
			const list = sequence.current;
			set(list[Math.max(0, Math.min(list.length - 1, Math.floor(progress * list.length)))]);
		};
		function schedule() {
			if (!manual.current && !frame) frame = requestAnimationFrame(update);
		}
		schedule();
		window.addEventListener('scroll', schedule, { passive: true });
		window.addEventListener('resize', schedule);
		return () => {
			window.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
			cancelAnimationFrame(frame);
		};
	}, []);
	return [
		ref,
		value,
		(choice: T) => {
			manual.current = true;
			set(choice);
		},
	] as const;
}
