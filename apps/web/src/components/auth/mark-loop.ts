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

/** The logo while the server answers: the bolt is empty and fills from the bottom, with a small wave. */
function drawCharge(ctx: CanvasRenderingContext2D, charge: number, time: number) {
	ctx.save();
	ctx.fillStyle = ink;
	ctx.beginPath();
	ctx.roundRect(-55, -55, 110, 110, 32);
	ctx.fill();
	ctx.scale(2.75, 2.75);
	ctx.translate(-12, -12);
	ctx.lineWidth = 1.6;
	const path = new Path2D(bolt);
	ctx.fillStyle = ctx.strokeStyle = '#41603a';
	ctx.fill(path);
	ctx.stroke(path);
	const top = 23.6 - 23.8 * charge,
		wave = charge < 1 ? 0.55 * Math.sin(time * 5) : 0;
	ctx.beginPath();
	ctx.moveTo(-2, 26);
	ctx.lineTo(-2, top + wave);
	ctx.quadraticCurveTo(12, top - 2 * wave, 26, top + wave);
	ctx.lineTo(26, 26);
	ctx.clip();
	ctx.fillStyle = ctx.strokeStyle = '#d4ee88';
	ctx.fill(path);
	ctx.stroke(path);
	ctx.restore();
}

/** `load` while the login is being checked, `open` when it worked, `fail` when it did not. */
export type MarkState = 'idle' | 'load' | 'open' | 'fail';

type Pen = CanvasRenderingContext2D;
type Point = { x: number; y: number };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cycle = 16;

function dot(ctx: Pen, x: number, y: number, r: number) {
	ctx.beginPath();
	ctx.arc(x, y, r, 0, 2 * Math.PI);
	ctx.fill();
}

// Roll the corners of the bolt onto a circle in contour order.
function rollingBolt() {
	const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	path.setAttribute('d', bolt);
	const length = path.getTotalLength();
	const contour = Array.from({ length: 160 }, (_, i) => {
		const v = path.getPointAtLength((length * i) / 160);
		const angle = 2.9 + (i * Math.PI) / 80;
		return { x: 5 * (v.x - 12), y: 5 * (v.y - 12), u: 3 * Math.cos(angle), v: 3 * Math.sin(angle) };
	});
	return (ctx: Pen, p: number) => {
		ctx.save();
		const swing = Math.sin(p * Math.PI);
		ctx.translate(-20 * p + 12 * swing, -15 * p - 6 * swing);
		ctx.rotate(p * 1.8);
		ctx.lineJoin = 'round';
		ctx.lineWidth = 8;
		ctx.beginPath();
		for (const a of contour) {
			const fold = p + (0.19 * swing * a.y) / 55;
			ctx.lineTo(mix(a.x, a.u, fold), mix(a.y, a.v, fold));
		}
		ctx.closePath();
		ctx.fill();
		ctx.stroke();
		ctx.restore();
	};
}
// The right eye becomes the pen. The other eye travels to the acute accent.
const script =
	'M-36 -10 C-36 -58 -100 -41 -96 8 C-92 50 -39 50 -36 -10 ' +
	'C-31 12 -6 12 6 -21 C17 -66 -15 -50 -15 2 Q-13 53 24 14 ' +
	'C28 -11 62 -13 66 1 C66 28 27 44 24 14 C28 -11 62 -13 66 1 L66 15 Q66 44 94 20';
function handwriting() {
	const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	path.setAttribute('d', script);
	const length = path.getTotalLength(),
		outline = new Path2D(script);
	return (ctx: Pen, t: number) => {
		ctx.save();
		const bend = smooth(t, 8.08, 9.4);
		const size = 1 - 0.08 * bend;
		ctx.scale(size, size);
		const split = smooth(t, 6, 6.56);
		const drop = smooth(t, 6.56, 7.02);
		const draw = smooth(t, 7.02, 7.7);
		const gather = smooth(t, 8.03, 8.62);
		const launch = smooth(t, 8.62, 9.4);
		const distance = length * smooth(t, 9.4, 12.13);
		const tip = path.getPointAtLength(distance);
		ctx.lineWidth = 9;
		ctx.lineJoin = ctx.lineCap = 'round';
		if (t < 8.62) {
			const jump = Math.sin(split * Math.PI);
			const radius = 7 - 2.5 * gather;
			dot(ctx, -20, -15, radius);
			dot(ctx, mix(-20 + 40 * split, -20, gather), -15 - 23 * jump - 13 * Math.sin(gather * Math.PI), radius);
			if (t >= 6.56) {
				const x = mix(20, 46, drop),
					y = mix(-15, 4, drop) - 9 * Math.sin(drop * Math.PI);
				const fraction = 1 - gather;
				const endX = mix(x, -20, gather),
					endY = mix(y, -15, gather);
				dot(ctx, endX, endY, 4.5);
				if (fraction > 0) {
					ctx.beginPath();
					ctx.moveTo(endX, endY);
					ctx.bezierCurveTo(
						endX - 22 * fraction,
						endY + 21 * fraction,
						endX - 70 * fraction,
						endY + 21 * fraction,
						endX - 92 * fraction,
						endY,
					);
					ctx.setLineDash([101 * draw, 1000]);
					ctx.stroke();
				}
			}
		} else {
			dot(ctx, mix(-20, tip.x, launch), mix(-15, tip.y, launch) - 14 * Math.sin(Math.PI * launch), 4.5);
			const accent = smooth(t, 12.06, 12.5);
			if (accent > 0) {
				ctx.beginPath();
				ctx.moveTo(45, -25);
				ctx.lineTo(45 + 17 * accent, -25 - 16 * accent);
				ctx.stroke();
			}
		}
		if (distance > 0) {
			ctx.setLineDash([distance, 1000]);
			ctx.stroke(outline);
		}
		ctx.restore();
	};
}

// Sample equal-sized sets in reading order so nearby grains stay together.
function grains(draw: (ctx: Pen) => void) {
	const mask = document.createElement('canvas');
	mask.width = 216;
	mask.height = 132;
	const ctx = mask.getContext('2d')!;
	ctx.translate(108, 66);
	ctx.fillStyle = ctx.strokeStyle = ink;
	draw(ctx);
	const image = ctx.getImageData(0, 0, 216, 132);
	const points: Point[] = [];
	for (let y = 0; y < 132; y++)
		for (let x = 0; x < 216; x++) {
			if (image.data[(216 * y + x) * 4 + 3] > 127) points.push({ x: x - 107.5, y: y - 65.5 });
		}
	// Match the horizontal order within equal-mass strips, including the counters of the letters.
	return Array.from({ length: 96 }, (_, i) =>
		points.slice((i * points.length) / 96, ((i + 1) * points.length) / 96).sort((a, b) => a.x - b.x),
	).flat();
}

function scatter(ctx: Pen, from: Point[], to: Point[], p: number, spread: number) {
	const count = Math.max(from.length, to.length);
	const wave = Math.sin(Math.PI * p);
	const side = spread ? 1.28 - 0.46 * wave : 1.28 + 0.8 * wave;
	for (let i = 0; i < count; i++) {
		const a = from[Math.floor((i * from.length) / count)];
		const b = to[Math.floor((i * to.length) / count)];
		const dx = ((i * 79 + i * i * 17) % 2003) / 1001 - 1,
			dy = ((i * 37 + i * i * 13) % 2011) / 1005 - 1;
		const x = mix(a.x, b.x, p) + dx * wave * spread;
		const y = mix(a.y, b.y, p) * (1 - wave * 0.3) + dy * wave * spread * 0.36;
		ctx.fillRect(x - side / 2, y - side / 2, side, side);
	}
}

function sequence() {
	const compress = rollingBolt();
	const write = handwriting();
	const logo = grains((c) => drawMark(c, true));
	const flash = grains((c) => compress(c, 0));
	const hello = grains((c) => write(c, 13));
	return (ctx: Pen, time: number) => {
		ctx.fillStyle = ctx.strokeStyle = ink;
		if (time < 1.1) drawMark(ctx, true);
		else if (time < 4.45) scatter(ctx, logo, flash, smooth(time, 1.1, 4.45), 47);
		else if (time < 6) compress(ctx, smooth(time, 4.45, 6));
		else if (time < 13.15) write(ctx, time);
		else scatter(ctx, hello, logo, smooth(time, 13.15, cycle), 0);
	};
}
export function animateMark(canvas: HTMLCanvasElement) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return { set: () => {}, stop: () => {} };
	const motion = matchMedia('(prefers-reduced-motion: reduce)');
	let render: ReturnType<typeof sequence> | undefined;
	let elapsed = 0,
		last = 0,
		frame = 0;
	let visible = false;
	// The loop never changes. Whatever is on screen gathers into the logo, and only then the bolt charges.
	let state: MarkState = 'idle',
		since = 0,
		resting = false,
		charge = 1,
		drained = 1,
		from: Point[] | null = null,
		whole: Point[] | null = null;
	const gather = 0.5;
	const draw = (time: number) => {
		ctx.setTransform(3.8, 0, 0, 3.8, 480, 300);
		ctx.clearRect(-127, -80, 254, 160);
		ctx.save();
		// Match the final scale and tangent to the beginning of the next cycle.
		const angle = (time * 2 * Math.PI) / cycle;
		const scale = 1.23 + 0.035 * Math.sin(angle * 3);
		ctx.translate(0, 3 * Math.sin(angle * 4));
		ctx.scale(scale, scale);
		ctx.rotate(0.028 * Math.sin(angle * 3));
		if (state !== 'idle') {
			ctx.fillStyle = ctx.strokeStyle = ink;
			if (state === 'load' && from && since < gather) scatter(ctx, from, whole!, smooth(since, 0, gather), 12);
			else {
				if (state === 'fail') ctx.translate(7 * Math.sin(since * 38) * Math.max(0, 1 - since / 0.4), 0);
				drawCharge(ctx, charge, since);
			}
		} else if (time === 0) drawMark(ctx, true);
		else {
			render ??= sequence();
			render(ctx, time);
		}
		ctx.restore();
	};
	function tick(now: number) {
		const passed = last ? Math.min(now - last, 80) : 0;
		last = now;
		if (state === 'idle') elapsed += passed;
		else {
			since += passed / 1000;
			// Never full before the answer: it slows down as it gets close.
			if (state === 'load') charge = since < gather && from ? 0 : 0.92 * (1 - Math.exp(-(since - (from ? gather : 0)) / 0.9));
			else if (state === 'open') {
				charge = Math.min(1, charge + passed / 260);
				if (resting && charge === 1) {
					state = 'idle';
					elapsed = 0;
				}
			}
			else {
				charge = since < 0.35 ? drained * (1 - since / 0.35) : Math.min(1, (since - 0.45) / 0.45);
				if (since > 0.95) {
					state = 'idle';
					elapsed = 0;
				}
				charge = Math.max(0, charge);
			}
		}
		draw((elapsed % (cycle * 1000)) / 1000);
		frame = requestAnimationFrame(tick);
	}
	function sync() {
		cancelAnimationFrame(frame);
		last = 0;
		if (visible && !document.hidden && !motion.matches && (canvas.dataset.paused !== 'true' || state !== 'idle'))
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
	function set(next: MarkState) {
		// Nothing to celebrate, as after sending an e-mail: the bolt fills and the loop goes on.
		resting = next === 'idle' && state === 'load';
		if (resting) next = 'open';
		else if (next === state) return;
		if (next === 'load') {
			const time = (elapsed % (cycle * 1000)) / 1000;
			// At rest it is the logo already, with nothing to gather.
			if (time < 1.1) from = null;
			else {
				render ??= sequence();
				const now = render;
				from = grains((c) => now(c, time));
				whole ??= grains((c) => drawMark(c, true));
			}
			charge = 0;
		}
		drained = charge;
		state = next;
		since = 0;
		if (next === 'idle') elapsed = 0;
		sync();
	}
	const stop = () => {
		cancelAnimationFrame(frame);
		observer.disconnect();
		pause.disconnect();
		motion.removeEventListener('change', sync);
		document.removeEventListener('visibilitychange', sync);
	};
	return { set, stop };
}
