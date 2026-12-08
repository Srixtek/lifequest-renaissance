const sql = `
CREATE TABLE IF NOT EXISTS lifestyle_achievement_unlocks (
  achievement_id TEXT PRIMARY KEY,
  catalog_version INTEGER NOT NULL,
  unlocked_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lifestyle_achievement_unlocked_at
  ON lifestyle_achievement_unlocks (unlocked_at DESC);
`;

export default sql;