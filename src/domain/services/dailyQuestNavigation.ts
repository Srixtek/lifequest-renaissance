import type { DailyQuestCard } from './dailyQuestService';

export type DailyCategoryTarget = 'sport' | 'proches' | 'divers';

/** Geste précis à proposer à l'arrivée : formulaire d'appel, activité Sport (chrono/saisie), liste Divers. */
export type ActivityAction = 'call' | 'session' | 'pick';

export interface ActivityIntent {
  target: DailyCategoryTarget;
  action: ActivityAction;
  /** Activité Sport à sélectionner (ex. `walking`). */
  activityId?: string;
  /** Change à chaque ouverture : rejoue l'action même si le joueur est déjà sur la catégorie. */
  nonce: number;
}

export type DailyOpenRoute =
  | { kind: 'category'; target: DailyCategoryTarget; action?: ActivityAction; activityId?: string }
  | { kind: 'goals'; instanceId?: string };

/**
 * Où envoyer le joueur depuis la carte d'une mission : directement le geste attendu (formulaire d'appel, activité
 * Sport, liste Divers), plus jamais une simple catégorie. Chrono respiration → onglet Quêtes, carte ciblée.
 */
export function resolveDailyOpenRoute(card: DailyQuestCard): DailyOpenRoute {
  switch (card.template.proof) {
    case 'sport_session':
      return {
        kind: 'category',
        target: 'sport',
        action: 'session',
        activityId: card.activityId ?? card.template.activityId,
      };
    case 'proches_call':
      return { kind: 'category', target: 'proches', action: 'call' };
    case 'divers_activity':
      return { kind: 'category', target: 'divers', action: 'pick' };
    case 'breathing_timer':
      return { kind: 'goals', instanceId: card.instanceId ?? undefined };
    default:
      return { kind: 'goals', instanceId: card.instanceId ?? undefined };
  }
}

/** Libellé du bouton d'une mission acceptée : le geste à faire, pas « Continuer ». */
export function dailyActionLabel(card: Pick<DailyQuestCard, 'template'>): string {
  switch (card.template.proof) {
    case 'proches_call':
      return 'Déclarer un appel';
    case 'sport_session':
      return card.template.activityId === 'walking' ? 'Démarrer ma marche' : 'Enregistrer ma séance';
    case 'divers_activity':
      return 'Choisir une activité';
    default:
      return 'Continuer';
  }
}
