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

export type LifestyleHomeLayout = {
  sectionOrder: HomeSectionId[];
  hiddenSections: HomeSectionId[];
  shortcutIds: string[];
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
};

const VALID_SECTIONS = new Set<HomeSectionId>(DEFAULT_HOME_LAYOUT.sectionOrder);

function normalizeLayout(parsed: Partial<LifestyleHomeLayout>): LifestyleHomeLayout {
  const order = (parsed.sectionOrder ?? DEFAULT_HOME_LAYOUT.sectionOrder).filter((id): id is HomeSectionId =>
    VALID_SECTIONS.has(id as HomeSectionId),
  );
  const mergedOrder = [...order];
  for (const id of DEFAULT_HOME_LAYOUT.sectionOrder) {
    if (!mergedOrder.includes(id)) mergedOrder.push(id);
  }
  return {
    sectionOrder: mergedOrder,
    hiddenSections: (parsed.hiddenSections ?? []).filter((id): id is HomeSectionId =>
      VALID_SECTIONS.has(id as HomeSectionId),
    ),
    shortcutIds: parsed.shortcutIds?.length ? parsed.shortcutIds : DEFAULT_HOME_LAYOUT.shortcutIds,
  };
}

export async function loadHomeLayout(db: Db): Promise<LifestyleHomeLayout> {
  const raw = await settingsRepo.getSetting(db, LAYOUT_KEY);
  if (!raw) return DEFAULT_HOME_LAYOUT;
  try {
    return normalizeLayout(JSON.parse(raw) as LifestyleHomeLayout);
  } catch {
    return DEFAULT_HOME_LAYOUT;
  }
}

function layoutEquals(a: LifestyleHomeLayout, b: LifestyleHomeLayout): boolean {
  return (
    JSON.stringify(a.sectionOrder) === JSON.stringify(b.sectionOrder) &&
    JSON.stringify([...a.hiddenSections].sort()) === JSON.stringify([...b.hiddenSections].sort()) &&
    JSON.stringify(a.shortcutIds) === JSON.stringify(b.shortcutIds)
  );
}

export async function saveHomeLayout(db: Db, layout: LifestyleHomeLayout): Promise<void> {
  const normalized = normalizeLayout(layout);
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