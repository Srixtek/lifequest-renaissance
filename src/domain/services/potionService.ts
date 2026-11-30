import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  COMBAT_POTION_BY_ID,
  potionCraftKey,
  type CombatPotionId,
} from '../../data/content/combatPotions';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';

type Conn = Db | SqlRunner;

export async function craftCombatPotion(
  db: Db,
  potionId: CombatPotionId,
): Promise<{ ok: boolean; code?: string; message: string }> {
  const def = COMBAT_POTION_BY_ID[potionId];
  if (!def) return { ok: false, code: 'unknown', message: 'Potion inconnue.' };
  let result: { ok: boolean; code?: string; message: string } = { ok: false, message: 'Échec.' };
  await db.withExclusiveTransactionAsync(async (tx) => {
    const key = potionCraftKey(potionId, new Date().toISOString());
    const spent = await rpgRepo.spendGold(tx, def.craftGold, `Brassage — ${def.name}`, key);
    if (spent === 'insufficient') {
      result = { ok: false, code: 'gold', message: `Or insuffisant (${def.craftGold}).` };
      return;
    }
    if (def.craftShards > 0) {
      const ok = await rpgRepo.spendShards(tx, def.craftShards, `Brassage — ${def.name}`, `${key}:shards`);
      if (!ok) {
        result = { ok: false, code: 'shards', message: `Éclats insuffisants (${def.craftShards}).` };
        return;
      }
    }
    if (spent !== 'duplicate') {
      await rpgRepo.grantItem(tx, potionId);
    }
    result = { ok: true, message: `${def.name} ajoutée à l'inventaire.` };
  });
  return result;
}

export async function potionStock(db: Conn, potionId: CombatPotionId): Promise<number> {
  const rows = await rpgRepo.listInventory(db);
  const row = rows.find((i) => i.itemId === potionId);
  return row?.quantity ?? 0;
}

export async function consumePotionFromInventory(tx: SqlRunner, potionId: CombatPotionId): Promise<boolean> {
  const row = await tx.getFirstAsync<{ quantity: number }>(
    `SELECT quantity FROM inventory_items WHERE item_id = ?`,
    potionId,
  );
  if (!row || row.quantity <= 0) return false;
  if (row.quantity === 1) {
    await tx.runAsync(`DELETE FROM inventory_items WHERE item_id = ?`, potionId);
  } else {
    await tx.runAsync(`UPDATE inventory_items SET quantity = quantity - 1 WHERE item_id = ?`, potionId);
  }
  return true;
}