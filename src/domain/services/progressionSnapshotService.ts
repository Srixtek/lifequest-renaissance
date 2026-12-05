import type { Db } from '../../data/db/client';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import * as campaignRepo from '../../data/db/repositories/campaignRepo';
import { TABLES } from './backupManifest';

/** Empreinte logique de la progression — comparée avant/après backup, restore, migration. */
export interface ProgressionFingerprint {
  schemaMaxVersion: number;
  pseudo: string | null;
  goldBalance: number;
  shardBalance: number;
  totalXp: number;
  level: number;
  goalCount: number;
  walletLedgerRows: number;
  xpLedgerRows: number;
  inventoryRows: number;
  kingdomBuildingRows: number;
  campaignHighestUnlocked: number;
  tableRowCounts: Record<string, number>;
}

async function countTable(db: Db, table: string): Promise<number> {
  const row = await db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM ${table}`);
  return Number(row?.c ?? 0);
}

export async function buildProgressionFingerprint(db: Db): Promise<ProgressionFingerprint> {
  const schemaRow = await db.getFirstAsync<{ version: number }>(
    `SELECT MAX(version) AS version FROM schema_migrations`,
  );
  const profile = await db.getFirstAsync<{ pseudo: string }>(`SELECT pseudo FROM profiles LIMIT 1`);
  const character = await rpgRepo.getCharacter(db);
  const progress = await campaignRepo.getCampaignProgress(db);

  const tableRowCounts: Record<string, number> = {};
  for (const t of TABLES) {
    try {
      tableRowCounts[t] = await countTable(db, t);
    } catch {
      tableRowCounts[t] = -1;
    }
  }

  return {
    schemaMaxVersion: Number(schemaRow?.version ?? 0),
    pseudo: profile?.pseudo ?? null,
    goldBalance: await rpgRepo.getGoldBalance(db),
    shardBalance: character.shards,
    totalXp: character.totalXp,
    level: character.level,
    goalCount: tableRowCounts.goal_definitions ?? 0,
    walletLedgerRows: tableRowCounts.wallet_ledger ?? 0,
    xpLedgerRows: tableRowCounts.xp_ledger ?? 0,
    inventoryRows: tableRowCounts.inventory_items ?? 0,
    kingdomBuildingRows: tableRowCounts.kingdom_buildings ?? 0,
    campaignHighestUnlocked: progress.highestUnlocked,
    tableRowCounts,
  };
}

export function progressionFingerprintsEqual(a: ProgressionFingerprint, b: ProgressionFingerprint): boolean {
  const keys: (keyof ProgressionFingerprint)[] = [
    'schemaMaxVersion',
    'pseudo',
    'goldBalance',
    'shardBalance',
    'totalXp',
    'level',
    'goalCount',
    'walletLedgerRows',
    'xpLedgerRows',
    'inventoryRows',
    'kingdomBuildingRows',
    'campaignHighestUnlocked',
  ];
  for (const k of keys) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}