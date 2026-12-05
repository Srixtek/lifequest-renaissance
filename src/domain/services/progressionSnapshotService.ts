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

export function digestTableRows(rows: Record<string, unknown>[]): string {
  const sorted = [...rows].sort((a, b) => stableSerializeRow(a).localeCompare(stableSerializeRow(b)));
  return sorted.map((r) => stableSerializeRow(r)).join('\n');
}

export async function digestTableContentFromRows(rows: Record<string, unknown>[]): Promise<string> {
  return sha256HexUtf8(digestTableRows(rows));
}

async function digestTableContent(db: Db, table: string): Promise<string> {
  const rows = await db.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
  const serialized = rows
    .map((r) => stableSerializeRow(r))
    .sort((a, b) => a.localeCompare(b))
    .join('\n');
  return sha256HexUtf8(serialized);
}

export async function buildCanonicalProgressionSha256FromData(
  data: Record<string, any[]>,
): Promise<string> {
  const parts: string[] = [];
  for (const t of PROGRESSION_DIGEST_TABLES) {
    const rows = (data[t] ?? []) as Record<string, unknown>[];
    const digest = await digestTableContentFromRows(rows);
    parts.push(`${t}:${digest}`);
  }
  return sha256HexUtf8(parts.join('|'));
}

export async function buildCanonicalProgressionSha256(db: Db): Promise<string> {
  const parts: string[] = [];
  for (const t of PROGRESSION_DIGEST_TABLES) {
    parts.push(`${t}:${await digestTableContent(db, t)}`);
  }
  return sha256HexUtf8(parts.join('|'));
}

function goldBalanceFromWalletRows(rows: Record<string, unknown>[]): number {
  return rows
    .filter(
      (r) =>
        r.resource === 'gold' &&
        !String(r.idempotency_key ?? '').startsWith('compensation:debt-repay:'),
    )
    .reduce((s, r) => s + Number(r.amount ?? 0), 0);
}

function schemaMaxFromMigrations(rows: Record<string, unknown>[]): number {
  return rows.reduce((m, r) => Math.max(m, Number(r.version ?? 0)), 0);
}

function campaignHighestFromData(rows: Record<string, unknown>[]): number {
  if (!rows.length) return 0;
  return Number(rows[0]?.highest_unlocked ?? 0);
}

export async function buildProgressionFingerprintFromData(
  data: Record<string, any[]>,
): Promise<ProgressionFingerprint> {
  const tableRowCounts: Record<string, number> = {};
  for (const t of TABLES) {
    tableRowCounts[t] = data[t]?.length ?? 0;
  }
  const profile = data.profiles?.[0] as Record<string, unknown> | undefined;
  const character = data.character_progress?.[0] as Record<string, unknown> | undefined;
  const walletRows = (data.wallet_ledger ?? []) as Record<string, unknown>[];

  return {
    schemaMaxVersion: schemaMaxFromMigrations((data.schema_migrations ?? []) as Record<string, unknown>[]),
    pseudo: profile?.pseudo != null ? String(profile.pseudo) : null,
    goldBalance: goldBalanceFromWalletRows(walletRows),
    shardBalance: Number(character?.shards ?? 0),
    totalXp: Number(character?.total_xp ?? 0),
    level: Number(character?.level ?? 0),
    goalCount: tableRowCounts.goal_definitions ?? 0,
    walletLedgerRows: tableRowCounts.wallet_ledger ?? 0,
    xpLedgerRows: tableRowCounts.xp_ledger ?? 0,
    inventoryRows: tableRowCounts.inventory_items ?? 0,
    kingdomBuildingRows: tableRowCounts.kingdom_buildings ?? 0,
    campaignHighestUnlocked: campaignHighestFromData(
      (data.kingdom_campaign ?? []) as Record<string, unknown>[],
    ),
    contentSha256: await buildCanonicalProgressionSha256FromData(data),
    tableRowCounts,
  };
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