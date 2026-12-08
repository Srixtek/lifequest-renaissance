import type { Db } from '../../data/db/client';
import * as settingsRepo from '../../data/db/repositories/settingsRepo';

const LAYOUT_KEY = 'lifestyle_home_layout_v1';

export type HomeSectionId =
  | 'habits'
  | 'what_now'
  | 'chronos'
  | 'priorities'
  | 'missions'
  | 'shortcuts'
  | 'tools';

export type LifestyleHomeLayout = {
  sectionOrder: HomeSectionId[];
  hiddenSections: HomeSectionId[];
  shortcutIds: string[];
};

export const DEFAULT_HOME_LAYOUT: LifestyleHomeLayout = {
  sectionOrder: ['habits', 'what_now', 'chronos', 'priorities', 'missions', 'shortcuts', 'tools'],
  hiddenSections: [],
  shortcutIds: ['objectives', 'habits', 'breathing', 'stats', 'journal', 'challenges'],
};

export async function loadHomeLayout(db: Db): Promise<LifestyleHomeLayout> {
  const raw = await settingsRepo.getSetting(db, LAYOUT_KEY);
  if (!raw) return DEFAULT_HOME_LAYOUT;
  try {
    const parsed = JSON.parse(raw) as LifestyleHomeLayout;
    return {
      sectionOrder: parsed.sectionOrder?.length ? parsed.sectionOrder : DEFAULT_HOME_LAYOUT.sectionOrder,
      hiddenSections: parsed.hiddenSections ?? [],
      shortcutIds: parsed.shortcutIds?.length ? parsed.shortcutIds : DEFAULT_HOME_LAYOUT.shortcutIds,
    };
  } catch {
    return DEFAULT_HOME_LAYOUT;
  }
}

export async function saveHomeLayout(db: Db, layout: LifestyleHomeLayout): Promise<void> {
  await settingsRepo.setSetting(db, LAYOUT_KEY, JSON.stringify(layout));
}