const sql = `
CREATE TABLE IF NOT EXISTS alcohol_abstinence_sessions (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'voided')),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_sec INTEGER,
  end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('drank', 'voluntary')),
  original_ended_at TEXT,
  void_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_alcohol_abstinence_one_active
  ON alcohol_abstinence_sessions (status)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_alcohol_abstinence_started ON alcohol_abstinence_sessions (started_at);

CREATE TABLE IF NOT EXISTS alcohol_abstinence_claims (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('step', 'record')),
  session_id TEXT NOT NULL REFERENCES alcohol_abstinence_sessions(id),
  step INTEGER NOT NULL,
  requested_gold INTEGER NOT NULL,
  granted_gold INTEGER NOT NULL,
  ledger_key TEXT NOT NULL UNIQUE,
  claimed_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_alcohol_abstinence_claims_step
  ON alcohol_abstinence_claims (session_id, step)
  WHERE kind = 'step';

CREATE UNIQUE INDEX IF NOT EXISTS idx_alcohol_abstinence_claims_record
  ON alcohol_abstinence_claims (step)
  WHERE kind = 'record';

CREATE TABLE IF NOT EXISTS alcohol_abstinence_events (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  session_id TEXT,
  occurred_at TEXT NOT NULL,
  payload_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_alcohol_abstinence_events_at ON alcohol_abstinence_events (occurred_at);
`;

export default sql;