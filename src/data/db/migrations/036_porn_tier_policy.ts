const sql = `
ALTER TABLE porn_main_sessions ADD COLUMN tier_policy TEXT NOT NULL DEFAULT 'legacy_30m';
`;

export default sql;