import type { SqlRunner } from '../sqlRunner';
import type { Db } from '../client';
import { createId } from '../../../utils/id';
import { requestProgressionEconomySync } from '../../../domain/services/progressionUiSync';
import { settleGoldDebtsFromCredit } from '../../../domain/services/goldCompensationDebtService';
import type { CharacterProgress, EquipmentSlot, InventoryItem } from '../../../domain/models/types';

type Conn = Db | SqlRunner;

/** État vide (ex. après réinitialisation volontaire) — évite les crashs restore / empreinte. */
export const EMPTY_CHARACTER_PROGRESS: CharacterProgress = {
  level: 0,
  totalXp: 0,
  shards: 0,
  campLevel: 0,
  storyFlagsJson: '{}',
};

export async function getCharacter(db: Conn): Promise<CharacterProgress> {
  const r = await db.getFirstAsync<any>('SELECT * FROM character_progress WHERE id = 1');
  if (!r) {
    return { ...EMPTY_CHARACTER_PROGRESS };
  }
  return {
    level: r.level,
    totalXp: r.total_xp,
    shards: r.shards,
    campLevel: r.camp_level,
    storyFlagsJson: r.story_flags_json ?? '{}',
  };
}

export async function addShards(db: Conn, amount: number, reason: string, idempotencyKey: string): Promise<boolean> {
  try {
    await db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES (?, 'shards', ?, ?, ?, ?)`,
      `wal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      amount,
      reason,
      idempotencyKey,
      new Date().toISOString(),
    );
    await db.runAsync('UPDATE character_progress SET shards = shards + ? WHERE id = 1', amount);
    requestProgressionEconomySync();
    return true;
  } catch (err: unknown) {
    if (String((err as Error)?.message ?? err).toLowerCase().includes('unique')) return false;
    throw err;
  }
}

export async function spendShards(db: Conn, amount: number, reason: string, idempotencyKey: string): Promise<boolean> {
  const c = await getCharacter(db);
  if (c.shards < amount) return false;
  return addShards(db, -amount, reason, idempotencyKey);
}

export async function setCampLevel(db: Conn, level: number): Promise<void> {
  await db.runAsync('UPDATE character_progress SET camp_level = ? WHERE id = 1', level);
}

export async function listInventory(db: Conn): Promise<InventoryItem[]> {
  const rows = await db.getAllAsync<any>('SELECT * FROM inventory_items ORDER BY acquired_at');
  return rows.map((r) => ({
    id: r.id,
    itemId: r.item_id,
    quantity: r.quantity,
    acquiredAt: r.acquired_at,
  }));
}

export async function grantItem(db: Conn, itemId: string): Promise<void> {
  const existing = await db.getFirstAsync<any>('SELECT * FROM inventory_items WHERE item_id = ?', itemId);
  if (existing) {
    await db.runAsync('UPDATE inventory_items SET quantity = quantity + 1 WHERE item_id = ?', itemId);
  } else {
    await db.runAsync(
      `INSERT INTO inventory_items (id, item_id, quantity, acquired_at) VALUES (?, ?, 1, ?)`,
      `inv_${itemId}`,
      itemId,
      new Date().toISOString(),
    );
  }
}

/** Trophées uniques : une seule unité en inventaire (idempotent). */
export async function grantItemOnce(db: Conn, itemId: string): Promise<'granted' | 'duplicate'> {
  const existing = await db.getFirstAsync<{ quantity: number }>(
    'SELECT quantity FROM inventory_items WHERE item_id = ?',
    itemId,
  );
  if (existing) return 'duplicate';
  await db.runAsync(
    `INSERT INTO inventory_items (id, item_id, quantity, acquired_at) VALUES (?, ?, 1, ?)`,
    `inv_${itemId}`,
    itemId,
    new Date().toISOString(),
  );
  return 'granted';
}

export async function listEquipment(db: Conn): Promise<EquipmentSlot[]> {
  const rows = await db.getAllAsync<any>('SELECT * FROM equipment_slots');
  return rows.map((r) => ({ slot: r.slot, itemId: r.item_id }));
}

export async function equipItem(db: Conn, slot: string, itemId: string | null): Promise<void> {
  await db.runAsync('UPDATE equipment_slots SET item_id = ? WHERE slot = ?', itemId, slot);
}

export async function getAdventure(db: Conn): Promise<{ currentNode: string; visited: string[]; choiceLog: any[] }> {
  const r = await db.getFirstAsync<any>('SELECT * FROM adventure_state WHERE id = 1');
  return {
    currentNode: r.current_node,
    visited: JSON.parse(r.visited_json || '[]'),
    choiceLog: JSON.parse(r.choice_log_json || '[]'),
  };
}

export async function setAdventure(
  db: Conn,
  currentNode: string,
  visited: string[],
  choiceLog: any[],
): Promise<void> {
  await db.runAsync(
    `UPDATE adventure_state SET current_node = ?, visited_json = ?, choice_log_json = ? WHERE id = 1`,
    currentNode,
    JSON.stringify(visited),
    JSON.stringify(choiceLog),
  );
}

export async function getFlag(db: Conn, key: string): Promise<string | null> {
  const r = await db.getFirstAsync<{ value: string }>('SELECT value FROM story_flags WHERE key = ?', key);
  return r?.value ?? null;
}

export async function setFlag(db: Conn, key: string, value: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO story_flags (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
    key,
    value,
  );
}

export const GOLD_RESOURCE = 'gold';

/** Solde d'or = somme du ledger append-only (aucune colonne de cache). */
export async function getGoldBalance(db: Conn): Promise<number> {
  const r = await db.getFirstAsync<{ s: number | null }>(
    `SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger
     WHERE resource = 'gold'
       AND idempotency_key NOT LIKE 'compensation:debt-repay:%'`,
  );
  return Number(r?.s ?? 0);
}

/**
 * Crédite de l'or une seule fois par clé d'idempotence. Appeler dans une transaction du parent.
 * Un montant non entier ou <= 0 est refusé (l'or n'est pas dépensable en 004C-1).
 */
export type SpendGoldResult = 'spent' | 'insufficient' | 'duplicate';

/** Débit d'or atomique : solde vérifié, montant strictement positif, ledger négatif. */
export async function spendGold(
  db: Conn,
  amount: number,
  reason: string,
  idempotencyKey: string,
  createdAt: string = new Date().toISOString(),
): Promise<SpendGoldResult> {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Montant de dépense invalide');
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM wallet_ledger WHERE idempotency_key = ?',
    idempotencyKey,
  );
  if (existing) return 'duplicate';
  const balance = await getGoldBalance(db);
  if (balance < amount) return 'insufficient';
  try {
    await db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES (?, 'gold', ?, ?, ?, ?)`,
      createId('wal'),
      -amount,
      reason,
      idempotencyKey,
      createdAt,
    );
    requestProgressionEconomySync();
    return 'spent';
  } catch (err: unknown) {
    if (String((err as Error)?.message ?? err).toLowerCase().includes('unique')) return 'duplicate';
    throw err;
  }
}

export type GoldCreditResult =
  | { status: 'duplicate' }
  | { status: 'inserted'; gross: number; netCredited: number; debtSettled: number };

export async function creditGold(
  db: Conn,
  amount: number,
  reason: string,
  idempotencyKey: string,
  createdAt: string = new Date().toISOString(),
): Promise<GoldCreditResult> {
  if (!Number.isInteger(amount) || amount <= 0) throw new Error('Montant d\'or invalide');
  const existing = await db.getFirstAsync<{ id: string }>(
    'SELECT id FROM wallet_ledger WHERE idempotency_key = ?',
    idempotencyKey,
  );
  if (existing) return { status: 'duplicate' };
  try {
    const { netCredited, debtSettled } = await settleGoldDebtsFromCredit(db, amount, idempotencyKey, reason, createdAt);
    if (netCredited > 0) {
      await db.runAsync(
        `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
         VALUES (?, 'gold', ?, ?, ?, ?)`,
        createId('wal'),
        netCredited,
        reason,
        idempotencyKey,
        createdAt,
      );
    } else {
      await db.runAsync(
        `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
         VALUES (?, 'gold', 0, ?, ?, ?)`,
        createId('wal'),
        `${reason} (dette compensée)`,
        idempotencyKey,
        createdAt,
      );
    }
    const out = { status: 'inserted' as const, gross: amount, netCredited, debtSettled };
    if (netCredited !== 0 || debtSettled > 0) requestProgressionEconomySync();
    return out;
  } catch (err: unknown) {
    if (String((err as Error)?.message ?? err).toLowerCase().includes('unique')) return { status: 'duplicate' };
    throw err;
  }
}

export async function addGold(
  db: Conn,
  amount: number,
  reason: string,
  idempotencyKey: string,
  createdAt: string = new Date().toISOString(),
): Promise<'inserted' | 'duplicate'> {
  const r = await creditGold(db, amount, reason, idempotencyKey, createdAt);
  return r.status;
}
