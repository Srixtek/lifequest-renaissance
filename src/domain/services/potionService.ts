import type { Db } from '../../data/db/client';
import type { SqlRunner } from '../../data/db/sqlRunner';
import {
  COMBAT_POTION_BY_ID,
  potionCraftKey,
  type CombatPotionId,
} from '../../data/content/combatPotions';
import * as rpgRepo from '../../data/db/repositories/rpgRepo';
import { createId } from '../../utils/id';

type Conn = Db | SqlRunner;

export async function craftCombatPotion(
  db: Db,
  potionId: CombatPotionId,
  craftNonce?: string,
): Promise<{ ok: boolean; code?: string; message: string }> {
  const def = COMBAT_POTION_BY_ID[potionId];
  if (!def) return { ok: false, code: 'unknown', message: 'Potion inconnue.' };
  let result: { ok: boolean; code?: string; message: string } = { ok: false, message: 'Échec.' };
  try {
    await db.withExclusiveTransactionAsync(async (tx) => {
      const nonce = craftNonce ?? createId('pot');
      const key = potionCraftKey(potionId, nonce);
      const priorGold = await tx.getFirstAsync<{ id: string }>(
        `SELECT id FROM wallet_ledger WHERE idempotency_key = ?`,
        key,
      );
      if (priorGold) {
        result = { ok: true, message: `${def.name} déjà brassée (confirmation stable).` };
        return;
      }
      const character = await rpgRepo.getCharacter(tx);
      if (def.craftShards > 0 && character.shards < def.craftShards) {
        result = { ok: false, code: 'shards', message: `Éclats insuffisants (${def.craftShards}).` };
        return;
      }
      const goldBal = await rpgRepo.getGoldBalance(tx);
      if (goldBal < def.craftGold) {
        result = { ok: false, code: 'gold', message: `Or insuffisant (${def.craftGold}).` };
        return;
      }
      if (def.craftShards > 0) {
        const shardOk = await rpgRepo.spendShards(
          tx,
          def.craftShards,
          `Brassage — ${def.name}`,
          `${key}:shards`,
        );
        if (!shardOk) {
          result = { ok: false, code: 'shards', message: `Éclats insuffisants (${def.craftShards}).` };
          return;
        }
      }
      const spent = await rpgRepo.spendGold(tx, def.craftGold, `Brassage — ${def.name}`, key);
      if (spent === 'insufficient') {
        throw new Error('potion_craft_gold_rollback');
      }
      if (spent !== 'duplicate') {
        await rpgRepo.grantItem(tx, potionId);
      }
      result = { ok: true, message: `${def.name} ajoutée à l'inventaire.` };
    });
  } catch (err) {
    if (String((err as Error)?.message).includes('potion_craft_gold_rollback')) {
      return { ok: false, code: 'gold', message: 'Or insuffisant — aucun éclat débité.' };
    }
    throw err;
  }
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