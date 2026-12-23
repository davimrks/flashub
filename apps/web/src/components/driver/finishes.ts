export const finishes = {
	studio: ['concrete_floor_02', 'concrete_panels', 'Concreto polido e painéis'],
	loft: ['slate_floor', 'dark_wooden_planks', 'Ardósia e madeira escura'],
	gallery: ['marble_tiles', 'dark_wooden_planks', 'Mármore e madeira escura'],
	factory: ['concrete_floor_02', 'brick_wall_003', 'Concreto e tijolo aparente'],
} as const;
export function finish(design: string) {
	return Object.hasOwn(finishes, design) ? finishes[design as keyof typeof finishes] : finishes.studio;
}
export function surfaceUrl(name: string, channel = 'base') {
	return '/garage-materials/' + name + '-' + channel + '.webp';
}
