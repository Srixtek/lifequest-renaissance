import type { Db } from '../../data/db/client';
import * as settingsRepo from '../../data/db/repositories/settingsRepo';

const LAYOUT_KEY = 'lifestyle_home_layout_v1';
const HOME_LAYOUT_FLAG = 'lifestyle_home_layout_custom';

export type HomeSectionId =
  | 'habits'
  | 'what_now'
  | 'chronos'
  | 'quick_actions'
  | 'priorities'
  | 'missions'
  | 'routines'
  | 'points_today'
  | 'achievements'
  | 'stats_summary'
  | 'shortcuts'
  | 'tools';

export const HOME_SECTION_LABELS: Record<HomeSectionId, string> = {
  habits: '7 habitudes',
  what_now: 'Que faire maintenant',
  chronos: 'Chronos actifs',
  quick_actions: 'Actions rapides',
  priorities: 'Objectifs personnels',
  missions: 'Missions quotidiennes',
  routines: 'Routines',
  points_today: 'Points du jour',
  achievements: 'Succès récents',
  stats_summary: 'Résumé statistique',
  shortcuts: 'Raccourcis',
  tools: 'Outils',
};

export type HomeDetailLevel = 'compact' | 'detailed';

export type LifestyleHomeLayout = {
  sectionOrder: HomeSectionId[];
  hiddenSections: HomeSectionId[];
  shortcutIds: string[];
  detailLevel: HomeDetailLevel;
};

export const DEFAULT_HOME_LAYOUT: LifestyleHomeLayout = {
  sectionOrder: [
    'chronos',
    'habits',
    'quick_actions',
    'priorities',
    'missions',
    'routines',
    'points_today',
    'shortcuts',
    'tools',
    'stats_summary',
    'achievements',
    'what_now',
  ],
  hiddenSections: ['tools', 'stats_summary', 'achievements', 'what_now'],
  shortcutIds: ['objectives', 'habits', 'breathing', 'stats', 'journal', 'challenges', 'routines'],
  detailLevel: 'detailed',
};

const VALID_SECTIONS = new Set<HomeSectionId>(DEFAULT_HOME_LAYOUT.sectionOrder);

export function normalizeHomeLayout(parsed: Partial<LifestyleHomeLayout>): LifestyleHomeLayout {
  const rawOrder = parsed.sectionOrder ?? DEFAULT_HOME_LAYOUT.sectionOrder;
  const order: HomeSectionId[] = [];
  for (const id of rawOrder) {
    if (!VALID_SECTIONS.has(id as HomeSectionId)) continue;
    if (!order.includes(id as HomeSectionId)) order.push(id as HomeSectionId);
  }
  for (const id of DEFAULT_HOME_LAYOUT.sectionOrder) {
    if (!order.includes(id)) order.push(id);
  }
  const hiddenRaw = parsed.hiddenSections ?? [];
  const hidden: HomeSectionId[] = [];
  for (const id of hiddenRaw) {
    if (VALID_SECTIONS.has(id as HomeSectionId) && !hidden.includes(id as HomeSectionId)) {
      hidden.push(id as HomeSectionId);
    }
  }
  const detailLevel: HomeDetailLevel =
    parsed.detailLevel === 'compact' || parsed.detailLevel === 'detailed'
      ? parsed.detailLevel
      : DEFAULT_HOME_LAYOUT.detailLevel;
  const shortcutIds = Array.isArray(parsed.shortcutIds)
    ? [...new Set(parsed.shortcutIds.filter((s) => typeof s === 'string' && s.length > 0))]
    : DEFAULT_HOME_LAYOUT.shortcutIds;
  return {
    sectionOrder: order,
    hiddenSections: hidden,
    shortcutIds,
    detailLevel,
  };
}

export async function loadHomeLayout(db: Db): Promise<LifestyleHomeLayout> {
  const raw = await settingsRepo.getSetting(db, LAYOUT_KEY);
  if (!raw) return DEFAULT_HOME_LAYOUT;
  try {
    return normalizeHomeLayout(JSON.parse(raw) as LifestyleHomeLayout);
  } catch {
    return DEFAULT_HOME_LAYOUT;
  }
}

function layoutEquals(a: LifestyleHomeLayout, b: LifestyleHomeLayout): boolean {
  return (
    JSON.stringify(a.sectionOrder) === JSON.stringify(b.sectionOrder) &&
    JSON.stringify([...a.hiddenSections].sort()) === JSON.stringify([...b.hiddenSections].sort()) &&
    JSON.stringify(a.shortcutIds) === JSON.stringify(b.shortcutIds) &&
    a.detailLevel === b.detailLevel
  );
}

export async function saveHomeLayout(db: Db, layout: LifestyleHomeLayout): Promise<void> {
  const normalized = normalizeHomeLayout(layout);
  await settingsRepo.setSetting(db, LAYOUT_KEY, JSON.stringify(normalized));
  if (!layoutEquals(normalized, DEFAULT_HOME_LAYOUT)) {
    await db.runAsync(
      `INSERT INTO story_flags (key, value) VALUES (?, '1') ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      HOME_LAYOUT_FLAG,
    );
  }
}

export async function resetHomeLayout(db: Db): Promise<LifestyleHomeLayout> {
  await settingsRepo.setSetting(db, LAYOUT_KEY, JSON.stringify(DEFAULT_HOME_LAYOUT));
  return DEFAULT_HOME_LAYOUT;
}