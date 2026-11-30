const sql = `
CREATE TABLE IF NOT EXISTS hero_skill_unlocks (
  id TEXT PRIMARY KEY,
  class_id TEXT NOT NULL,
  node_id TEXT NOT NULL,
  unlocked_at TEXT NOT NULL,
  UNIQUE (class_id, node_id)
);

ALTER TABLE kingdom_combat ADD COLUMN ultimate_gauge INTEGER NOT NULL DEFAULT 0;
ALTER TABLE kingdom_combat ADD COLUMN potions_used INTEGER NOT NULL DEFAULT 0;
ALTER TABLE kingdom_combat ADD COLUMN combat_flags_json TEXT;

UPDATE kingdom_campaign
SET highest_unlocked = 11
WHERE highest_unlocked = 10
  AND (
    cleared_stages_json LIKE '%eloria_forest_10%'
    OR cleared_stages_json LIKE '%"_10"%'
  );
`;

export default sql;