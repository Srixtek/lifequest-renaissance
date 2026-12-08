const sql = `
CREATE TABLE IF NOT EXISTS lifestyle_points_ledger (
  id TEXT PRIMARY KEY,
  amount INTEGER NOT NULL,
  category TEXT NOT NULL,
  origin TEXT NOT NULL,
  evidence_key TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  compensation_ref TEXT,
  scale_version INTEGER NOT NULL DEFAULT 1,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_lifestyle_points_occurred
  ON lifestyle_points_ledger (occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_lifestyle_points_evidence
  ON lifestyle_points_ledger (evidence_key)
  WHERE evidence_key IS NOT NULL;
`;

export default sql;