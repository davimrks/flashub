import { FLASHUB_MARK } from '@/constants/brand';

/**
 * Flashub brand mark — a volt-green flash inside a rounded tile, paired with
 * the "Flashub" wordmark. `dark` inverts the wordmark color for use on light
 * surfaces.
 */
export function Brand({ dark = false }: { dark?: boolean }) {
	return (
		<div className="brand" style={dark ? { color: 'var(--ink)' } : undefined}>
			<span className="brand-mark">
				<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
					<path fill="currentColor" d={FLASHUB_MARK} />
				</svg>
			</span>
			<span>
				Flash<span className="font-medium">ub</span>
				<span className="ml-1 inline-block h-1 w-1 rounded-full bg-primary" />
			</span>
		</div>
	);
}
