import { Zap } from 'lucide-react';

/**
 * Flashub brand mark — a volt-green flash inside a rounded tile, paired with
 * the "Flashub" wordmark. `dark` inverts the wordmark color for use on light
 * surfaces. `plain` is the wordmark of the public page.
 */
export function Brand({ dark = false, animated = false, plain = false }: { dark?: boolean; animated?: boolean; plain?: boolean }) {
	return (
		<div className="brand" style={dark ? { color: 'var(--ink)' } : undefined}>
			<span className="brand-mark" data-loop={animated || undefined}>
				<Zap size={20} fill="currentColor" strokeWidth={1.6} />
			</span>
			{plain ? (
				<span>
					Flash<span className="font-medium">ub</span>
					<span className="ml-1 inline-block h-1 w-1 rounded-full bg-primary" />
				</span>
			) : (
				<span>
					Flas<em>hub.</em>
				</span>
			)}
		</div>
	);
}
