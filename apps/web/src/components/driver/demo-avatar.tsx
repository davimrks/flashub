const backgrounds = ['#cbdfab', '#a3d7e7', '#ecc58e', '#dcbee9', '#f4aea1', '#94d7c3'];
export function DemoAvatar({ name }: { name: string }) {
	const seed = Array.from(name).reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) >>> 0, 0);
	const hair = ['#302533', '#623d2d', '#211d23', '#8b5234'][seed % 4];
	const skin = ['#f3bd8a', '#bc7651', '#e9a374', '#915238'][Math.floor(seed / 5) % 4];
	const style = seed % 3;
	return (
		<svg viewBox="0 0 80 80" className="demo-avatar" aria-hidden="true">
			<rect width="80" height="80" fill={backgrounds[seed % 6]} />
			{style === 1 && <rect x="15" y="9" width="50" height="60" rx="24" fill={hair} />}
			<path d="M7 84Q12 57 40 57T73 84" fill={['#20483d', '#493675', '#154677'][style]} />
			<rect x="33" y="49" width="14" height="17" rx="6" fill={skin} />
			<path d="M21 30C7 26 16 46 23 44M59 30C73 26 64 46 57 44" fill={skin} />
			<rect x="20" y="12" width="40" height="46" rx="19" fill={skin} />
			<path
				fill={hair}
				d={
					[
						'M19 35Q6 5 39 7Q65 1 60 35L52 22Q31 29 24 22Z',
						'M18 35Q13 8 38 7Q65 5 62 38Q46 30 42 18Q36 29 18 35',
						'M18 34Q5 21 19 16Q20 4 33 8Q41 0 49 8Q68 7 60 33L52 22Q34 17 24 25Z',
					][style]
				}
			/>
			<g fill="#221c20">
				<ellipse cx="32" cy="35" rx="2.2" ry="3" />
				<ellipse cx="48" cy="35" rx="2.2" ry="3" />
			</g>
			{seed % 2 === 0 && (
				<g fill="none" stroke="#172728" strokeWidth="2">
					<circle cx="31" cy="35" r="7" />
					<circle cx="49" cy="35" r="7" />
					<path d="M38 35H42" />
				</g>
			)}
			<path d="M34 45Q40 52 46 45" stroke="#552e2b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
		</svg>
	);
}
