import type { Db } from '../client';
import type { SqlRunner } from '../sqlRunner';

type Conn = Db | SqlRunner;

export type LifestyleAchievementUnlock = {
  achievementId: string;
  catalogVersion: number;
  unlockedAt: string;
  starsClaimedAt: string | null;
};

export async function listUnlocks(db: Conn): Promise<LifestyleAchievementUnlock[]> {
  const rows = await db.getAllAsync<{
    achievement_id: string;
    catalog_version: number;
    unlocked_at: string;
    stars_claimed_at: string | null;
  }>(
    `SELECT achievement_id, catalog_version, unlocked_at, stars_claimed_at FROM lifestyle_achievement_unlocks ORDER BY unlocked_at ASC`,
  );
  return rows.map((r) => ({
    achievementId: r.achievement_id,
    catalogVersion: r.catalog_version,
    unlockedAt: r.unlocked_at,
    starsClaimedAt: r.stars_claimed_at,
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
    `INSERT INTO lifestyle_achievement_unlocks (achievement_id, catalog_version, unlocked_at, stars_claimed_at) VALUES (?, ?, ?, NULL)`,
    achievementId,
    catalogVersion,
    unlockedAt,
  );
  return true;
}

export async function claimAchievementStars(db: Conn, achievementId: string, claimedAt: string): Promise<boolean> {
  const row = await db.getFirstAsync<{ stars_claimed_at: string | null }>(
    `SELECT stars_claimed_at FROM lifestyle_achievement_unlocks WHERE achievement_id = ?`,
    achievementId,
  );
  if (!row) return false;
  if (row.stars_claimed_at) return false;
  await db.runAsync(
    `UPDATE lifestyle_achievement_unlocks SET stars_claimed_at = ? WHERE achievement_id = ?`,
    claimedAt,
    achievementId,
  );
  return true;
}

export async function countUnclaimedStars(db: Conn): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM lifestyle_achievement_unlocks WHERE stars_claimed_at IS NULL`,
  );
  return Number(row?.c ?? 0);
}