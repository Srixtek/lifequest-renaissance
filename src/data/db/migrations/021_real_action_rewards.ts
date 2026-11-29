const sql = `
CREATE TABLE IF NOT EXISTS real_action_base_rewards (
  id TEXT PRIMARY KEY,
  evidence_key TEXT NOT NULL UNIQUE,
  evidence_group TEXT NOT NULL,
  source TEXT NOT NULL,
  action_kind TEXT NOT NULL,
  base_gold INTEGER NOT NULL,
  ledger_key TEXT NOT NULL UNIQUE,
  occurred_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_real_action_base_group
  ON real_action_base_rewards (evidence_group);

CREATE INDEX IF NOT EXISTS idx_real_action_base_occurred
  ON real_action_base_rewards (occurred_at);
`;

export default sql;