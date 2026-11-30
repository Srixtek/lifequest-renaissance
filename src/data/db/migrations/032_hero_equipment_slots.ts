const sql = `
INSERT OR IGNORE INTO equipment_slots (slot, item_id) VALUES ('head', NULL);
INSERT OR IGNORE INTO equipment_slots (slot, item_id) VALUES ('feet', NULL);

ALTER TABLE forged_equipment ADD COLUMN acquisition_cycle_id TEXT;
ALTER TABLE forged_equipment ADD COLUMN is_favorite INTEGER NOT NULL DEFAULT 0;
ALTER TABLE forged_equipment ADD COLUMN is_protected INTEGER NOT NULL DEFAULT 0;

UPDATE forged_equipment
SET acquisition_cycle_id = 'legacy:' || catalog_id
WHERE acquisition_cycle_id IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_forged_acquisition_cycle
  ON forged_equipment(acquisition_cycle_id);
`;

export default sql;