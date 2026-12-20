import { Zap } from 'lucide-react';

/**
 * FlashMob brand mark — a volt-green flash inside a rounded tile, paired with
 * the "FlashMob" wordmark. `dark` inverts the wordmark color for use on light
 * surfaces.
 */
export function Brand({ dark = false }: { dark?: boolean }) {
	return (
		<div className="brand" style={dark ? { color: 'var(--ink)' } : undefined}>
			<span className="brand-mark">
				<Zap size={20} fill="currentColor" strokeWidth={1.6} />
			</span>
			<span>
				Flash<span className="font-medium">Mob</span>
				<span className="ml-1 inline-block h-1 w-1 rounded-full bg-primary" />
			</span>
		</div>
	);
}
