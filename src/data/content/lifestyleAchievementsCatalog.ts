/** Catalogue succès Lifestyle — versionnée, sans attribution de points. */
export const LIFESTYLE_ACHIEVEMENT_CATALOG_VERSION = 3;

export type LifestyleAchievementCategory =
  | 'sport'
  | 'social'
  | 'wellness'
  | 'missions'
  | 'points'
  | 'habits'
  | 'journal'
  | 'routines'
  | 'meta';

export type LifestyleAchievementDef = {
  id: string;
  title: string;
  blurb: string;
  category: LifestyleAchievementCategory;
  /** Clé d’évaluation métier (voir lifestyleAchievementService). */
  rule: string;
};

export const LIFESTYLE_ACHIEVEMENTS: readonly LifestyleAchievementDef[] = [
  { id: 'first_sport', title: 'Première séance', blurb: 'Enregistrer une activité sportive validée.', category: 'sport', rule: 'sport_sessions_ge:1' },
  { id: 'first_proches', title: 'Premier contact', blurb: 'Passer un appel à un proche.', category: 'social', rule: 'proches_calls_ge:1' },
  { id: 'first_divers', title: 'Activité du jour', blurb: 'Compléter une activité Divers.', category: 'wellness', rule: 'divers_completions_ge:1' },
  { id: 'first_journal', title: 'Première note', blurb: 'Écrire dans le journal.', category: 'journal', rule: 'journal_entries_ge:1' },
  { id: 'first_mission', title: 'Mission accomplie', blurb: 'Réclamer une mission du jour.', category: 'missions', rule: 'daily_claims_ge:1' },
  { id: 'first_personal', title: 'Objectif perso', blurb: 'Terminer un objectif personnel.', category: 'missions', rule: 'personal_history_ge:1' },
  { id: 'points_10', title: '10 points', blurb: 'Cumuler 10 points de motivation.', category: 'points', rule: 'points_total_ge:10' },
  { id: 'points_50', title: '50 points', blurb: 'Cumuler 50 points.', category: 'points', rule: 'points_total_ge:50' },
  { id: 'points_100', title: '100 points', blurb: 'Cumuler 100 points.', category: 'points', rule: 'points_total_ge:100' },
  { id: 'points_250', title: '250 points', blurb: 'Cumuler 250 points.', category: 'points', rule: 'points_total_ge:250' },
  { id: 'points_500', title: '500 points', blurb: 'Cumuler 500 points.', category: 'points', rule: 'points_total_ge:500' },
  { id: 'points_1000', title: '1000 points', blurb: 'Cumuler 1000 points.', category: 'points', rule: 'points_total_ge:1000' },
  { id: 'missions_5', title: '5 missions', blurb: 'Réclamer 5 missions du jour.', category: 'missions', rule: 'daily_claims_ge:5' },
  { id: 'missions_20', title: '20 missions', blurb: 'Réclamer 20 missions.', category: 'missions', rule: 'daily_claims_ge:20' },
  { id: 'sport_10', title: '10 séances', blurb: '10 séances sport enregistrées.', category: 'sport', rule: 'sport_sessions_ge:10' },
  { id: 'sport_25', title: '25 séances', blurb: '25 séances sport.', category: 'sport', rule: 'sport_sessions_ge:25' },
  { id: 'proches_10', title: '10 appels', blurb: '10 appels à des proches.', category: 'social', rule: 'proches_calls_ge:10' },
  { id: 'proches_30', title: '30 appels', blurb: '30 appels enregistrés.', category: 'social', rule: 'proches_calls_ge:30' },
  { id: 'divers_15', title: '15 activités', blurb: '15 complétions Divers.', category: 'wellness', rule: 'divers_completions_ge:15' },
  { id: 'divers_40', title: '40 activités', blurb: '40 complétions Divers.', category: 'wellness', rule: 'divers_completions_ge:40' },
  { id: 'journal_7', title: '7 notes', blurb: '7 entrées de journal.', category: 'journal', rule: 'journal_entries_ge:7' },
  { id: 'journal_30', title: '30 notes', blurb: '30 entrées de journal.', category: 'journal', rule: 'journal_entries_ge:30' },
  { id: 'personal_3', title: '3 objectifs perso', blurb: '3 objectifs personnels terminés.', category: 'missions', rule: 'personal_history_ge:3' },
  { id: 'personal_10', title: '10 objectifs perso', blurb: '10 objectifs personnels terminés.', category: 'missions', rule: 'personal_history_ge:10' },
  { id: 'habits_active_3', title: '3 habitudes', blurb: '3 habitudes actives.', category: 'habits', rule: 'active_goals_ge:3' },
  { id: 'habits_active_7', title: '7 habitudes', blurb: '7 habitudes actives.', category: 'habits', rule: 'active_goals_ge:7' },
  { id: 'custom_habit', title: 'Habitude à toi', blurb: 'Créer une habitude libre.', category: 'habits', rule: 'custom_goals_ge:1' },
  { id: 'custom_habits_3', title: '3 habitudes libres', blurb: '3 habitudes sans modèle guidé.', category: 'habits', rule: 'custom_goals_ge:3' },
  { id: 'custom_habits_5', title: '5 habitudes libres', blurb: '5 habitudes personnalisées.', category: 'habits', rule: 'custom_goals_ge:5' },
  { id: 'tracking_success_7', title: '7 bilans jour', blurb: '7 jours avec au moins un succès saisi.', category: 'habits', rule: 'tracking_success_days_ge:7' },
  { id: 'tracking_success_30', title: '30 bilans jour', blurb: '30 jours avec succès saisi.', category: 'habits', rule: 'tracking_success_days_ge:30' },
  { id: 'tracking_success_90', title: '90 bilans jour', blurb: '90 jours avec succès saisi.', category: 'habits', rule: 'tracking_success_days_ge:90' },
  { id: 'ledger_positive_5', title: '5 actions récompensées', blurb: '5 actions avec gain de points net.', category: 'points', rule: 'ledger_positive_ge:5' },
  { id: 'ledger_positive_25', title: '25 actions', blurb: '25 actions récompensées.', category: 'points', rule: 'ledger_positive_ge:25' },
  { id: 'ledger_positive_100', title: '100 actions', blurb: '100 actions récompensées.', category: 'points', rule: 'ledger_positive_ge:100' },
  { id: 'challenge_screen', title: 'Sans écran', blurb: 'Valider un chrono sans écran (≥15 min).', category: 'wellness', rule: 'screen_success_ge:1' },
  { id: 'challenge_screen_5', title: '5 chronos écran', blurb: '5 succès sans écran.', category: 'wellness', rule: 'screen_success_ge:5' },
  { id: 'challenge_screen_15', title: '15 chronos écran', blurb: '15 succès sans écran.', category: 'wellness', rule: 'screen_success_ge:15' },
  { id: 'breathing_3', title: '3 respirations', blurb: '3 séances de respiration terminées.', category: 'wellness', rule: 'coping_breath_ge:3' },
  { id: 'breathing_10', title: '10 respirations', blurb: '10 séances de respiration.', category: 'wellness', rule: 'coping_breath_ge:10' },
  { id: 'alcohol_zero_5', title: '5 jours alcool', blurb: '5 jours sans consommation confirmés.', category: 'wellness', rule: 'alcohol_zero_days_ge:5' },
  { id: 'alcohol_zero_14', title: '14 jours alcool', blurb: '14 jours sans consommation confirmés.', category: 'wellness', rule: 'alcohol_zero_days_ge:14' },
  { id: 'vape_abstinence_1', title: '1 période vape', blurb: 'Terminer une période sans vapoter (chrono clôturé).', category: 'wellness', rule: 'vape_abstinence_voluntary_ge:1' },
  { id: 'vape_abstinence_5', title: '5 périodes vape', blurb: '5 périodes sans vapoter terminées.', category: 'wellness', rule: 'vape_abstinence_voluntary_ge:5' },
  { id: 'vape_abstinence_15', title: '15 périodes vape', blurb: '15 périodes sans vapoter terminées.', category: 'wellness', rule: 'vape_abstinence_voluntary_ge:15' },
  { id: 'porn_abstinence_1', title: '1 période sans porno', blurb: 'Terminer une période d’abstinence (chrono clôturé).', category: 'wellness', rule: 'porn_abstinence_voluntary_ge:1' },
  { id: 'porn_abstinence_5', title: '5 périodes sans porno', blurb: '5 périodes d’abstinence terminées.', category: 'wellness', rule: 'porn_abstinence_voluntary_ge:5' },
  { id: 'porn_abstinence_15', title: '15 périodes sans porno', blurb: '15 périodes d’abstinence terminées.', category: 'wellness', rule: 'porn_abstinence_voluntary_ge:15' },
  { id: 'sport_distance', title: '1 km marche', blurb: 'Cumuler 1 km de marche enregistrée.', category: 'sport', rule: 'sport_distance_ge:1' },
  { id: 'sport_distance_10', title: '10 km marche', blurb: 'Cumuler 10 km de marche.', category: 'sport', rule: 'sport_distance_ge:10' },
  { id: 'sport_distance_50', title: '50 km marche', blurb: 'Cumuler 50 km de marche.', category: 'sport', rule: 'sport_distance_ge:50' },
  { id: 'vape_best_24h', title: '24 h sans vape', blurb: 'Meilleure abstinence vape — au moins 24 h.', category: 'wellness', rule: 'vape_best_abstinence_h_ge:24' },
  { id: 'vape_best_168h', title: '7 j sans vape', blurb: 'Record d’abstinence vape — 7 jours.', category: 'wellness', rule: 'vape_best_abstinence_h_ge:168' },
  { id: 'porn_best_24h', title: '24 h d’abstinence', blurb: 'Meilleure série — 24 h.', category: 'wellness', rule: 'porn_best_abstinence_h_ge:24' },
  { id: 'porn_best_168h', title: '7 j d’abstinence', blurb: 'Record — 7 jours.', category: 'wellness', rule: 'porn_best_abstinence_h_ge:168' },
  { id: 'renewable_done', title: 'Quête renouvelable', blurb: 'Terminer une quête renouvelable.', category: 'missions', rule: 'renewable_history_ge:1' },
  { id: 'renewable_5', title: '5 quêtes renouvelables', blurb: '5 quêtes renouvelables terminées.', category: 'missions', rule: 'renewable_history_ge:5' },
  { id: 'weekly_mission', title: 'Mission hebdo', blurb: 'Réclamer une mission hebdomadaire.', category: 'missions', rule: 'weekly_claims_ge:1' },
  { id: 'weekly_mission_5', title: '5 missions hebdo', blurb: 'Réclamer 5 missions hebdomadaires.', category: 'missions', rule: 'weekly_claims_ge:5' },
  { id: 'categories_4', title: '4 catégories', blurb: 'Points gagnés dans 4 catégories différentes.', category: 'points', rule: 'ledger_categories_ge:4' },
  { id: 'categories_7', title: '7 catégories', blurb: 'Points dans les 7 catégories.', category: 'points', rule: 'ledger_categories_ge:7' },
  { id: 'backup_export', title: 'Sauvegarde créée', blurb: 'Exporter une sauvegarde .lqbackup.', category: 'meta', rule: 'flag:backup_exported' },
  { id: 'routine_first', title: 'Première routine', blurb: 'Créer une routine personnelle.', category: 'routines', rule: 'routine_active_ge:1' },
  { id: 'routine_done_1', title: 'Routine accomplie', blurb: 'Terminer une routine prévue.', category: 'routines', rule: 'routine_completions_ge:1' },
  { id: 'routine_done_10', title: '10 routines', blurb: '10 routines terminées.', category: 'routines', rule: 'routine_completions_ge:10' },
  { id: 'routine_done_30', title: '30 routines', blurb: '30 routines terminées.', category: 'routines', rule: 'routine_completions_ge:30' },
  { id: 'points_2000', title: '2000 points', blurb: 'Cumuler 2000 points.', category: 'points', rule: 'points_total_ge:2000' },
  { id: 'sport_50', title: '50 séances', blurb: '50 séances sport.', category: 'sport', rule: 'sport_sessions_ge:50' },
  { id: 'missions_50', title: '50 missions', blurb: 'Réclamer 50 missions du jour.', category: 'missions', rule: 'daily_claims_ge:50' },
  { id: 'journal_100', title: '100 notes', blurb: '100 entrées de journal.', category: 'journal', rule: 'journal_entries_ge:100' },
  { id: 'personal_25', title: '25 objectifs perso', blurb: '25 objectifs personnels terminés.', category: 'missions', rule: 'personal_history_ge:25' },
  { id: 'home_layout', title: 'Accueil sur mesure', blurb: 'Personnaliser la disposition de l’accueil.', category: 'meta', rule: 'flag:lifestyle_home_layout_custom' },
];

export const LIFESTYLE_ACHIEVEMENT_CATEGORY_LABELS: Record<LifestyleAchievementCategory, string> = {
  sport: 'Sport',
  social: 'Proches',
  wellness: 'Bien-être',
  missions: 'Missions',
  points: 'Points',
  habits: 'Habitudes',
  journal: 'Journal',
  routines: 'Routines',
  meta: 'Application',
};

export const LIFESTYLE_ACHIEVEMENT_BY_ID = Object.fromEntries(
  LIFESTYLE_ACHIEVEMENTS.map((a) => [a.id, a]),
) as Record<string, LifestyleAchievementDef>;