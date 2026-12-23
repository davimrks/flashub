// Coordinates are relative to the centre of a 480 × 300 design surface.
const lime = '#c2ef32';
const period = 10.8;
const smooth = (time: number, start: number, end: number) => {
	const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
	return x * x * (3 - 2 * x);
};

function stamp(ctx: CanvasRenderingContext2D) {
	ctx.fillStyle = lime;
	ctx.beginPath();
	ctx.roundRect(-54, -54, 108, 108, 32);
	ctx.fill();
	ctx.save();
	ctx.globalCompositeOperation = 'destination-out';
	ctx.lineJoin = 'round';
	ctx.lineWidth = 4;
	const bolt = new Path2D('M3 -32 L-26 3 H-1 L-5 32 L26 -3 H1 Z');
	ctx.fill(bolt);
	ctx.stroke(bolt);
	ctx.restore();
}

// Sample the actual opaque pixels once. Each grain keeps its own destination on a folding plane.
function grains() {
	const mask = document.createElement('canvas');
	mask.width = mask.height = 108;
	const ctx = mask.getContext('2d')!;
	ctx.translate(54, 54);
	stamp(ctx);
	const pixels = ctx.getImageData(0, 0, 108, 108).data;
	const dots = [];
	for (let i = 0; i < 108 * 108; i++) {
		if (pixels[4 * i + 3] < 128) continue;
		const side = i % 2 ? 1 : -1;
		// Concentrate a third of the grains on the silhouette so the fold reads at phone size.
		const edge = Math.random();
		const u = edge < 0.18 ? Math.round(Math.random()) : Math.random();
		const v = (edge >= 0.18 && edge < 0.36 ? Math.round(Math.random()) : Math.random()) - 0.5;
		dots.push({
			x: (i % 108) - 54,
			y: Math.floor(i / 108) - 54,
			foldX: side * (u * 96 - 6) + v * 4,
			foldY: v * (136 - u * 30) + side * 15 + (u - 0.5) * 40,
			dx: (Math.random() - 0.5) * 34,
			dy: (Math.random() - 0.5) * 34,
		});
	}
	return dots;
}

function guides(ctx: CanvasRenderingContext2D, t: number) {
	const open = smooth(t, 0.65, 1.45) - smooth(t, 1.9, 2.55);
	if (!open) return;
	ctx.save();
	ctx.strokeStyle = lime;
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
	const write = smooth(t, 7.45, 8.22);
	const wink = smooth(t, 6.85, 6.96) - smooth(t, 6.96, 7.1);
	ctx.strokeStyle = lime;
	ctx.lineWidth = 10;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	// The smile curves up to become the bottom of the handwritten O.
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
	ctx.save();
	ctx.globalAlpha *= 1 - write;
	for (const x of [-15, 15]) {
		ctx.beginPath();
		ctx.moveTo(x, -12);
		ctx.lineTo(x + (x > 0 ? 9 * wink : 0), -14 + 2 * wink);
		ctx.stroke();
	}
	ctx.restore();
	if (!write) return;
	const strokes = [
		'M-36 -10 C-36 -58 -100 -41 -96 8',
		'M-62 -12 C-55 18 -5 17 6 -21 C17 -66 -15 -50 -15 2 Q-13 53 24 14',
		'M66 1 C57 -22 19 -6 25 21 C31 43 64 28 66 1 L66 15 Q66 44 94 20',
		'M45 -25 L62 -41',
	];
	ctx.globalAlpha *= write;
	strokes.forEach((path, i) => {
		const start = 7.55 + i * 0.24;
		ctx.setLineDash([320, 320]);
		ctx.lineDashOffset = 320 * (1 - smooth(t, start, start + 0.48));
		ctx.stroke(new Path2D(path));
	});
}

export function animateMark(canvas: HTMLCanvasElement) {
	const context = canvas.getContext('2d');
	if (!context) return;
	const ctx = context;
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	let dots: ReturnType<typeof grains> | undefined;
	let elapsed = 0,
		last = 0,
		frame = 0;
	let visible = false;

	function draw(t: number) {
		ctx.setTransform(2, 0, 0, 2, 480, 300);
		ctx.clearRect(-240, -150, 480, 300);
		ctx.save();
		if (t < 2.5 || t >= 9.95) {
			guides(ctx, t);
			const bounce = smooth(t, 0.1, 0.52) - smooth(t, 0.52, 1);
			ctx.rotate(0.28 * bounce - 0.08 * (smooth(t, 0.7, 1) - smooth(t, 1, 1.32)));
			if (t >= 9.95) {
				const size = smooth(t, 9.95, 10.55) + 0.08 * (smooth(t, 10.28, 10.5) - smooth(t, 10.5, 10.78));
				ctx.scale(size, size);
			}
			stamp(ctx);
		} else if (t < 6.15) {
			dots ??= grains();
			const fold = smooth(t, 2.85, 3.85) - smooth(t, 4.08, 5.16);
			const spread = smooth(t, 2.5, 3.1) - smooth(t, 4.72, 5.48) - fold * 0.84;
			const collapse = smooth(t, 5.68, 6.15);
			ctx.fillStyle = lime;
			ctx.globalAlpha = (1 - 0.58 * spread - 0.34 * fold) * (1 - collapse);
			ctx.scale(1 - collapse, 1 - collapse);
			for (const p of dots) {
				ctx.fillRect(
					p.x + (p.foldX - p.x) * fold + p.dx * spread,
					p.y + (p.foldY - p.y) * fold + p.dy * spread,
					1.05,
					1.05,
				);
			}
		} else {
			const size = smooth(t, 6.15, 6.55) - smooth(t, 9.56, 9.95);
			ctx.scale(size, size);
			greet(ctx, t);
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
