import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';

type Conn = Db | SqlRunner;

export type LifestyleAchievementUnlock = {
  achievementId: string;
  catalogVersion: number;
  unlockedAt: string;
};

export async function listUnlocks(db: Conn): Promise<LifestyleAchievementUnlock[]> {
  const rows = await db.getAllAsync<{
    achievement_id: string;
    catalog_version: number;
    unlocked_at: string;
  }>(`SELECT achievement_id, catalog_version, unlocked_at FROM lifestyle_achievement_unlocks ORDER BY unlocked_at ASC`);
  return rows.map((r) => ({
    achievementId: r.achievement_id,
    catalogVersion: r.catalog_version,
    unlockedAt: r.unlocked_at,
  }));
}

export async function hasUnlock(db: Conn, achievementId: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM lifestyle_achievement_unlocks WHERE achievement_id = ?`,
    achievementId,
  );
  return Number(row?.c ?? 0) > 0;
}

export async function insertUnlock(
  db: Conn,
  achievementId: string,
  catalogVersion: number,
  unlockedAt: string,
): Promise<boolean> {
  const exists = await hasUnlock(db, achievementId);
  if (exists) return false;
  await db.runAsync(
    `INSERT INTO lifestyle_achievement_unlocks (achievement_id, catalog_version, unlocked_at) VALUES (?, ?, ?)`,
    achievementId,
    catalogVersion,
    unlockedAt,
  );
  return true;
}