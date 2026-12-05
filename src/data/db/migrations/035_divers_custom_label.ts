const sql = `
ALTER TABLE divers_completions ADD COLUMN custom_label TEXT;
`;

export default sql;