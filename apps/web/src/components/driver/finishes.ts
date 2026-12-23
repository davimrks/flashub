export const finishes = {
	studio: ['', '', 'Sem textura'],
	panels: ['concrete_floor_02', 'concrete_panels', 'Concreto polido e painéis'],
	loft: ['slate_floor', 'dark_wooden_planks', 'Ardósia e madeira escura'],
	gallery: ['marble_tiles', 'dark_wooden_planks', 'Mármore e madeira escura'],
	factory: ['concrete_floor_02', 'brick_wall_003', 'Concreto e tijolo aparente'],
} as const;
export const gates = { wood: 'dark_wooden_planks', stone: 'slate_floor', cement: 'concrete_panels' };
export function gateMap(id: string) {
	return Object.hasOwn(gates, id) ? gates[id as keyof typeof gates] : '';
}
export function finish(design: string) {
	return Object.hasOwn(finishes, design) ? finishes[design as keyof typeof finishes] : finishes.studio;
}
export function surfaceUrl(name: string, channel = 'base') {
	return '/garage-materials/' + name + '-' + channel + '.webp';
}
