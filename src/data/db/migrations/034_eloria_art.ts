const sql = `
ALTER TABLE kingdom_combat ADD COLUMN potion_guard_turns INTEGER NOT NULL DEFAULT 0;
`;

export default sql;