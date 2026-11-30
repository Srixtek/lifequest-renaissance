import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';

type Conn = Db | SqlRunner;

export interface ForgedEquipmentRow {
  catalogId: string;
  upgradeLevel: number;
  craftedAt: string;
  acquisitionCycleId: string;
  isFavorite: boolean;
  isProtected: boolean;
}

function mapRow(r: {
  catalog_id: string;
  upgrade_level: number;
  crafted_at: string;
  acquisition_cycle_id: string;
  is_favorite: number;
  is_protected: number;
}): ForgedEquipmentRow {
  return {
    catalogId: r.catalog_id,
    upgradeLevel: Number(r.upgrade_level),
    craftedAt: r.crafted_at,
    acquisitionCycleId: r.acquisition_cycle_id,
    isFavorite: !!r.is_favorite,
    isProtected: !!r.is_protected,
  };
}

export async function getForgedEquipment(db: Conn, catalogId: string): Promise<ForgedEquipmentRow | null> {
  const r = await db.getFirstAsync<{
    catalog_id: string;
    upgrade_level: number;
    crafted_at: string;
    acquisition_cycle_id: string;
    is_favorite: number;
    is_protected: number;
  }>(
    `SELECT catalog_id, upgrade_level, crafted_at, acquisition_cycle_id, is_favorite, is_protected
     FROM forged_equipment WHERE catalog_id = ?`,
    catalogId,
  );
  if (!r) return null;
  return mapRow(r);
}

export async function listForgedEquipment(db: Conn): Promise<ForgedEquipmentRow[]> {
  const rows = await db.getAllAsync<{
    catalog_id: string;
    upgrade_level: number;
    crafted_at: string;
    acquisition_cycle_id: string;
    is_favorite: number;
    is_protected: number;
  }>(
    `SELECT catalog_id, upgrade_level, crafted_at, acquisition_cycle_id, is_favorite, is_protected
     FROM forged_equipment ORDER BY is_favorite DESC, crafted_at`,
  );
  return rows.map(mapRow);
}

export async function insertForgedEquipment(
  db: Conn,
  catalogId: string,
  craftedAt: string,
  acquisitionCycleId: string,
): Promise<boolean> {
  try {
    await db.runAsync(
      `INSERT INTO forged_equipment (catalog_id, upgrade_level, crafted_at, acquisition_cycle_id, is_favorite, is_protected)
       VALUES (?, 0, ?, ?, 0, 0)`,
      catalogId,
      craftedAt,
      acquisitionCycleId,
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

export async function setForgedFavorite(db: Conn, catalogId: string, favorite: boolean): Promise<void> {
  await db.runAsync(`UPDATE forged_equipment SET is_favorite = ? WHERE catalog_id = ?`, favorite ? 1 : 0, catalogId);
}

export async function setForgedProtected(db: Conn, catalogId: string, prot: boolean): Promise<void> {
  await db.runAsync(`UPDATE forged_equipment SET is_protected = ? WHERE catalog_id = ?`, prot ? 1 : 0, catalogId);
}

export async function deleteForgedEquipment(db: Conn, catalogId: string): Promise<boolean> {
  const r = await db.runAsync(`DELETE FROM forged_equipment WHERE catalog_id = ?`, catalogId);
  return (r.changes ?? 0) > 0;
}