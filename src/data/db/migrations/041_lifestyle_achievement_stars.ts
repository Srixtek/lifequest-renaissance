const sql = `
ALTER TABLE lifestyle_achievement_unlocks ADD COLUMN stars_claimed_at TEXT;

UPDATE lifestyle_achievement_unlocks
SET stars_claimed_at = unlocked_at
WHERE stars_claimed_at IS NULL;
`;

export default sql;