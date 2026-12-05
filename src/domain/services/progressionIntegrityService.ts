import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import * as profileRepo from '../../data/db/repositories/profileRepo';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import * as xpRepo from '../../data/db/repositories/xpRepo';
import { syncRetroSkillPoints } from './heroSkillService';
import type { ClassId } from '../models/types';

type Conn = Db | SqlRunner;

export interface ProgressionDriftReport {
  xpLedgerTotal: number;
  characterTotalXp: number;
  xpDrift: number;
  goldLedger: number;
  shardColumn: number;
  shardLedger: number;
  shardDrift: number;
  kingdomBuildingRows: number;
}

export interface ProgressionReconcileResult {
  xpSynced: boolean;
  shardsSynced: boolean;
  skillsRegularized: boolean;
}

export async function measureProgressionDrift(db: Conn): Promise<ProgressionDriftReport> {
  const char = await rpgRepo.getCharacter(db);
  const xpLedgerTotal = await xpRepo.sumXp(db);
  const shardRow = await db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE resource = 'shards'`,
  );
  const shardLedger = Number(shardRow?.s ?? 0);
  const buildingRow = await db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM kingdom_buildings`,
  );
  return {
    xpLedgerTotal,
    characterTotalXp: char.totalXp,
    xpDrift: xpLedgerTotal - char.totalXp,
    goldLedger: await rpgRepo.getGoldBalance(db),
    shardColumn: char.shards,
    shardLedger,
    shardDrift: shardLedger - char.shards,
    kingdomBuildingRows: Number(buildingRow?.c ?? 0),
  };
}

/**
 * Réconciliation non destructive au démarrage : aligne caches XP/éclats sur les ledgers,
 * régularise les compétences hors budget — sans crédit d'or gratuit ni reset royaume.
 */
export async function reconcileProgressionOnStartup(db: Db): Promise<ProgressionReconcileResult> {
  const before = await measureProgressionDrift(db);
  let xpSynced = false;
  if (before.xpDrift !== 0) {
    await xpRepo.refreshCharacterFromLedger(db);
    xpSynced = true;
  }
  let shardsSynced = false;
  if (before.shardDrift !== 0) {
    const next = before.shardLedger;
    await db.runAsync('UPDATE character_progress SET shards = ? WHERE id = 1', next);
    shardsSynced = true;
  }
  let skillsRegularized = false;
  const profile = await profileRepo.getProfile(db);
  const classId = (profile?.classId ?? 'rodeur') as ClassId;
  const rowsBefore = await db.getAllAsync<{ node_id: string }>(
    `SELECT node_id FROM hero_skill_unlocks WHERE class_id = ?`,
    classId,
  );
  await syncRetroSkillPoints(db, classId);
  const rowsAfter = await db.getAllAsync<{ node_id: string }>(
    `SELECT node_id FROM hero_skill_unlocks WHERE class_id = ?`,
    classId,
  );
  skillsRegularized = rowsBefore.length !== rowsAfter.length;

  return { xpSynced, shardsSynced, skillsRegularized };
}

/** Patch léger du store après écriture économique (pas de reload des objectifs). */
export async function loadEconomySnapshot(db: Conn): Promise<{
  character: Awaited<ReturnType<typeof rpgRepo.getCharacter>>;
  goldBalance: number;
  shardBalance: number;
}> {
  await xpRepo.refreshCharacterFromLedger(db);
  const character = await rpgRepo.getCharacter(db);
  const goldBalance = await rpgRepo.getGoldBalance(db);
  return { character, goldBalance, shardBalance: character.shards };
}