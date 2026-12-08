export default `
CREATE TABLE IF NOT EXISTS lifestyle_routines (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '☀️',
  color TEXT NOT NULL DEFAULT '#6B8F71',
  description TEXT,
  weekdays_mask INTEGER NOT NULL DEFAULT 127,
  hint_time TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  archived_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_lifestyle_routines_status ON lifestyle_routines (status, sort_order);

CREATE TABLE IF NOT EXISTS lifestyle_routine_steps (
  id TEXT PRIMARY KEY NOT NULL,
  routine_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  step_type TEXT NOT NULL,
  title TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  FOREIGN KEY (routine_id) REFERENCES lifestyle_routines(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lifestyle_routine_steps_routine ON lifestyle_routine_steps (routine_id, sort_order);

CREATE TABLE IF NOT EXISTS lifestyle_routine_runs (
  id TEXT PRIMARY KEY NOT NULL,
  routine_id TEXT NOT NULL,
  local_date TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (routine_id, local_date),
  FOREIGN KEY (routine_id) REFERENCES lifestyle_routines(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_lifestyle_routine_runs_date ON lifestyle_routine_runs (local_date, status);

CREATE TABLE IF NOT EXISTS lifestyle_routine_step_states (
  run_id TEXT NOT NULL,
  step_id TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  PRIMARY KEY (run_id, step_id),
  FOREIGN KEY (run_id) REFERENCES lifestyle_routine_runs(id) ON DELETE CASCADE,
  FOREIGN KEY (step_id) REFERENCES lifestyle_routine_steps(id) ON DELETE CASCADE
);
`;