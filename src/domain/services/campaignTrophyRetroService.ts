import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';

type Conn = Db | SqlRunner;
import * as campaignRepo from '../../data/db/repositories/campaignRepo';
import { ELORIA_CAMPAIGN_STAGES, REGIONAL_BOSS_TROPHY_BY_STAGE } from '../../data/content/eloriaCampaign';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';

/** Accorde les trophées régionaux manquants pour les boss déjà vaincus (rétro uniquement). */
export async function grantMissingBossTrophies(db: Conn): Promise<number> {
  const progress = await campaignRepo.getCampaignProgress(db);
  let granted = 0;
  for (const stage of ELORIA_CAMPAIGN_STAGES) {
    if (stage.number % 10 !== 0) continue;
    if (!progress.clearedStageIds.includes(stage.id)) continue;
    const trophy = REGIONAL_BOSS_TROPHY_BY_STAGE[stage.number];
    if (!trophy) continue;
    const tr = await rpgRepo.grantItemOnce(db, trophy.itemId);
    if (tr === 'granted') granted += 1;
  }
  return granted;
}