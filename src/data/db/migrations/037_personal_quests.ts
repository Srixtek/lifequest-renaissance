const sql = `
CREATE TABLE IF NOT EXISTS personal_quest_definitions (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('once', 'recurring', 'permanent')),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  validation_kind TEXT NOT NULL CHECK (validation_kind IN ('manual_confirm', 'persistent_timer', 'habit_evidence')),
  habit_proof TEXT,
  habit_params_json TEXT,
  timer_target_sec INTEGER,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('facile', 'moyen', 'difficile')),
  recurrence_kind TEXT,
  recurrence_json TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')),
  active_instance_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_personal_quest_def_status ON personal_quest_definitions (status);

CREATE TABLE IF NOT EXISTS personal_quest_history (
  id TEXT PRIMARY KEY,
  definition_id TEXT NOT NULL REFERENCES personal_quest_definitions(id),
  occurrence_key TEXT NOT NULL,
  renewable_instance_id TEXT,
  completed_at TEXT NOT NULL,
  reward_gold INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  UNIQUE(definition_id, occurrence_key)
);

CREATE INDEX IF NOT EXISTS idx_personal_quest_hist_def ON personal_quest_history (definition_id, completed_at DESC);
`;

export default sql;