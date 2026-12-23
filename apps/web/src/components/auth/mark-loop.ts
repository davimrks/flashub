// Coordinates are relative to the centre of a 480 × 300 design surface.
const lime = '#d4ee88';
const period = 10.8;
const smooth = (time: number, start: number, end: number) => {
	const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
	return x * x * (3 - 2 * x);
};

const ink = '#12201d';
// Zap geometry from lucide-react, shared with the Flashub wordmark.
const bolt =
	'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z';
function stamp(ctx: CanvasRenderingContext2D, inverted: boolean) {
	ctx.fillStyle = inverted ? ink : '#f8ffe3';
	ctx.beginPath();
	ctx.roundRect(-54, -54, 108, 108, 32);
	ctx.fill();
	ctx.save();
	ctx.scale(2.75, 2.75);
	ctx.translate(-12, -12);
	ctx.lineWidth = 1.6;
	ctx.strokeStyle = ctx.fillStyle = inverted ? lime : ink;
	const shape = new Path2D(bolt);
	ctx.fill(shape);
	ctx.stroke(shape);
	ctx.restore();
}

// Turn a page around its vertical spine. The stationary halves keep their original perspective.
function flip(ctx: CanvasRenderingContext2D, progress: number, reverse: boolean) {
	const angle = progress * Math.PI;
	const width = Math.cos(angle);
	function half(right: boolean, inverted: boolean) {
		ctx.save();
		ctx.beginPath();
		ctx.rect(right ? 0 : -55, -55, 55, 110);
		ctx.clip();
		stamp(ctx, inverted);
		ctx.restore();
	}
	half(false, reverse);
	half(true, !reverse);
	ctx.save();
	ctx.scale(Math.abs(width), 1 + 0.14 * Math.sin(angle));
	ctx.shadowColor = '#08171255';
	ctx.shadowBlur = 12 * Math.sin(angle);
	half(width >= 0, width >= 0 ? reverse : !reverse);
	ctx.restore();
}

function guides(ctx: CanvasRenderingContext2D, t: number) {
	const open = smooth(t, 0.65, 1.45) - smooth(t, 1.9, 2.55);
	if (!open) return;
	ctx.save();
	const wash = ctx.createRadialGradient(0, 0, 46, 0, 0, 87);
	wash.addColorStop(0, ink);
	wash.addColorStop(1, 'transparent');
	ctx.strokeStyle = wash;
	ctx.globalAlpha = 0.22 * open;
	ctx.lineWidth = 0.6;
	for (const a of [0, Math.PI / 2, -0.87]) {
		ctx.save();
		ctx.rotate(a);
		for (const offset of [-54, -32, 0, 32, 54]) {
			ctx.beginPath();
			ctx.moveTo(-280 * open, offset);
			ctx.lineTo(280 * open, offset);
			ctx.stroke();
		}
		ctx.restore();
	}
	ctx.beginPath();
	ctx.arc(0, 0, 54, 0, Math.PI * 2);
	ctx.stroke();
	ctx.restore();
}

function greet(ctx: CanvasRenderingContext2D, t: number) {
	const write = smooth(t, 5.96, 6.65);
	const wink = smooth(t, 5.22, 5.32) - smooth(t, 5.32, 5.5);
	ctx.strokeStyle = ink;
	ctx.lineWidth = 9;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	// Keep the smile on the canvas as its right endpoint becomes the pen for the word.
	ctx.beginPath();
	ctx.moveTo(-43 - 53 * write, 4 + 4 * write);
	ctx.bezierCurveTo(
		-24 - 68 * write,
		22 + 28 * write,
		24 - 63 * write,
		22 + 28 * write,
		43 - 79 * write,
		4 - 14 * write,
	);
	ctx.stroke();
	for (const x of [-15, 15]) {
		const close = smooth(t, 5.94, 6.33);
		if (close === 1) break;
		ctx.save();
		ctx.translate(x + write * 30, -12 + close * 20);
		ctx.scale(1 - close, 1 - close);
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(x > 0 ? 9 * wink : 0, -2 + 2 * wink);
		ctx.stroke();
		ctx.restore();
	}
	if (t < 6.65) return;
	const letters = new Path2D(
		'M-36 -10 C-36 -58 -100 -41 -96 8 C-93 34 -36 60 -36 -10 C-31 12 -6 12 6 -21 C17 -66 -15 -50 -15 2 Q-13 53 24 14 C28 -11 62 -13 66 1 C66 28 27 44 24 14 C28 -11 62 -13 66 1 L66 15 Q66 44 94 20',
	);
	ctx.setLineDash([650, 650]);
	ctx.lineDashOffset = 650 * (1 - smooth(t, 6.65, 8.62));
	ctx.stroke(letters);
	ctx.setLineDash([]);
	if (t > 8.28) {
		const accent = smooth(t, 8.28, 8.55);
		ctx.beginPath();
		ctx.moveTo(45, -25);
		ctx.lineTo(45 + 17 * accent, -25 - 16 * accent);
		ctx.stroke();
	}
}

export function animateMark(canvas: HTMLCanvasElement) {
	const context = canvas.getContext('2d');
	if (!context) return;
	const ctx = context;
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	let elapsed = 0,
		last = 0,
		frame = 0;
	let visible = false;

	function draw(t: number) {
		ctx.setTransform(2, 0, 0, 2, 480, 300);
		ctx.clearRect(-240, -150, 480, 300);
		ctx.save();
		ctx.scale(1.9, 1.9);
		if (t < 2.5) {
			guides(ctx, t);
			ctx.rotate(0.26 * (smooth(t, 0.1, 0.52) - smooth(t, 0.52, 1)));
			stamp(ctx, true);
		} else if (t < 3.22) {
			flip(ctx, smooth(t, 2.5, 3.22), true);
		} else if (t < 4.46) {
			const size = 1 - smooth(t, 3.96, 4.46);
			ctx.scale(size, size);
			stamp(ctx, false);
		} else if (t < 9.55) {
			const size = smooth(t, 4.46, 4.9) - smooth(t, 9.15, 9.55);
			ctx.scale(size, size);
			greet(ctx, t);
		} else {
			const size = smooth(t, 9.55, 9.95);
			ctx.scale(size, size);
			flip(ctx, smooth(t, 9.95, 10.65), false);
		}
		ctx.restore();
	}
	function tick(now: number) {
		if (last) elapsed += Math.min(now - last, 80);
		last = now;
		draw((elapsed / 1000) % period);
		frame = requestAnimationFrame(tick);
	}
	function sync() {
		cancelAnimationFrame(frame);
		last = 0;
		if (visible && !document.hidden && !motion.matches && canvas.dataset.paused !== 'true')
			frame = requestAnimationFrame(tick);
	}
	const observer = new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		sync();
	});
	observer.observe(canvas);
	const pause = new MutationObserver(sync);
	pause.observe(canvas, { attributes: true, attributeFilter: ['data-paused'] });
	motion.addEventListener('change', sync);
	document.addEventListener('visibilitychange', sync);
	draw(0);
	return () => {
		cancelAnimationFrame(frame);
		observer.disconnect();
		pause.disconnect();
		motion.removeEventListener('change', sync);
		document.removeEventListener('visibilitychange', sync);
	};
}
