const sql = `
INSERT OR IGNORE INTO kingdom_buildings (building_id, level, updated_at)
VALUES
  ('bastion', 0, '1970-01-01T00:00:00.000Z'),
  ('remparts', 0, '1970-01-01T00:00:00.000Z'),
  ('training', 0, '1970-01-01T00:00:00.000Z');
`;

export default sql;