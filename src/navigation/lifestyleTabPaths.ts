import type { HabitCategoryId } from '@/src/domain/models/types';

export const LIFESTYLE_TABS = {
  home: '/(tabs)/camp',
  habits: '/(tabs)/habits',
  objectives: '/(tabs)/objectives',
  journal: '/(tabs)/journal',
  stats: '/(tabs)/stats',
} as const;

export function habitsCategoryHref(category: HabitCategoryId | string): string {
  return `/(tabs)/habits?category=${encodeURIComponent(category)}`;
}

export function objectivesHref(opts?: { instanceId?: string }): string {
  if (!opts?.instanceId) return LIFESTYLE_TABS.objectives;
  return `/(tabs)/objectives?instanceId=${encodeURIComponent(opts.instanceId)}`;
}