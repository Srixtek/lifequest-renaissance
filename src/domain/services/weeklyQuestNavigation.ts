import type { WeeklyQuestCard } from './weeklyQuestService';
import type { DailyCategoryTarget, DailyOpenRoute } from './dailyQuestNavigation';

/** Catégorie Sport / Proches / Divers correspondant à la mission de la semaine. */
export function resolveWeeklyTarget(card: Pick<WeeklyQuestCard, 'template'>): DailyCategoryTarget {
  switch (card.template.proof) {
    case 'weekly_walks':
      return 'sport';
    case 'weekly_calls':
      return 'proches';
    default:
      return 'divers';
  }
}

/** Même principe que les missions du jour : on arrive directement sur le geste attendu. */
export function resolveWeeklyOpenRoute(card: Pick<WeeklyQuestCard, 'template'>): DailyOpenRoute {
  switch (card.template.proof) {
    case 'weekly_walks':
      return { kind: 'category', target: 'sport', action: 'session', activityId: 'walking' };
    case 'weekly_calls':
      return { kind: 'category', target: 'proches', action: 'call' };
    default:
      return { kind: 'category', target: 'divers', action: 'pick' };
  }
}

export function weeklyActionLabel(card: Pick<WeeklyQuestCard, 'template'>): string {
  switch (card.template.proof) {
    case 'weekly_walks':
      return 'Démarrer une marche';
    case 'weekly_calls':
      return 'Déclarer un appel';
    default:
      return 'Choisir une activité';
  }
}
