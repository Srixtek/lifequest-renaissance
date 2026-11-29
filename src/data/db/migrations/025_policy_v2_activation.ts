/**
 * Preview.14 — Active la politique v2 même si la v1 (migration 022) est déjà en base.
 * Pas de récompense rétroactive : `activated_at` = instant d'application de cette migration.
 */
const sql = `
INSERT OR IGNORE INTO real_action_policy_versions (version, activated_at, created_at)
VALUES (2, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), strftime('%Y-%m-%dT%H:%M:%fZ', 'now'));
`;

export default sql;