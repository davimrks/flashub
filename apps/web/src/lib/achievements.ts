import { BatteryCharging, Compass, Zap, type LucideIcon } from 'lucide-react';
import { evAction } from '@/lib/ev';

export type AchievementCategory = 'charges' | 'energy' | 'explorer';

export type AchievementEntry = {
	id: string;
	category: AchievementCategory;
	level: number;
	xp: number;
	threshold: number;
	name: string;
	description: string;
	points_reward: number;
	current: number;
	unlocked: boolean;
	unlocked_at: string;
};

export type NewAchievement = {
	id: string;
	name: string;
	category: string;
	points_reward: number;
};

export type AchievementStatus = {
  xp: { level: number; total: number; earned: number; required: number; bonus: number;
    energy: number; needsCharge: boolean; remaining: number };
	stats: { charges: number; kwh: number; stations: number };
	achievements: AchievementEntry[];
	newlyUnlocked: NewAchievement[];
	/** Unlocked and not shown yet. Older servers do not send it. */
	fresh?: string[];
	totalUnlocked: number;
	totalAvailable: number;
};

export const ACHIEVEMENT_CATEGORIES: Record<
	AchievementCategory,
	{ label: string; short: string; icon: LucideIcon; color: string; unit: string }
> = {
	charges: { label: 'Recargas confirmadas', short: 'Recargas', icon: Zap, color: '#f5a623', unit: 'recargas' },
	energy: { label: 'Energia Acumulada', short: 'Energia', icon: BatteryCharging, color: '#8caa28', unit: 'kWh' },
	explorer: { label: 'Explorador', short: 'Eletropostos', icon: Compass, color: '#3aa6d8', unit: 'eletropostos' },
};

export const CATEGORY_ORDER: AchievementCategory[] = ['charges', 'energy', 'explorer'];

/** Visual tier of a medal, derived from its level within the category. */
export function tierClass(level: number): string {
 return ['bronze','silver','gold','diamond','master','legendary'][Math.max(0,Math.min(5,level-1))];
}

export const TIER_LABEL:Record<string,string>={bronze:'Bronze',silver:'Prata',gold:'Ouro',diamond:'Diamante',master:'Mestre',legendary:'Lendário'};

export function formatStat(cat: AchievementCategory, value: number): string {
	if (cat === 'energy') return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value)} kWh`;
	return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 }).format(value)}`;
}

export function formatThreshold(cat: AchievementCategory, threshold: number): string {
	return formatStat(cat, threshold);
}

export async function fetchAchievements(): Promise<AchievementStatus> {
	return (await evAction('achievements_status')) as unknown as AchievementStatus;
}
