const sql = `
CREATE TABLE IF NOT EXISTS gold_compensation_debt (
  id TEXT PRIMARY KEY,
  reference_key TEXT NOT NULL,
  amount_owed INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_gold_compensation_debt_ref
  ON gold_compensation_debt (reference_key);
`;

export default sql;