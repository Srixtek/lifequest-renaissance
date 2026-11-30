import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  FORGE_EQUIPMENT_BY_ID,
  forgeCraftKey,
  forgeCraftKeyLegacy,
  type ForgeEquipmentDef,
} from '../../data/content/forgeEquipmentCatalog';
import type { ForgedEquipmentRow } from '../../data/db/repositories/forgeEquipmentRepo';

type Conn = Db | SqlRunner;

const RESALE_RATIO = 0.5;

/** Somme des débits d'or liés au cycle d'acquisition (craft + upgrades). */
export async function sumForgeCycleGoldInvested(
  db: Conn,
  acquisitionCycleId: string,
  catalogId: string,
): Promise<number> {
  const legacy = acquisitionCycleId.startsWith('legacy:');
  const craftKey = legacy ? forgeCraftKeyLegacy(catalogId) : forgeCraftKey(acquisitionCycleId);
  const upgradePrefix = legacy
    ? `forge:upgrade:${catalogId}:+`
    : `forge:upgrade:${acquisitionCycleId}:+`;

  const row = await db.getFirstAsync<{ invested: number }>(
    `SELECT COALESCE(SUM(-amount), 0) AS invested
     FROM wallet_ledger
     WHERE resource = 'gold' AND amount < 0
       AND (idempotency_key = ? OR idempotency_key LIKE ?)`,
    craftKey,
    `${upgradePrefix}%`,
  );
  return Math.max(0, Number(row?.invested ?? 0));
}

/** Estimation catalogue si le ledger ne couvre pas (migration / tests). */
export function estimateForgeCatalogInvestment(def: ForgeEquipmentDef, upgradeLevel: number): number {
  let invested = def.craftGold;
  for (let i = 0; i < Math.min(upgradeLevel, def.upgradeGold.length); i += 1) {
    invested += def.upgradeGold[i] ?? 0;
  }
  return invested;
}

export async function forgeResaleGoldForRow(
  db: Conn,
  row: ForgedEquipmentRow,
  def: ForgeEquipmentDef,
): Promise<number | null> {
  if (def.resaleGold === 0) return 0;
  if (def.resaleGold != null && def.resaleGold > 0) return def.resaleGold;

  const invested = await sumForgeCycleGoldInvested(db, row.acquisitionCycleId, row.catalogId);
  if (invested <= 0) {
    if (row.acquisitionCycleId.startsWith('legacy:')) {
      const legacyInvest = estimateForgeCatalogInvestment(def, row.upgradeLevel);
      if (legacyInvest > 0) return Math.max(1, Math.floor(legacyInvest * RESALE_RATIO));
    }
    return null;
  }
  return Math.max(1, Math.floor(invested * RESALE_RATIO));
}

export async function forgeResaleGoldForCatalog(
  db: Conn,
  catalogId: string,
  upgradeLevel = 0,
  acquisitionCycleId?: string,
): Promise<number> {
  const def = FORGE_EQUIPMENT_BY_ID[catalogId];
  if (!def) return 0;
  if (acquisitionCycleId) {
    const rowResale = await forgeResaleGoldForRow(
      db,
      { catalogId, upgradeLevel, acquisitionCycleId } as ForgedEquipmentRow,
      def,
    );
    return rowResale ?? 0;
  }
  if (def.rarity === 'rare' || def.resaleGold != null) return def.resaleGold ?? 0;
  return Math.max(1, Math.floor(estimateForgeCatalogInvestment(def, upgradeLevel) * RESALE_RATIO));
}