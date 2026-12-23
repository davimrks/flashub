// The two silhouettes use the same Zap path as the Flashub wordmark (Lucide).
const bolt =
	'M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z';
const ink = '#12201d';
const smooth = (time: number, start: number, end: number) => {
	const x = Math.max(0, Math.min(1, (time - start) / (end - start)));
	return x * x * (3 - 2 * x);
};

function drawMark(ctx: CanvasRenderingContext2D, tile: boolean) {
	ctx.save();
	ctx.fillStyle = ink;
	if (tile) {
		ctx.beginPath();
		ctx.roundRect(-55, -55, 110, 110, 32);
		ctx.fill();
		ctx.globalCompositeOperation = 'destination-out';
	}
	const scale = tile ? 2.75 : 5;
	ctx.scale(scale, scale);
	ctx.translate(-12, -12);
	ctx.lineWidth = 1.6;
	ctx.strokeStyle = ink;
	const path = new Path2D(bolt);
	ctx.fill(path);
	ctx.stroke(path);
	ctx.restore();
}

function sample(tile: boolean) {
	const mask = document.createElement('canvas');
	mask.width = mask.height = 120;
	const ctx = mask.getContext('2d')!;
	ctx.translate(60, 60);
	drawMark(ctx, tile);
	const data = ctx.getImageData(0, 0, 120, 120).data;
	const points = [];
	for (let i = 0; i < 14400; i++) {
		if (data[i * 4 + 3] > 127) points.push({ x: (i % 120) - 60, y: Math.floor(i / 120) - 60 });
	}
	return points;
}

function makeCloud() {
	const source = sample(true),
		target = sample(false);
	return Array.from({ length: 3100 }, (_, i) => {
		const angle = i * 2.39996;
		const radius = 15 + (45 * (i % 37)) / 37;
		return {
			from: source[Math.floor((i * source.length) / 3100)],
			to: target[Math.floor((i * target.length) / 3100)],
			dx: Math.cos(angle) * radius,
			dy: Math.sin(angle) * radius,
		};
	});
}

// The mouth draws the base of the O. The pen carries on from its right endpoint.
function greeting(ctx: CanvasRenderingContext2D, t: number) {
	const grow = smooth(t, 5.68, 6.9);
	const curve = smooth(t, 7.52, 8.62);
	const wink = smooth(t, 6.74, 6.98) - smooth(t, 6.98, 7.28);
	const x = -46 * grow - 50 * curve;
	const y = 4 * grow + 4 * curve;
	ctx.strokeStyle = ctx.fillStyle = ink;
	ctx.lineWidth = 9;
	ctx.lineCap = ctx.lineJoin = 'round';
	const path = new Path2D();
	path.moveTo(x, y);
	path.bezierCurveTo(
		-24 * grow - 68 * curve,
		25 * grow + 25 * curve,
		24 * grow - 63 * curve,
		25 * grow + 25 * curve,
		46 * grow - 82 * curve,
		4 * grow - 14 * curve,
	);
	if (t >= 8.62) {
		path.bezierCurveTo(-36, -58, -100, -41, -96, 8);
		path.bezierCurveTo(-92, 50, -39, 50, -36, -10);
		path.bezierCurveTo(-31, 12, -6, 12, 6, -21);
		path.bezierCurveTo(17, -66, -15, -50, -15, 2);
		path.quadraticCurveTo(-13, 53, 24, 14);
		path.bezierCurveTo(28, -11, 62, -13, 66, 1);
		path.bezierCurveTo(66, 28, 27, 44, 24, 14);
		path.bezierCurveTo(28, -11, 62, -13, 66, 1);
		path.lineTo(66, 15);
		path.quadraticCurveTo(66, 44, 94, 20);
		// The first 108 units are the smile. Move faster over the two retraced arcs.
		const length =
			108 + 505 * smooth(t, 8.62, 11.38) + 108 * smooth(t, 9.39, 9.6) + 57 * smooth(t, 10.73, 10.88);
		ctx.setLineDash([length, 900]);
	}
	ctx.stroke(path);
	ctx.setLineDash([]);
	const eyes = smooth(t, 5.85, 6.94) * (1 - smooth(t, 7.5, 8.12));
	for (const side of [-1, 1]) {
		if (!eyes) break;
		ctx.save();
		ctx.translate(side * 17 * eyes + curve * 18, -15 * eyes);
		ctx.scale(eyes, eyes);
		ctx.beginPath();
		ctx.moveTo(0, 0);
		ctx.lineTo(side > 0 ? wink * 7 : 0, -2 + 2 * wink);
		ctx.stroke();
		ctx.restore();
	}
	const accent = smooth(t, 10.85, 11.32);
	if (accent) {
		ctx.beginPath();
		ctx.moveTo(45, -25);
		ctx.lineTo(45 + 17 * accent, -25 - 16 * accent);
		ctx.stroke();
	}
}
export function animateMark(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	let cloud: ReturnType<typeof makeCloud> | undefined;
	let elapsed = 0,
		last = 0,
		frame = 0;
	let visible = false;
	const draw = (time: number) => {
		ctx.setTransform(3.8, 0, 0, 3.8, 480, 300);
		ctx.clearRect(-127, -80, 254, 160);
		ctx.save();
		// Match the final scale and tangent to the beginning of the next cycle.
		const angle = (time * 2 * Math.PI) / 14;
		const scale = 1.23 + 0.035 * Math.sin(angle * 3);
		ctx.translate(0, 3 * Math.sin(angle * 4));
		ctx.scale(scale, scale);
		ctx.rotate(0.028 * Math.sin(angle * 3));
		if (time < 1.15) {
			drawMark(ctx, true);
		} else if (time < 4.5) {
			cloud ??= makeCloud();
			const p = smooth(time, 1.15, 4.5),
				wave = Math.sin(Math.PI * p);
			ctx.fillStyle = ink;
			// Blend only at the edges of the particle phase to avoid a pop when dots resolve.
			if (p < 0.12 || p > 0.88) {
				ctx.globalAlpha = 1 - smooth(Math.min(p, 1 - p), 0, 0.12);
				drawMark(ctx, p < 0.5);
			}
			ctx.globalAlpha = smooth(Math.min(p, 1 - p), 0, 0.1) * (1 - wave * 0.22);
			for (const { from, to, dx, dy } of cloud) {
				const x = (from.x + (to.x - from.x) * p + dx * wave) * (1 - 0.21 * wave);
				const y = (from.y + (to.y - from.y) * p + dy * wave * 0.36) * (1 - 0.32 * wave);
				ctx.fillRect(x, y, 1.95 - wave, 1.95 - wave);
			}
		} else if (time < 5.68) {
			const size = 1 - smooth(time, 4.5, 5.68);
			ctx.save();
			ctx.scale(size, size);
			drawMark(ctx, false);
			ctx.restore();
			ctx.fillStyle = ink;
			ctx.beginPath();
			ctx.arc(0, 0, 4.5 * (1 - size), 0, Math.PI * 2);
			ctx.fill();
		} else if (time < 12.96) {
			const size = 1 - smooth(time, 11.86, 12.96);
			ctx.save();
			const lettering = size * (1 - 0.08 * smooth(time, 7.52, 8.62));
			ctx.scale(lettering, lettering);
			greeting(ctx, time);
			ctx.restore();
			if (size < 0.65) {
				ctx.fillStyle = ink;
				ctx.beginPath();
				ctx.arc(0, 0, 4.5 * smooth(1 - size, 0.35, 1), 0, Math.PI * 2);
				ctx.fill();
			}
		} else {
			const size = smooth(time, 12.96, 14);
			ctx.fillStyle = ink;
			ctx.beginPath();
			ctx.arc(0, 0, 4.5 * (1 - size), 0, Math.PI * 2);
			ctx.fill();
			ctx.scale(size, size);
			drawMark(ctx, true);
		}
		ctx.restore();
	};
	function tick(now: number) {
		if (last) elapsed += Math.min(now - last, 80);
		last = now;
		draw((elapsed % 14000) / 1000);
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
