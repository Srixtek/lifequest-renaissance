const sql = `
ALTER TABLE quest_evidence_allocations ADD COLUMN weekly_bonus_share INTEGER;

CREATE TABLE IF NOT EXISTS economy_compensation_traces (
  id TEXT PRIMARY KEY,
  evidence_key TEXT NOT NULL,
  instance_id TEXT NOT NULL,
  scope TEXT NOT NULL,
  gross_gold INTEGER NOT NULL,
  wallet_reversed INTEGER NOT NULL,
  debt_gold INTEGER NOT NULL,
  reference_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_economy_comp_trace_evidence ON economy_compensation_traces (evidence_key);
CREATE INDEX IF NOT EXISTS idx_economy_comp_trace_instance ON economy_compensation_traces (instance_id);
`;

export default sql;