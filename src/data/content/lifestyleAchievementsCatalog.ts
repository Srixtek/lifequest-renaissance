/** Catalogue succès Lifestyle — versionnée, sans attribution de points. */
export const LIFESTYLE_ACHIEVEMENT_CATALOG_VERSION = 1;

export type LifestyleAchievementDef = {
  id: string;
  title: string;
  blurb: string;
  /** Clé d’évaluation métier (voir lifestyleAchievementService). */
  rule: string;
};

export const LIFESTYLE_ACHIEVEMENTS: readonly LifestyleAchievementDef[] = [
  { id: 'first_sport', title: 'Première séance', blurb: 'Enregistrer une activité sportive validée.', rule: 'sport_sessions_ge:1' },
  { id: 'first_proches', title: 'Premier contact', blurb: 'Passer un appel à un proche.', rule: 'proches_calls_ge:1' },
  { id: 'first_divers', title: 'Activité du jour', blurb: 'Compléter une activité Divers.', rule: 'divers_completions_ge:1' },
  { id: 'first_journal', title: 'Première note', blurb: 'Écrire dans le journal.', rule: 'journal_entries_ge:1' },
  { id: 'first_mission', title: 'Mission accomplie', blurb: 'Réclamer une mission du jour.', rule: 'daily_claims_ge:1' },
  { id: 'first_personal', title: 'Objectif perso', blurb: 'Terminer un objectif personnel.', rule: 'personal_history_ge:1' },
  { id: 'points_10', title: '10 points', blurb: 'Cumuler 10 points de motivation.', rule: 'points_total_ge:10' },
  { id: 'points_50', title: '50 points', blurb: 'Cumuler 50 points.', rule: 'points_total_ge:50' },
  { id: 'points_100', title: '100 points', blurb: 'Cumuler 100 points.', rule: 'points_total_ge:100' },
  { id: 'points_250', title: '250 points', blurb: 'Cumuler 250 points.', rule: 'points_total_ge:250' },
  { id: 'points_500', title: '500 points', blurb: 'Cumuler 500 points.', rule: 'points_total_ge:500' },
  { id: 'points_1000', title: '1000 points', blurb: 'Cumuler 1000 points.', rule: 'points_total_ge:1000' },
  { id: 'missions_5', title: '5 missions', blurb: 'Réclamer 5 missions du jour.', rule: 'daily_claims_ge:5' },
  { id: 'missions_20', title: '20 missions', blurb: 'Réclamer 20 missions.', rule: 'daily_claims_ge:20' },
  { id: 'sport_10', title: '10 séances', blurb: '10 séances sport enregistrées.', rule: 'sport_sessions_ge:10' },
  { id: 'proches_10', title: '10 appels', blurb: '10 appels à des proches.', rule: 'proches_calls_ge:10' },
  { id: 'divers_15', title: '15 activités', blurb: '15 complétions Divers.', rule: 'divers_completions_ge:15' },
  { id: 'journal_7', title: '7 notes', blurb: '7 entrées de journal.', rule: 'journal_entries_ge:7' },
  { id: 'personal_3', title: '3 objectifs perso', blurb: '3 objectifs personnels terminés.', rule: 'personal_history_ge:3' },
  { id: 'personal_10', title: '10 objectifs perso', blurb: '10 objectifs personnels terminés.', rule: 'personal_history_ge:10' },
  { id: 'habits_active_3', title: '3 habitudes', blurb: '3 habitudes actives.', rule: 'active_goals_ge:3' },
  { id: 'habits_active_7', title: '7 habitudes', blurb: '7 habitudes actives.', rule: 'active_goals_ge:7' },
  { id: 'custom_habit', title: 'Habitude à toi', blurb: 'Créer une habitude libre.', rule: 'custom_goals_ge:1' },
  { id: 'custom_habits_3', title: '3 habitudes libres', blurb: '3 habitudes sans modèle guidé.', rule: 'custom_goals_ge:3' },
  { id: 'tracking_success_7', title: '7 bilans jour', blurb: '7 jours avec au moins un succès saisi.', rule: 'tracking_success_days_ge:7' },
  { id: 'tracking_success_30', title: '30 bilans jour', blurb: '30 jours avec succès saisi.', rule: 'tracking_success_days_ge:30' },
  { id: 'ledger_positive_5', title: '5 actions récompensées', blurb: '5 crédits points positifs.', rule: 'ledger_positive_ge:5' },
  { id: 'ledger_positive_25', title: '25 actions', blurb: '25 crédits points positifs.', rule: 'ledger_positive_ge:25' },
  { id: 'ledger_positive_100', title: '100 actions', blurb: '100 crédits points positifs.', rule: 'ledger_positive_ge:100' },
  { id: 'challenge_screen', title: 'Sans écran', blurb: 'Valider un chrono sans écran (≥15 min).', rule: 'screen_success_ge:1' },
  { id: 'challenge_screen_5', title: '5 chronos écran', blurb: '5 succès sans écran.', rule: 'screen_success_ge:5' },
  { id: 'breathing_3', title: '3 respirations', blurb: '3 séances de respiration terminées.', rule: 'coping_breath_ge:3' },
  { id: 'alcohol_zero_5', title: '5 jours alcool', blurb: '5 jours sans consommation enregistrée.', rule: 'alcohol_zero_days_ge:5' },
  { id: 'sport_distance', title: 'Première distance', blurb: 'Séance sport avec distance.', rule: 'sport_distance_ge:1' },
  { id: 'renewable_done', title: 'Quête renouvelable', blurb: 'Terminer une quête renouvelable.', rule: 'renewable_history_ge:1' },
  { id: 'renewable_5', title: '5 quêtes renouvelables', blurb: '5 quêtes renouvelables terminées.', rule: 'renewable_history_ge:5' },
  { id: 'weekly_mission', title: 'Mission hebdo', blurb: 'Réclamer une mission hebdomadaire.', rule: 'weekly_claims_ge:1' },
  { id: 'categories_4', title: '4 catégories', blurb: 'Points gagnés dans 4 catégories différentes.', rule: 'ledger_categories_ge:4' },
  { id: 'categories_7', title: '7 catégories', blurb: 'Points dans les 7 catégories.', rule: 'ledger_categories_ge:7' },
  { id: 'backup_export', title: 'Sauvegarde créée', blurb: 'Exporter une sauvegarde .lqbackup.', rule: 'flag:backup_exported' },
];

export const LIFESTYLE_ACHIEVEMENT_BY_ID = Object.fromEntries(
  LIFESTYLE_ACHIEVEMENTS.map((a) => [a.id, a]),
) as Record<string, LifestyleAchievementDef>;