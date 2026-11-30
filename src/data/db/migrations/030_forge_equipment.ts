const sql = `
CREATE TABLE IF NOT EXISTS forged_equipment (
  catalog_id TEXT PRIMARY KEY,
  upgrade_level INTEGER NOT NULL DEFAULT 0 CHECK (upgrade_level >= 0 AND upgrade_level <= 3),
  crafted_at TEXT NOT NULL
);

ALTER TABLE kingdom_combat ADD COLUMN combat_stats_json TEXT;
`;

export default sql;