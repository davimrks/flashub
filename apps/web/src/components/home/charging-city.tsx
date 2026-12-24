import { Zap, Store, CarFront } from 'lucide-react';
import './charging-city.css';

const stops = [
	[170, 182],
	[416, 108],
	[554, 268],
	[800, 194],
	[1046, 268],
	[1184, 108],
	[1430, 182],
];
const routes = [
	'M-16 294L170 182L293 256L416 182V108L554 191V268L800 120L1046 268V191L1184 108V182L1307 256L1430 182L1616 294',
	'M-16 70L170 182L293 108H416M554 268L677 342L800 268V194L923 268L1046 194M1184 108H1307L1430 182L1616 70',
	'M416 108L539 34L800 194L1061 34L1184 108',
];
function Tower({ x, y, h }: { x: number; y: number; h: number }) {
	return (
		<g transform={`translate(${x} ${y - h})`} stroke="#497161" strokeWidth=".7">
			<path fill="#1a3933" d={`M-38 0L0 21v${h}L-38 ${h}Z`} />
			<path fill="#102824" d={`M38 0L0 21v${h}L38 ${h}Z`} />
			<path fill="#325749" d="M-38 0L0 -21L38 0L0 21Z" />
			<path fill="#21433b" d="M-20 0L0 -11L20 0L0 11Z" />
			{Array.from({ length: Math.floor(h / 12) }, (_, i) => (
				<path
					key={i}
					transform={`translate(0 ${i * 12 + 6})`}
					d="M-33 2L-5 18M5 18L33 2"
					strokeDasharray="5 4"
					strokeWidth="3"
					stroke={(x + i) % 5 === 0 ? '#bbd877' : '#427566'}
				/>
			))}
		</g>
	);
}
export function ChargingCity() {
	return (
		<div className="charging-city" aria-hidden="true">
			<svg viewBox="0 -42 1600 426" width="100%" fill="none">
				<defs>
					<pattern id="city-block" width="246" height="148" x="47" y="34" patternUnits="userSpaceOnUse">
						<path d="M0 0L246 148M246 0L0 148" stroke="#25463c" strokeWidth="10" />
						<path d="M0 0L246 148M246 0L0 148" stroke="#618073" strokeDasharray="5 10" />
					</pattern>
				</defs>
				<rect y="34" width="1600" height="360" fill="url(#city-block)" />
				{routes.map((d) => (
					<g key={d}>
						<path d={d} stroke="#0a1917" strokeWidth="15" />
						<path d={d} stroke="#659464" strokeWidth="2" />
						<path d={d} className="city-current" stroke="#d4ee88" strokeWidth="4" />
					</g>
				))}
				{[
					[56, 172, 118],
					[165, 100, 83],
					[329, 185, 66],
					[466, 269, 108],
					[678, 156, 93],
					[799, 91, 85],
					[928, 156, 72],
					[1108, 265, 132],
					[1266, 180, 98],
					[1440, 98, 70],
					[1540, 177, 115],
					[93, 345, 63],
					[290, 364, 104],
					[424, 345, 54],
					[797, 360, 44],
					[1100, 374, 63],
					[1320, 368, 82],
					[1515, 355, 112],
				].map(([x, y, h]) => (
					<Tower key={x} x={x} y={y} h={h} />
				))}
				{stops.map(([x, y], i) => (
					<g key={x} transform={`translate(${x} ${y})`}>
						<g className="city-stop">
							<circle r="24" stroke="#d4ee88" className="city-ping" style={{ animationDelay: -i * 0.7 + 's' }} />
							<rect width="40" height="40" x="-20" y="-20" rx="12" fill="#d4ee88" />
							{i === 2 ? (
								<CarFront x="-12" y="-12" color="#12201d" />
							) : i === 4 ? (
								<Store x="-12" y="-12" color="#12201d" />
							) : (
								<Zap x="-11" y="-11" size={22} strokeWidth={1.6} color="#12201d" fill="#12201d" />
							)}
						</g>
					</g>
				))}
			</svg>
		</div>
	);
}
