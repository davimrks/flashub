import { CarFront, Citrus, Coffee, Croissant, Cross, ShoppingBasket, Store, UtensilsCrossed } from 'lucide-react';
import type { ShopKind } from '@/lib/benefits';

const icons: Record<ShopKind, typeof Store> = {
	cafe: Coffee,
	bakery: Croissant,
	juice: Citrus,
	wash: CarFront,
	food: UtensilsCrossed,
	pharmacy: Cross,
	market: ShoppingBasket,
	store: Store,
};

/** Stands in for the shop logo, which the registration does not have yet. */
export function ShopIcon({ kind, size = 18 }: { kind: ShopKind; size?: number }) {
	const Icon = icons[kind];
	return <Icon size={size} strokeWidth={2} aria-hidden="true" />;
}
