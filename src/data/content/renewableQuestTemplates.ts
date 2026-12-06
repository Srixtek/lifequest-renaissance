import type { ChallengeType } from '@/src/domain/models/challengeSession';
import type { EnemyId } from './kingdom';

export type RenewableQuestCategory = 'habitudes' | 'royaume' | 'exploits' | 'legendes';

export type RenewableProofKind =
  | 'habit_declaration'
  | 'breathing_timer'
  | 'inline_challenge'
  | 'combat_victory'
  | 'forge_upgrade'
  | 'adaptive_vape_complete'
  | 'sport_session'
  | 'proches_call'
  | 'divers_activity'
  | 'weekly_walks'
  | 'weekly_calls'
  | 'weekly_divers'
  | 'alcohol_zero_day'
  | 'adaptive_porn_complete'
  | 'screen_session'
  | 'personal_quest';

/** Preuves lues dans les journaux Sport / Proches / Divers (missions du jour). */
export const DAILY_EVIDENCE_PROOFS: readonly RenewableProofKind[] = [
  'sport_session',
  'proches_call',
  'divers_activity',
  'alcohol_zero_day',
  'screen_session',
];
export function isDailyEvidenceProof(p: RenewableProofKind): boolean {
  return DAILY_EVIDENCE_PROOFS.includes(p);
}

/** Preuves liées au RPG seul (combat, forge…) : plus d’offres ni de paiement nouveau. */
export const INTERNAL_ECONOMY_PROOFS: readonly RenewableProofKind[] = ['combat_victory', 'forge_upgrade'];

export function isInternalEconomyProof(proof: RenewableProofKind): boolean {
  return (INTERNAL_ECONOMY_PROOFS as readonly string[]).includes(proof);
}

export interface RenewableQuestTemplate {
  id: string;
  category: Exclude<RenewableQuestCategory, 'legendes'>;
  title: string;
  description: string;
  objective: string;
  rewardGold: number;
  proof: RenewableProofKind;
  difficulty: 'facile' | 'normal' | 'engagé';
  durationLabel: string;
  nextStep: string;
  challengeType?: ChallengeType;
  targetDurationSec?: number;
  targetEnemyId?: EnemyId;
  requiresGoalTemplateId?: string;
  requiresForgeLevelAtLeast?: number;
  sensitive?: boolean;
  /** Missions du jour : activité Sport ciblée (objectif de la séance). */
  activityId?: 'pushups' | 'walking';
  /** Étiquette courte affichée sur la carte « Trois missions du jour ». */
  dailyTag?: string;
}

export const RENEWABLE_GOLD_DAILY_CAP = 50;
export const MAX_ACTIVE_RENEWABLE = 3;
export const MAX_RECOMMENDED_OFFERS = 3;

export const RENEWABLE_TEMPLATES: RenewableQuestTemplate[] = [
  {
    id: 'rnw_declare_habit',
    category: 'habitudes',
    title: 'Vérité du jour',
    description: 'Une déclaration honnête sur une habitude suffit à avancer.',
    objective: 'Déclarer une habitude (réussite, partiel ou écart) après acceptation.',
    rewardGold: 8,
    proof: 'habit_declaration',
    difficulty: 'facile',
    durationLabel: '~2 min',
    nextStep: 'Habitudes → déclarer ton suivi du jour.',
  },
  {
    id: 'rnw_breathe_3',
    category: 'habitudes',
    title: 'Souffle de 3 minutes',
    description: 'Pose l\'écran, respire avec Eloria trois minutes complètes.',
    objective: 'Terminer 3 min de respiration guidée depuis la carte.',
    rewardGold: 10,
    proof: 'breathing_timer',
    difficulty: 'facile',
    durationLabel: '3 min',
    nextStep: 'Démarrer le chrono sur la carte, puis « Succès » à l\'objectif.',
    targetDurationSec: 180,
  },
  {
    id: 'rnw_sport_20',
    category: 'habitudes',
    title: 'Corps en mouvement',
    description: 'Bouge vingt minutes — marche, étirements ou sport léger.',
    objective: 'Chronométrer 20 min d\'activité physique confirmées.',
    rewardGold: 12,
    proof: 'inline_challenge',
    challengeType: 'sport',
    targetDurationSec: 1200,
    difficulty: 'engagé',
    durationLabel: '20 min',
    nextStep: 'Lancer le chrono sport sur la carte.',
  },
  {
    id: 'rnw_no_screen_30',
    category: 'habitudes',
    title: 'Écran en pause',
    description: 'Trente minutes sans écran volontaire — lecture, marche, silence.',
    objective: 'Tenir 30 min sans écran (chrono sur la carte).',
    rewardGold: 12,
    proof: 'inline_challenge',
    challengeType: 'no_screen',
    targetDurationSec: 1800,
    difficulty: 'normal',
    durationLabel: '30 min',
    nextStep: 'Démarrer le défi sans écran depuis la carte.',
  },
  {
    id: 'rnw_vape_delay',
    category: 'habitudes',
    title: 'Intervalle vape',
    description: 'Repousser la prochaine session : le défi adaptatif du camp.',
    objective: 'Réussir un défi vape adaptatif après acceptation.',
    rewardGold: 10,
    proof: 'adaptive_vape_complete',
    requiresGoalTemplateId: 'vape_sessions',
    sensitive: true,
    difficulty: 'normal',
    durationLabel: 'variable',
    nextStep: 'Camp → défi vape adaptatif, puis reviens réclamer.',
  },
  {
    id: 'rnw_active_habit',
    category: 'habitudes',
    title: 'Habitude active',
    description: 'Confirme une habitude que tu suis déjà.',
    objective: 'Déclarer une habitude active après acceptation.',
    rewardGold: 8,
    proof: 'habit_declaration',
    difficulty: 'facile',
    durationLabel: '~2 min',
    nextStep: 'Habitudes → une déclaration sincère.',
  },
  {
    id: 'rnw_beat_thorn',
    category: 'royaume',
    title: 'Gardien des épines',
    description: 'Affronte le Gardien des épines à l\'arène du bastion.',
    objective: 'Remporter une victoire contre le Gardien après acceptation.',
    rewardGold: 15,
    proof: 'combat_victory',
    targetEnemyId: 'thorn_guardian',
    difficulty: 'normal',
    durationLabel: '~5 min',
    nextStep: 'Bastion → Arène, choisir le Gardien, gagner.',
  },
  {
    id: 'rnw_beat_wolf',
    category: 'royaume',
    title: 'Loup des brumes',
    description: 'Traque le Loup des brumes dans l\'arène.',
    objective: 'Victoire contre le Loup après acceptation.',
    rewardGold: 18,
    proof: 'combat_victory',
    targetEnemyId: 'mist_wolf',
    difficulty: 'engagé',
    durationLabel: '~8 min',
    nextStep: 'Bastion → Arène → Loup des brumes.',
  },
  {
    id: 'rnw_forge_upgrade',
    category: 'royaume',
    title: 'Étincelle à la forge',
    description: 'Investis ton or pour renforcer la forge du bastion.',
    objective: 'Améliorer la forge après avoir accepté la quête.',
    rewardGold: 10,
    proof: 'forge_upgrade',
    difficulty: 'normal',
    durationLabel: '—',
    nextStep: 'Bastion → Forge → confirmer l\'amélioration.',
  },
  {
    id: 'rnw_sport_quick',
    category: 'exploits',
    title: 'Sprint d\'élan',
    description: 'Dix minutes de mouvement pour relancer la journée.',
    objective: 'Sport chronométré 10 min confirmées sur la carte.',
    rewardGold: 8,
    proof: 'inline_challenge',
    challengeType: 'sport',
    targetDurationSec: 600,
    difficulty: 'facile',
    durationLabel: '10 min',
    nextStep: 'Chrono sport intégré sur la carte.',
  },
  {
    id: 'rnw_breathe_calm',
    category: 'exploits',
    title: 'Minute de calme',
    description: 'Une minute de respiration pour te recentrer.',
    objective: '1 min de respiration terminée via le chrono carte.',
    rewardGold: 6,
    proof: 'breathing_timer',
    targetDurationSec: 60,
    difficulty: 'facile',
    durationLabel: '1 min',
    nextStep: 'Démarrer le chrono respiration sur la carte.',
  },
  {
    id: 'rnw_screenless_short',
    category: 'exploits',
    title: 'Détox courte',
    description: 'Quinze minutes loin des écrans.',
    objective: '15 min sans écran via chrono carte.',
    rewardGold: 8,
    proof: 'inline_challenge',
    challengeType: 'no_screen',
    targetDurationSec: 900,
    difficulty: 'facile',
    durationLabel: '15 min',
    nextStep: 'Lancer le chrono sans écran.',
  },
];

/** Gabarits du carnet renouvelable encore proposables au joueur (hors combat / forge RPG). */
export const PLAYABLE_RENEWABLE_TEMPLATES: RenewableQuestTemplate[] = RENEWABLE_TEMPLATES.filter(
  (t) => !isInternalEconomyProof(t.proof),
);

/** Modèles réservés aux « Trois missions du jour » : jamais proposés par le carnet générique. */
export const DAILY_ONLY_TEMPLATES: RenewableQuestTemplate[] = [
  {
    id: 'dq_sport_pushups',
    category: 'habitudes',
    title: 'Pompes : objectif atteint',
    description: 'Fais une séance de pompes et atteins ton objectif Sport du moment.',
    objective: 'Enregistrer une séance de pompes « objectif atteint » dans Habitudes → Sport, après avoir accepté.',
    rewardGold: 10,
    proof: 'sport_session',
    activityId: 'pushups',
    dailyTag: 'Sport',
    difficulty: 'normal',
    durationLabel: '~5 min',
    nextStep: 'Habitudes → Sport → Pompes → enregistrer la séance avec « Atteint ».',
  },
  {
    id: 'dq_sport_walking',
    category: 'habitudes',
    title: 'Marche : objectif atteint',
    description: 'Fais une marche et atteins ton objectif Sport du moment.',
    objective: 'Enregistrer une marche « objectif atteint » dans Habitudes → Sport, après avoir accepté.',
    rewardGold: 10,
    proof: 'sport_session',
    activityId: 'walking',
    dailyTag: 'Sport',
    difficulty: 'normal',
    durationLabel: '~20 min',
    nextStep: 'Habitudes → Sport → Marche → enregistrer la séance avec « Atteint ».',
  },
  {
    id: 'dq_proches_call',
    category: 'habitudes',
    title: 'Appeler un proche',
    description: 'Un appel suffit, même court.',
    objective: 'Déclarer un appel dans Habitudes → Proches, après avoir accepté.',
    rewardGold: 8,
    proof: 'proches_call',
    dailyTag: 'Proches',
    difficulty: 'facile',
    durationLabel: '~10 min',
    nextStep: 'Habitudes → Proches → enregistrer l\'appel (un contact seul ne compte pas).',
  },
  {
    id: 'dq_vape_adaptive',
    category: 'habitudes',
    title: 'Défi vape adaptatif',
    description: 'Un défi court du tracker vape, adapté à ton palier.',
    objective: 'Réussir un défi vape adaptatif dans Habitudes → Vape, après avoir accepté.',
    rewardGold: 10,
    proof: 'adaptive_vape_complete',
    requiresGoalTemplateId: 'vape_sessions',
    dailyTag: 'Vape',
    sensitive: true,
    difficulty: 'normal',
    durationLabel: 'variable',
    nextStep: 'Habitudes → Vape → lancer un défi adaptatif et le réussir.',
  },
  {
    id: 'dq_porn_adaptive',
    category: 'habitudes',
    title: 'Défi pornographie adaptatif',
    description: 'Un défi du chrono pornographie, sans mission d\'abstinence imposée.',
    objective: 'Réussir un défi adaptatif pornographie dans le tracker dédié, après acceptation.',
    rewardGold: 10,
    proof: 'adaptive_porn_complete',
    requiresGoalTemplateId: 'porn_abstinence',
    dailyTag: 'Pornographie',
    sensitive: true,
    difficulty: 'normal',
    durationLabel: 'variable',
    nextStep: 'Tracker pornographie → défi adaptatif → réussite.',
  },
  {
    id: 'dq_alcohol_zero',
    category: 'habitudes',
    title: 'Journée sans alcool',
    description: 'Confirme une journée passée sans consommation.',
    objective: 'Déclarer un jour sans alcool dans Habitudes → Alcool, après avoir accepté.',
    rewardGold: 10,
    proof: 'alcohol_zero_day',
    requiresGoalTemplateId: 'alcohol_limit',
    dailyTag: 'Alcool',
    difficulty: 'facile',
    durationLabel: '~2 min',
    nextStep: 'Habitudes → Alcool → valider un jour passé sans alcool.',
  },
  {
    id: 'dq_screen_session',
    category: 'habitudes',
    title: 'Sans écran',
    description: 'Tient une session sans écran validée dans le tracker.',
    objective: 'Terminer et confirmer une session sans écran dans Habitudes → Sans écran, après acceptation.',
    rewardGold: 10,
    proof: 'screen_session',
    challengeType: 'no_screen',
    targetDurationSec: 1800,
    dailyTag: 'Sans écran',
    difficulty: 'normal',
    durationLabel: '~30 min',
    nextStep: 'Habitudes → Sans écran → lancer et valider le chrono.',
  },
  {
    id: 'dq_divers_activity',
    category: 'habitudes',
    title: 'Une petite activité Divers',
    description: 'Confirme l\'une des deux idées du jour, une fois réellement faite.',
    objective: 'Confirmer une suggestion du jour dans Habitudes → Divers, après avoir accepté.',
    rewardGold: 6,
    proof: 'divers_activity',
    dailyTag: 'Divers',
    difficulty: 'facile',
    durationLabel: '~10 min',
    nextStep: 'Habitudes → Divers → « Je l\'ai fait » (« Passer » ne valide rien).',
  },
];

/** Ordre de la réserve du jour (rotation déterministe par date). `rnw_breathe_calm` : modèle existant, chrono sur la carte. */
/** Réserve élargie : le tirage effectif est filtré par `adaptiveDailyQuestService` selon les habitudes actives. */
export const DAILY_POOL_IDS: readonly string[] = [
  'dq_sport_pushups',
  'dq_sport_walking',
  'dq_proches_call',
  'dq_divers_activity',
  'dq_vape_adaptive',
  'dq_porn_adaptive',
  'dq_alcohol_zero',
  'dq_screen_session',
  'rnw_breathe_calm',
];

export const DAILY_QUEST_COUNT = 3;

export interface WeeklyQuestTemplate extends RenewableQuestTemplate {
  proof: 'weekly_walks' | 'weekly_calls' | 'weekly_divers';
  /** Nombre d'étapes (preuves distinctes) à réunir. */
  steps: number;
  /** Séances Sport « marche » : durée minimale enregistrée, en secondes. */
  minDurationSec?: number;
}

/** Modèles réservés à « Missions de la semaine » : jamais proposés par le carnet générique ni par les missions du jour. */
export const WEEKLY_TEMPLATES: WeeklyQuestTemplate[] = [
  {
    id: 'wq_walks',
    category: 'habitudes',
    title: 'Les pas de la semaine',
    description: 'Trois vraies marches cette semaine, chacune d\'au moins 10 minutes.',
    objective: 'Enregistrer 3 marches distinctes d\'au moins 10 min (durée renseignée) dans Habitudes → Sport, après acceptation.',
    rewardGold: 20,
    proof: 'weekly_walks',
    steps: 3,
    minDurationSec: 600,
    activityId: 'walking',
    dailyTag: 'Sport',
    difficulty: 'normal',
    durationLabel: '3 marches',
    nextStep: 'Habitudes → Sport → Marche → renseigne la durée (10 min minimum).',
  },
  {
    id: 'wq_calls',
    category: 'habitudes',
    title: 'Garder le lien',
    description: 'Deux appels distincts à tes proches cette semaine.',
    objective: 'Déclarer 2 appels distincts dans Habitudes → Proches, après acceptation (un contact seul ne compte pas).',
    rewardGold: 16,
    proof: 'weekly_calls',
    steps: 2,
    dailyTag: 'Proches',
    difficulty: 'facile',
    durationLabel: '2 appels',
    nextStep: 'Habitudes → Proches → enregistrer chaque appel.',
  },
  {
    id: 'wq_divers',
    category: 'habitudes',
    title: 'Les petites victoires',
    description: 'Deux activités Divers différentes, réellement faites cette semaine.',
    objective: 'Confirmer 2 activités Divers différentes dans Habitudes → Divers, après acceptation.',
    rewardGold: 14,
    proof: 'weekly_divers',
    steps: 2,
    dailyTag: 'Divers',
    difficulty: 'facile',
    durationLabel: '2 activités',
    nextStep: 'Habitudes → Divers → « Je l\'ai fait » (deux activités différentes).',
  },
];

export const WEEKLY_BY_ID: Record<string, WeeklyQuestTemplate> = Object.fromEntries(
  WEEKLY_TEMPLATES.map((t) => [t.id, t]),
);

/** Stub catalogue — cartes réelles résolues via {@link templateForPersonalRow}. */
export const PERSONAL_QUEST_STUB_TEMPLATE: RenewableQuestTemplate = {
  id: 'pq_personal',
  category: 'habitudes',
  title: 'Quête personnelle',
  description: '',
  objective: 'Objectif défini par le joueur.',
  rewardGold: 0,
  proof: 'personal_quest',
  difficulty: 'facile',
  durationLabel: '—',
  nextStep: 'Voir la carte personnelle.',
};

export const RENEWABLE_BY_ID: Record<string, RenewableQuestTemplate> = {
  ...Object.fromEntries([...RENEWABLE_TEMPLATES, ...DAILY_ONLY_TEMPLATES, ...WEEKLY_TEMPLATES].map((t) => [t.id, t])),
  [PERSONAL_QUEST_STUB_TEMPLATE.id]: PERSONAL_QUEST_STUB_TEMPLATE,
};

export const CATEGORY_LABELS: Record<RenewableQuestCategory, string> = {
  habitudes: 'Habitudes',
  royaume: 'Royaume',
  exploits: 'Exploits',
  legendes: 'Légendes',
};