import type { SqlRunner } from '../../data/db/sqlRunner';
import { LIFESTYLE_ACHIEVEMENT_BY_ID } from '../../data/content/lifestyleAchievementsCatalog';
import * as lifestylePointsRepo from '../../data/db/repositories/lifestylePointsRepo';
import { lifestyleAchievementStarLedgerSuffix } from '../economy/lifestyleAchievementStarPolicy';
import { lifestylePointsLedgerKey } from './lifestylePointsService';

type Conn = SqlRunner;

export async function creditLifestyleAchievementStarInTx(
  tx: Conn,
  opts: {
    achievementId: string;
    amount: number;
    scaleVersion: number;
    occurredAt: string;
    createdAt: string;
  },
): Promise<number> {
  if (opts.amount <= 0) return 0;
  const def = LIFESTYLE_ACHIEVEMENT_BY_ID[opts.achievementId];
  if (!def) return 0;
  const suffix = lifestyleAchievementStarLedgerSuffix(opts.achievementId);
  const ins = await lifestylePointsRepo.insertPoints(tx, {
    amount: opts.amount,
    category: 'autre',
    origin: `Étoile succès — ${def.title}`,
    evidenceKey: `lifestyle-achievement:${opts.achievementId}`,
    idempotencyKey: lifestylePointsLedgerKey(suffix),
    scaleVersion: opts.scaleVersion,
    occurredAt: opts.occurredAt,
    createdAt: opts.createdAt,
  });
  return ins.status === 'inserted' ? ins.amount : 0;
}