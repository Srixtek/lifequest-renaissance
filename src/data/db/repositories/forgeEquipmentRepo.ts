import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';

type Conn = Db | SqlRunner;

export interface ForgedEquipmentRow {
  catalogId: string;
  upgradeLevel: number;
  craftedAt: string;
}

export async function getForgedEquipment(db: Conn, catalogId: string): Promise<ForgedEquipmentRow | null> {
  const r = await db.getFirstAsync<{ catalog_id: string; upgrade_level: number; crafted_at: string }>(
    `SELECT catalog_id, upgrade_level, crafted_at FROM forged_equipment WHERE catalog_id = ?`,
    catalogId,
  );
  if (!r) return null;
  return { catalogId: r.catalog_id, upgradeLevel: Number(r.upgrade_level), craftedAt: r.crafted_at };
}

export async function listForgedEquipment(db: Conn): Promise<ForgedEquipmentRow[]> {
  const rows = await db.getAllAsync<{ catalog_id: string; upgrade_level: number; crafted_at: string }>(
    `SELECT catalog_id, upgrade_level, crafted_at FROM forged_equipment ORDER BY crafted_at`,
  );
  return rows.map((r) => ({
    catalogId: r.catalog_id,
    upgradeLevel: Number(r.upgrade_level),
    craftedAt: r.crafted_at,
  }));
}

export async function insertForgedEquipment(db: Conn, catalogId: string, craftedAt: string): Promise<boolean> {
  try {
    await db.runAsync(
      `INSERT INTO forged_equipment (catalog_id, upgrade_level, crafted_at) VALUES (?, 0, ?)`,
      catalogId,
      craftedAt,
    );
    return true;
  } catch (err: unknown) {
    if (String((err as Error)?.message ?? err).toLowerCase().includes('unique')) return false;
    throw err;
  }
}

export async function setForgedUpgradeLevel(db: Conn, catalogId: string, level: number): Promise<void> {
  await db.runAsync(`UPDATE forged_equipment SET upgrade_level = ? WHERE catalog_id = ?`, level, catalogId);
}