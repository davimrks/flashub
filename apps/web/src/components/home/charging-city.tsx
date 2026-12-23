import { Zap } from 'lucide-react';
import './charging-city.css';

// Static geometry keeps the illustration identical across SSR and hydration.
const towers = [
	[4, 500, 82, 140],
	[100, 476, 94, 194],
	[204, 486, 62, 98],
	[278, 520, 76, 260],
	[347, 542, 85, 144],
	[436, 562, 52, 72],
	[496, 584, 99, 136],
	[584, 601, 53, 62],
	[1065, 589, 60, 95],
	[1140, 547, 96, 146],
	[1232, 524, 68, 85],
	[1300, 507, 92, 247],
	[1402, 480, 70, 130],
	[1474, 471, 86, 200],
	[1557, 488, 68, 113],
];
const routes = [
	'M-40 515 L124 597 Q151 610 178 597 L310 531 Q331 520 359 534 L627 668 Q657 683 687 668 L921 551 Q944 539 972 553 L1162 648 Q1187 661 1212 648 L1615 447',
	'M44 701 L226 610 Q245 600 276 615 L420 687 M890 694 L1094 592 Q1121 578 1146 590 L1354 694 M1309 600 L1485 512 Q1501 504 1517 512 L1640 574',
];
function Tower({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
	const half = width / 2,
		roof = width / 4;
	return (
		<g transform={`translate(${x} ${y - height})`} stroke="#315046" strokeWidth="1" strokeLinejoin="round">
			<path fill="#18342d" d={`M0 0 l${half} ${roof} v${height} l${-half} ${-roof}Z`} />
			<path fill="#10221f" d={`M0 0 l${-half} ${roof} v${height} l${half} ${-roof}Z`} />
			<path fill="#28493d" d={`M0 0 l${half} ${roof} -${half} ${roof} -${half} -${roof}Z`} />
			<g transform={`translate(0 ${roof * 2})`}>
				{[-1, 1].map((side) => (
					<g key={side} transform={`scale(${side},1) skewY(-26.565)`}>
						<rect
							x={3}
							width={half - 5}
							height={height - 3}
							fill={side === 1 ? '#122a25' : '#0b1b19'}
							stroke="none"
						/>
						<rect x={4} y={4} width={half - 7} height={height - 12} fill="url(#hub-windows)" stroke="none" />
					</g>
				))}
			</g>
		</g>
	);
}
export function ChargingCity() {
	return (
		<div className="charging-city" aria-hidden="true">
			<svg viewBox="0 0 1600 680" fill="none">
				<defs>
					<pattern id="hub-windows" width="32" height="42" patternUnits="userSpaceOnUse">
						<path
							stroke="#335648"
							strokeWidth="3"
							strokeDasharray="4 4"
							d="M0 4H32M0 12H32M0 20H32M0 28H32M0 36H32"
						/>
						<path stroke="#93b87e" strokeWidth="3" d="M0 12h4M16 20h4M8 36h4" />
					</pattern>
					<pattern id="hub-streets" width="160" height="80" patternUnits="userSpaceOnUse">
						<path stroke="#29423b" d="M0 0L160 80M160 0L0 80" />
					</pattern>
					<linearGradient id="hub-haze" x2="0" y2="1">
						<stop stopColor="#0a1212" stopOpacity="0" />
						<stop offset="1" stopColor="#224439" />
					</linearGradient>
				</defs>
				<path d="M0 230H1600V680H0Z" fill="url(#hub-haze)" />
				<g fill="#10251f" stroke="#335247">
					{Array.from({ length: 68 }, (_, i) => {
						const h = 40 + ((i * 37) % 125);
						return <rect key={i} x={i * 24} y={495 - h} width={18 + (i % 13)} height={h} />;
					})}
				</g>
				<path d="M0 448H1600V680H0Z" fill="#0c1d1b" />
				<path d="M0 448H1600V680H0Z" fill="url(#hub-streets)" />
				{towers.map(([x, y, width, height]) => (
					<Tower key={x} x={x} y={y} width={width} height={height} />
				))}
				{routes.map((d) => (
					<g key={d}>
						<path d={d} stroke="#699169" strokeWidth="2" />
						<path d={d} className="city-current" stroke="#d4ee88" strokeLinecap="round" strokeWidth="3" />
					</g>
				))}
				{[
					[144, 603],
					[332, 525],
					[603, 656],
					[1056, 595],
					[1190, 653],
					[1450, 529],
				].map(([x, y], i) => (
					<g key={x} transform={`translate(${x} ${y})`}>
						<ellipse
							rx="22"
							ry="10"
							stroke="#d4ee88"
							className="city-ping"
							style={{ animationDelay: -i * 0.78 + 's' }}
						/>
						<ellipse rx="6" ry="3" fill="#d4ee88" />
						<path d="M0 0V-28" stroke="#d4ee88" />
						<g className="city-beacon" style={{ animationDelay: -i * 0.81 + 's' }}>
							<rect x="-18" y="-62" width="36" height="36" rx="11" fill="#d4ee88" />
							<Zap x="-11" y="-55" size={22} color="#12201d" fill="currentColor" />
						</g>
					</g>
				))}
			</svg>
		</div>
	);
}
