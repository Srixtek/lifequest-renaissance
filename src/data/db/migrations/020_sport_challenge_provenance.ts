/** Lie les séances journal issues d’un défi sport confirmé (évite double comptage journal + chrono). */
const sql = `
ALTER TABLE sport_sessions ADD COLUMN source_challenge_id TEXT REFERENCES challenge_sessions(id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_sport_sessions_source_challenge
  ON sport_sessions (source_challenge_id)
  WHERE source_challenge_id IS NOT NULL;
`;

export default sql;