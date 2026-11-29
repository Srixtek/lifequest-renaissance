import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import { hasPaidBaseReward } from './realActionRewardService';

type Conn = Db | SqlRunner;

/**
 * Attribution durable des preuves aux récompenses de missions (table `quest_evidence_claims`).
 * Une ligne n'existe qu'une fois l'or crédité (ou le plafond atteint) : la preuve est alors consommée pour toujours.
 * Les missions hebdomadaires (plusieurs preuves par instance) utilisent `quest_evidence_allocations` ; les deux tables
 * sont lues ensemble : une preuve consommée par l'une ne sert plus à l'autre.
 * Les services Sport / Proches / Divers refusent d'annuler ou de réécrire une preuve consommée.
 */
/**
 * Quête ou bonus ayant consommé la preuve, ou or de base réellement versé (> 0) : modification / annulation bloquées
 * (annulations complexes après paiement : V1-06J). Une simple ligne à 0 or (plafond atteint) ne verrouille PAS la preuve.
 */
export async function isEvidenceEconomicallyLocked(db: Conn, evidenceKey: string): Promise<boolean> {
  if (await isEvidencePaid(db, evidenceKey)) return true;
  return hasPaidBaseReward(db, evidenceKey);
}

export async function isEvidencePaid(db: Conn, evidenceKey: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT (SELECT COUNT(*) FROM quest_evidence_claims WHERE evidence_key = ?)
          + (SELECT COUNT(*) FROM quest_evidence_allocations WHERE evidence_key = ?) AS c`,
    evidenceKey,
    evidenceKey,
  );
  return Number(r?.c ?? 0) > 0;
}

export async function isEvidenceGroupPaid(db: Conn, evidenceGroup: string): Promise<boolean> {
  const r = await db.getFirstAsync<{ c: number }>(
    `SELECT (SELECT COUNT(*) FROM quest_evidence_claims WHERE evidence_group = ?)
          + (SELECT COUNT(*) FROM quest_evidence_allocations WHERE evidence_group = ?) AS c`,
    evidenceGroup,
    evidenceGroup,
  );
  return Number(r?.c ?? 0) > 0;
}

export async function insertEvidenceClaim(
  db: Conn,
  row: {
    id: string;
    evidenceKey: string;
    evidenceGroup: string;
    instanceId: string;
    source: string;
    goldCredited: number;
    claimedAt: string;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO quest_evidence_claims (id, evidence_key, evidence_group, instance_id, source, gold_credited, claimed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.evidenceKey,
    row.evidenceGroup,
    row.instanceId,
    row.source,
    row.goldCredited,
    row.claimedAt,
  );
}

export async function insertEvidenceAllocation(
  db: Conn,
  row: {
    id: string;
    evidenceKey: string;
    evidenceGroup: string;
    instanceId: string;
    source: string;
    claimedAt: string;
    weeklyBonusShare?: number | null;
  },
): Promise<void> {
  await db.runAsync(
    `INSERT INTO quest_evidence_allocations
       (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    row.id,
    row.evidenceKey,
    row.evidenceGroup,
    row.instanceId,
    row.source,
    row.claimedAt,
    row.weeklyBonusShare ?? null,
  );
}
