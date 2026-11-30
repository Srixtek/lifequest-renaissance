/** Étend la progression campagne à 100 paliers (V1-07C). */
const sql = `
CREATE TABLE IF NOT EXISTS kingdom_campaign_v2 (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  highest_unlocked INTEGER NOT NULL DEFAULT 1 CHECK (highest_unlocked >= 1 AND highest_unlocked <= 100),
  cleared_stages_json TEXT NOT NULL DEFAULT '[]',
  stage_stats_json TEXT NOT NULL DEFAULT '{}',
  updated_at TEXT NOT NULL
);

INSERT INTO kingdom_campaign_v2 (id, highest_unlocked, cleared_stages_json, stage_stats_json, updated_at)
SELECT id, highest_unlocked, cleared_stages_json, stage_stats_json, updated_at FROM kingdom_campaign;

DROP TABLE kingdom_campaign;
ALTER TABLE kingdom_campaign_v2 RENAME TO kingdom_campaign;
`;

export default sql;