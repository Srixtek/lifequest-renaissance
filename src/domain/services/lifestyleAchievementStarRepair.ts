import type { Db } from '../../data/db/client';
import { LIFESTYLE_ACHIEVEMENT_BY_ID } from '../../data/content/lifestyleAchievementsCatalog';
import * as lifestylePointsRepo from '../../data/db/repositories/lifestylePointsRepo';
import {
  lifestyleAchievementStarLedgerSuffix,
  lifestyleAchievementStarPoints,
  LIFESTYLE_ACHIEVEMENT_STAR_SCALE_VERSION,
} from '../economy/lifestyleAchievementStarPolicy';
import { achievementStarTierIndex } from './lifestyleAchievementService';
import { lifestylePointsLedgerKey } from './lifestylePointsService';
import { creditLifestyleAchievementStarInTx } from './lifestyleAchievementStarClaim';

/** Rétro-crédite le ledger pour les étoiles réclamées avant LOT 0 R3 (stars sans ligne ledger). */
export async function repairLegacyLifestyleAchievementStarCredits(db: Db): Promise<number> {
  const rows = await db.getAllAsync<{ achievement_id: string; stars_claimed_at: string }>(
    `SELECT achievement_id, stars_claimed_at FROM lifestyle_achievement_unlocks
     WHERE stars_claimed_at IS NOT NULL`,
  );
  let repaired = 0;
  for (const row of rows) {
    if (!LIFESTYLE_ACHIEVEMENT_BY_ID[row.achievement_id]) continue;
    const suffix = lifestyleAchievementStarLedgerSuffix(row.achievement_id);
    const idempotencyKey = lifestylePointsLedgerKey(suffix);
    if (await lifestylePointsRepo.hasIdempotencyKey(db, idempotencyKey)) continue;
    const tierIndex = achievementStarTierIndex(row.achievement_id);
    const amount = lifestyleAchievementStarPoints(tierIndex);
    if (amount <= 0) continue;
    const ins = await creditLifestyleAchievementStarInTx(db, {
      achievementId: row.achievement_id,
      amount,
      scaleVersion: LIFESTYLE_ACHIEVEMENT_STAR_SCALE_VERSION,
      occurredAt: row.stars_claimed_at,
      createdAt: row.stars_claimed_at,
    });
    if (ins > 0) repaired += 1;
  }
  return repaired;
}