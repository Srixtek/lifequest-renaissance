export const migration023PornTablesSql = `
CREATE TABLE IF NOT EXISTS porn_main_sessions (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'voided')),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_sec INTEGER,
  end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('relapsed')),
  original_ended_at TEXT,
  void_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_porn_main_one_active
  ON porn_main_sessions (status)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_porn_main_started ON porn_main_sessions (started_at);

CREATE TABLE IF NOT EXISTS porn_main_claims (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('step', 'record')),
  session_id TEXT NOT NULL REFERENCES porn_main_sessions(id),
  step INTEGER NOT NULL,
  requested_gold INTEGER NOT NULL,
  granted_gold INTEGER NOT NULL,
  ledger_key TEXT NOT NULL UNIQUE,
  claimed_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_porn_claims_step
  ON porn_main_claims (session_id, step)
  WHERE kind = 'step';

CREATE UNIQUE INDEX IF NOT EXISTS idx_porn_claims_record
  ON porn_main_claims (step)
  WHERE kind = 'record';

CREATE TABLE IF NOT EXISTS porn_events (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  session_id TEXT,
  attempt_id TEXT,
  occurred_at TEXT NOT NULL,
  payload_json TEXT
);

CREATE INDEX IF NOT EXISTS idx_porn_events_at ON porn_events (occurred_at);
`;

export const migration023ChallengeRebuildSql = `
DROP TABLE IF EXISTS challenge_sessions_new;
CREATE TABLE challenge_sessions_new (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('no_vape', 'no_screen', 'sport', 'no_porn')),
  started_utc TEXT NOT NULL,
  ended_utc TEXT,
  target_duration_sec INTEGER,
  state TEXT NOT NULL DEFAULT 'running' CHECK (state IN ('running', 'completed', 'interrupted')),
  duration_sec INTEGER NOT NULL DEFAULT 0,
  user_confirmed INTEGER NOT NULL DEFAULT 0,
  user_confirmed_duration_sec INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  sport_activity_id TEXT
);
INSERT INTO challenge_sessions_new
  (id, type, started_utc, ended_utc, target_duration_sec, state, duration_sec, user_confirmed,
   user_confirmed_duration_sec, created_at, updated_at, sport_activity_id)
SELECT id, type, started_utc, ended_utc, target_duration_sec, state, duration_sec, user_confirmed,
  user_confirmed_duration_sec, created_at, updated_at, sport_activity_id
FROM challenge_sessions;
DROP TABLE challenge_sessions;
ALTER TABLE challenge_sessions_new RENAME TO challenge_sessions;
CREATE UNIQUE INDEX IF NOT EXISTS idx_challenge_sessions_one_running_per_type
  ON challenge_sessions (type)
  WHERE state = 'running';
`;

/** Compat import unique : tables porn uniquement. */
const sql = migration023PornTablesSql;
export default sql;

export async function challengeSessionsSupportsNoPorn(db: {
  getFirstAsync<T>(sql: string, ...params: unknown[]): Promise<T | null>;
}): Promise<boolean> {
  const row = await db.getFirstAsync<{ sql: string }>(
    `SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'challenge_sessions'`,
  );
  return !!row?.sql?.includes('no_porn');
}