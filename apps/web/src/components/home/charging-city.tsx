import { Zap } from 'lucide-react';
import './charging-city.css';

const stops = [
	[145, 282],
	[255, 122],
	[460, 122],
	[180, 503],
	[455, 588],
	[790, 588],
	[1180, 588],
	[1400, 460],
	[1455, 172],
	[1250, 90],
	[1030, 90],
];
const routes = [
	'M-50 282H145L255 122H460L602 -20',
	'M145 282V418L180 503H370L455 588H1180L1308 460H1400L1650 460',
	'M1400 460V277L1455 172H1600',
	'M1455 172H1332L1250 90H1030L920 -20',
	'M180 503L-20 703 M790 588L910 708',
];
export function ChargingCity() {
	return (
		<div className="charging-city" aria-hidden="true">
			<svg viewBox="0 0 1600 680" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" fill="none">
				<defs>
					<pattern
						id="city-block"
						width="172"
						height="124"
						patternUnits="userSpaceOnUse"
						patternTransform="rotate(-23)"
					>
						<rect width="172" height="124" fill="#233933" />
						<path d="M4 4H78V66H4Z M83 4H168V66H83Z M4 71H115V120H4Z M120 71H168V120H120Z" fill="#102320" />
						<path
							stroke="#1a322d"
							strokeWidth="12"
							d="M18 54V18H65M41 54V40H68 M98 55V18H119V55 M135 17H155V53H135 M14 87H102 M14 104H72 M133 85H156V107H133"
						/>
					</pattern>
				</defs>
				<rect width="1600" height="680" fill="url(#city-block)" />
				<path d="M-20 96Q350 400 660 180T1180 220T1650 340" stroke="#132f34" strokeWidth="40" />
				{routes.map((d) => (
					<g key={d}>
						<path d={d} stroke="#0a1917" strokeWidth="15" />
						<path d={d} stroke="#659464" strokeWidth="2" />
						<path d={d} className="city-current" stroke="#d4ee88" strokeWidth="4" />
					</g>
				))}
				{stops.map(([x, y], i) => (
					<g key={x} transform={`translate(${x} ${y})`}>
						<g className="city-stop">
							<circle
								r="24"
								stroke="#d4ee88"
								className="city-ping"
								style={{ animationDelay: -i * 0.7 + 's' }}
							/>
							<rect width="40" height="40" x="-20" y="-20" rx="12" fill="#d4ee88" />
							<Zap x="-11" y="-11" size={22} strokeWidth={1.6} color="#12201d" fill="#12201d" />
						</g>
					</g>
				))}
			</svg>
		</div>
	);
}
