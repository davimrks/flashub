import './reward-cards.css';

// Stable visual identity while a program has no registered brand color.
export function operatorColor(color: string | undefined, name: string) {
	if (color && /^#[a-f0-9]{6}$/i.test(color)) return color;
	if (/isofen/i.test(name)) return '#06b6d4';
	if (/yellot/i.test(name)) return '#7c3aed';
	const palette = ['#195888', '#156051', '#68469a', '#993f55', '#885015', '#3e508f', '#185d6d', '#92386a'];
	let hash = 0;
	for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return palette[hash % palette.length];
}

export function ink(hex: string) {
	const [r, g, b] = [1, 3, 5].map((offset) => {
		const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
		return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
	});
	return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? '#000' : '#fff';
}

export function CurrentLines() {
	return (
		<svg
			className="wallet-engraving"
			viewBox="0 0 320 300"
			aria-hidden="true"
			preserveAspectRatio="xMaxYMid slice"
		>
			{Array.from({ length: 29 }, (_, i) => (
				<path
					key={i}
					d={`M ${80 + i * 6} -20 C ${425 + i * 3} 70 ${-80 + i * 12} 196 ${240 + i * 6} 330`}
				/>
			))}
		</svg>
	);
}
