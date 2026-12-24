import './wallet-deck.css';
import { useRef, useState, type HTMLAttributes } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function useWalletSwipe(count: number, move: (step: number) => void) {
	const gesture = useRef<{ x: number; y: number; pointer: number } | null>(null);
	const suppressTap = useRef(false);
	const [offset, setOffset] = useState(0);

	const handlers: HTMLAttributes<HTMLElement> = {
		onPointerDown: (e) => {
			if (!e.isPrimary || count < 2 || e.pointerType === 'mouse') return;
			suppressTap.current = false;
			gesture.current = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
		},
		onPointerMove: (e) => {
			const start = gesture.current;
			if (!start || e.pointerId !== start.pointer) return;
			const dx = e.clientX - start.x;
			const dy = e.clientY - start.y;
			if (!suppressTap.current) {
				if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
				if (Math.abs(dx) <= Math.abs(dy)) {
					gesture.current = null;
					return;
				}
				suppressTap.current = true;
				e.currentTarget.setPointerCapture(e.pointerId);
			}
			const limit = e.currentTarget.clientWidth * 0.52;
			setOffset(Math.min(limit, Math.max(-limit, dx)));
		},
		onPointerUp: (e) => {
			const start = gesture.current;
			if (!start || start.pointer !== e.pointerId) return;
			const dx = e.clientX - start.x;
			if (suppressTap.current && Math.abs(dx) >= Math.min(64, e.currentTarget.clientWidth * 0.17))
				move(dx < 0 ? 1 : -1);
			gesture.current = null;
			setOffset(0);
		},
		onPointerCancel: () => {
			gesture.current = null;
			setOffset(0);
		},
		onClickCapture: (e) => {
			if (suppressTap.current && e.detail > 0) {
				e.preventDefault();
				e.stopPropagation();
			}
			suppressTap.current = false;
		},
	};
	const transform = offset ? 'translateX(' + offset + 'px) rotate(' + offset / 42 + 'deg)' : undefined;
	return { handlers, offset, transform };
}

export function WalletDeckControls({ count, current, move }: { count: number; current: number; move: (step: number) => void }) {
	if (count < 2) return null;
	return (
		<div className="deck-controls">
			<button type="button" aria-label="Carteira anterior" onClick={() => move(-1)}><ChevronLeft size={19} /></button>
			<span>{current + 1}/{count}</span>
			<button type="button" aria-label="Próxima carteira" onClick={() => move(1)}><ChevronRight size={19} /></button>
		</div>
	);
}
