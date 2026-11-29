/**
 * V1-06I-B — Activation persistante et versionnée de la politique de récompenses d'actions réelles.
 * L'activation est datée au moment effectif de la migration (introduction réelle de la politique), jamais par une
 * constante arbitraire : aucune récompense de base rétroactive, et les quêtes acceptées avant cet instant gardent
 * leurs conditions d'origine.
 * Ajoute aussi la provenance d'activité des chronos Sport (ex. chrono Marche) et la version de politique des
 * récompenses de base déjà enregistrées.
 */
const sql = `
CREATE TABLE IF NOT EXISTS real_action_policy_versions (
  version INTEGER PRIMARY KEY,
  activated_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

INSERT OR IGNORE INTO real_action_policy_versions (version, activated_at, created_at)
VALUES (1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));

ALTER TABLE real_action_base_rewards ADD COLUMN policy_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE challenge_sessions ADD COLUMN sport_activity_id TEXT;
`;

export default sql;
