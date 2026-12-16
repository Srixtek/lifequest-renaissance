import type { Db } from '../../data/db/client';

export type LifestyleMasterpieceSnapshot = {
  pointsTotal: number;
  starsClaimedCount: number;
  journalEntries: number;
  goalCount: number;
  profilePseudo: string | null;
  profileDayStartHour: number;
  timezone: string | null;
  vapeSessions: number;
  challengeSessions: number;
  achievementUnlocks: number;
};

export async function buildLifestyleMasterpieceSnapshot(db: Db): Promise<LifestyleMasterpieceSnapshot> {
  const pointsRow = await db.getFirstAsync<{ v: number }>(
    `SELECT COALESCE(SUM(amount), 0) AS v FROM lifestyle_points_ledger`,
  );
  const starsRow = await db.getFirstAsync<{ v: number }>(
    `SELECT COUNT(*) AS v FROM lifestyle_achievement_unlocks WHERE stars_claimed_at IS NOT NULL`,
  );
  const journalRow = await db.getFirstAsync<{ v: number }>(`SELECT COUNT(*) AS v FROM journal_entries`);
  const goalRow = await db.getFirstAsync<{ v: number }>(
    `SELECT COUNT(*) AS v FROM goal_definitions WHERE status = 'active'`,
  );
  const profile = await db.getFirstAsync<{ pseudo: string; day_start_hour: number; timezone: string }>(
    `SELECT pseudo, day_start_hour, timezone FROM profiles LIMIT 1`,
  );
  const vapeRow = await db.getFirstAsync<{ v: number }>(`SELECT COUNT(*) AS v FROM vape_main_sessions`);
  const challengeRow = await db.getFirstAsync<{ v: number }>(`SELECT COUNT(*) AS v FROM challenge_sessions`);
  const unlockRow = await db.getFirstAsync<{ v: number }>(`SELECT COUNT(*) AS v FROM lifestyle_achievement_unlocks`);

  return {
    pointsTotal: pointsRow?.v ?? 0,
    starsClaimedCount: starsRow?.v ?? 0,
    journalEntries: journalRow?.v ?? 0,
    goalCount: goalRow?.v ?? 0,
    profilePseudo: profile?.pseudo ?? null,
    profileDayStartHour: profile?.day_start_hour ?? 4,
    timezone: profile?.timezone ?? null,
    vapeSessions: vapeRow?.v ?? 0,
    challengeSessions: challengeRow?.v ?? 0,
    achievementUnlocks: unlockRow?.v ?? 0,
  };
}

export function lifestyleMasterpieceSnapshotsEqual(
  a: LifestyleMasterpieceSnapshot,
  b: LifestyleMasterpieceSnapshot,
): boolean {
  return (
    a.pointsTotal === b.pointsTotal &&
    a.starsClaimedCount === b.starsClaimedCount &&
    a.journalEntries === b.journalEntries &&
    a.goalCount === b.goalCount &&
    a.profilePseudo === b.profilePseudo &&
    a.profileDayStartHour === b.profileDayStartHour &&
    a.timezone === b.timezone &&
    a.vapeSessions === b.vapeSessions &&
    a.challengeSessions === b.challengeSessions &&
    a.achievementUnlocks === b.achievementUnlocks
  );
}