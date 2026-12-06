import type { SqlRunner } from '../../data/db/sqlRunner';

/** Récompenses de base Divers (toutes activités + libellés confondus) par jour logique profil. */
export const DIVERS_MAX_REWARDED_BASE_PER_DAY = 3;

export async function countDiversPaidBaseRewardsLogicalDay(db: SqlRunner, localDate: string): Promise<number> {
  const r = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) AS n FROM real_action_base_rewards
     WHERE source = 'divers' AND base_gold > 0 AND evidence_group LIKE ?`,
    `divers:${localDate}:%`,
  );
  return Number(r?.n ?? 0);
}