/** Permet une clôture volontaire d'intervalle (abstinence) sans déclarer vape / rechute. */
export const migration026VoluntaryMainCloseSql = `
CREATE TABLE vape_main_sessions_new (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'voided')),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_sec INTEGER,
  end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('vaped', 'voluntary')),
  original_ended_at TEXT,
  void_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO vape_main_sessions_new SELECT * FROM vape_main_sessions;
DROP TABLE vape_main_sessions;
ALTER TABLE vape_main_sessions_new RENAME TO vape_main_sessions;

CREATE UNIQUE INDEX idx_vape_main_one_active
  ON vape_main_sessions (status)
  WHERE status = 'active';
CREATE INDEX idx_vape_main_started ON vape_main_sessions (started_at);

CREATE TABLE porn_main_sessions_new (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'voided')),
  started_at TEXT NOT NULL,
  ended_at TEXT,
  duration_sec INTEGER,
  end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('relapsed', 'voluntary')),
  original_ended_at TEXT,
  void_reason TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
INSERT INTO porn_main_sessions_new SELECT * FROM porn_main_sessions;
DROP TABLE porn_main_sessions;
ALTER TABLE porn_main_sessions_new RENAME TO porn_main_sessions;

CREATE UNIQUE INDEX idx_porn_main_one_active
  ON porn_main_sessions (status)
  WHERE status = 'active';
CREATE INDEX idx_porn_main_started ON porn_main_sessions (started_at);
`;

const sql = migration026VoluntaryMainCloseSql;
export default sql;