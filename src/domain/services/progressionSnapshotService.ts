import type { Db } from '../../data/db/client';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import * as campaignRepo from '../../data/db/repositories/campaignRepo';
import { PROGRESSION_DIGEST_TABLES, TABLES } from './backupManifest';
import { sha256HexUtf8 } from './backupDigest';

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
  /** SHA-256 canonique du contenu des tables métier (tri stable). */
  contentSha256: string;
  tableRowCounts: Record<string, number>;
}

function stableSerializeRow(row: Record<string, unknown>): string {
  const keys = Object.keys(row).sort();
  return JSON.stringify(keys.map((k) => [k, row[k]]));
}

async function digestTableContent(db: Db, table: string): Promise<string> {
  try {
    const rows = await db.getAllAsync<Record<string, unknown>>(
      `SELECT * FROM ${table} ORDER BY COALESCE(id, rowid)`,
    );
    return sha256HexUtf8(rows.map((r) => stableSerializeRow(r)).join('\n'));
  } catch {
    return sha256HexUtf8(`__missing__:${table}`);
  }
}

export async function buildCanonicalProgressionSha256(db: Db): Promise<string> {
  const parts: string[] = [];
  for (const t of PROGRESSION_DIGEST_TABLES) {
    parts.push(`${t}:${await digestTableContent(db, t)}`);
  }
  return sha256HexUtf8(parts.join('|'));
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
    contentSha256: await buildCanonicalProgressionSha256(db),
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
    'contentSha256',
  ];
  for (const k of keys) {
    if (a[k] !== b[k]) return false;
  }
  return true;
}