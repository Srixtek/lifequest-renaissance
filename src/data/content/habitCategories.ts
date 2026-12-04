import type { GoalDefinition, HabitCategoryId } from '../../domain/models/types';
import type { EloriaIconId } from '../../design-system/gameIconRegistry';

export interface HabitCategoryDef {
  id: HabitCategoryId;
  label: string;
  /** Icône Lucide (affichage UI). */
  iconId: EloriaIconId;
  /** Symbole lisible sans la couleur. */
  symbol: string;
  color: string;
  /** Phrase courte affichée quand la catégorie n'a aucun objectif actif. */
  emptyHint: string;
}

/** Grille « 7 habitudes » partagée accueil / quêtes / preview. */
export const DAILY_HABIT_NAV_CATEGORIES: readonly HabitCategoryDef[] = [
  { id: 'vape', label: 'Vape', iconId: 'habit_vape', symbol: '💨', color: '#C75C5C', emptyHint: 'Aucun objectif vape pour le moment.' },
  { id: 'alcool', label: 'Alcool', iconId: 'habit_alcool', symbol: '🍷', color: '#4F86C6', emptyHint: 'Aucun objectif alcool pour le moment.' },
  { id: 'sport', label: 'Sport', iconId: 'habit_sport', symbol: '🏃', color: '#4DAF6A', emptyHint: 'Aucun objectif sport pour le moment.' },
  { id: 'proches', label: 'Proches', iconId: 'habit_proches', symbol: '🤝', color: '#9A74C9', emptyHint: 'Aucun objectif avec tes proches pour le moment.' },
  { id: 'sans_ecran', label: 'Sans écran', iconId: 'habit_sans_ecran', symbol: '📵', color: '#D69A3C', emptyHint: 'Aucun objectif sans écran pour le moment.' },
  {
    id: 'porn',
    label: 'Pornographie',
    iconId: 'habit_porn',
    symbol: '🎬',
    color: '#8B6B9E',
    emptyHint: 'Chrono pornographie — distinct de la régulation personnelle.',
  },
  { id: 'divers', label: 'Divers', iconId: 'habit_divers', symbol: '✨', color: '#8FA89F', emptyHint: 'Aucune autre habitude pour le moment.' },
];

/** Régulation personnelle (hors grille des 7). */
export const PERSONNEL_HABIT_CATEGORY: HabitCategoryDef = {
  id: 'personnel',
  label: 'Personnel',
  iconId: 'habit_personnel',
  symbol: '🧭',
  color: '#7F8FA3',
  emptyHint: 'Aucun objectif personnel pour le moment.',
};

/** Alias historique : les 7 habitudes quotidiennes. */
export const HABIT_CATEGORIES: readonly HabitCategoryDef[] = DAILY_HABIT_NAV_CATEGORIES;

/** Choix catégorie création / édition (7 + personnel). */
export const HABIT_CATEGORY_PICKER: readonly HabitCategoryDef[] = [
  ...DAILY_HABIT_NAV_CATEGORIES,
  PERSONNEL_HABIT_CATEGORY,
];

export const DEFAULT_HABIT_CATEGORY: HabitCategoryId = 'divers';

export const HABIT_CATEGORY_BY_ID: Record<HabitCategoryId, HabitCategoryDef> = Object.fromEntries(
  HABIT_CATEGORY_PICKER.map((c) => [c.id, c]),
) as Record<HabitCategoryId, HabitCategoryDef>;

/** Classement des modèles guidés existants. */
export const TEMPLATE_CATEGORY: Record<string, HabitCategoryId> = {
  vape_sessions: 'vape',
  alcohol_limit: 'alcool',
  sport_minutes: 'sport',
  call_family: 'proches',
  freq_regulation: 'personnel',
  porn_abstinence: 'porn',
  screen_free: 'sans_ecran',
  breathing5: 'divers',
};

export function isHabitCategoryId(value: unknown): value is HabitCategoryId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(HABIT_CATEGORY_BY_ID, value);
}

export function categoryForTemplate(templateId: string | null | undefined): HabitCategoryId {
  return (templateId && TEMPLATE_CATEGORY[templateId]) || DEFAULT_HABIT_CATEGORY;
}

/** Modèles sensibles : le template prime sur un `category_id` historique erroné (sauvegardes pré-porn). */
const TEMPLATE_OVERRIDES_CATEGORY: Partial<Record<string, HabitCategoryId>> = {
  porn_abstinence: 'porn',
  freq_regulation: 'personnel',
};

/** Catégorie persistée en priorité, puis modèle, puis « Divers » (anciennes habitudes perso). */
export function categoryForGoal(
  goal: Pick<GoalDefinition, 'categoryId' | 'templateId'>,
): HabitCategoryId {
  if (goal.templateId && TEMPLATE_OVERRIDES_CATEGORY[goal.templateId]) {
    return TEMPLATE_OVERRIDES_CATEGORY[goal.templateId]!;
  }
  if (isHabitCategoryId(goal.categoryId)) return goal.categoryId;
  return categoryForTemplate(goal.templateId);
}

export function groupGoalsByCategory<T extends Pick<GoalDefinition, 'categoryId' | 'templateId'>>(
  goals: readonly T[],
): Record<HabitCategoryId, T[]> {
  const out = Object.fromEntries(
    (Object.keys(HABIT_CATEGORY_BY_ID) as HabitCategoryId[]).map((id) => [id, [] as T[]]),
  ) as Record<HabitCategoryId, T[]>;
  for (const g of goals) out[categoryForGoal(g)].push(g);
  return out;
}

/** Libellé court du nombre d'objectifs actifs. */
export function activeCountLabel(count: number): string {
  if (count <= 0) return 'Aucun objectif';
  return count === 1 ? '1 objectif' : `${count} objectifs`;
}