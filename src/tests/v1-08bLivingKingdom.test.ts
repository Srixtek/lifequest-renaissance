import {
  confirmForgeCraft,
  confirmForgeUpgrade,
  confirmSellForgedEquipment,
} from '../domain/services/forgeEquipmentService';
import { sumForgeCycleGoldInvested } from '../domain/services/forgeLedger';
import { startTrainingCombat } from '../domain/services/kingdomService';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { forgeCraftKey, forgeSellKey } from '../data/content/forgeEquipmentCatalog';
import { REGIONAL_BOSS_TROPHY_BY_STAGE } from '../data/content/eloriaCampaign';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-08B — Living Kingdom', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await rpgRepo.addGold(t.db, 800, 'seed', `test-gold-08b-${Date.now()}`, new Date().toISOString());
  });
  afterEach(() => t.close());

  test('revente 50 % de l’or investi (craft + upgrade) par cycle', async () => {
    const id = 'eq_dague_rustique';
    await confirmForgeCraft(t.db, id);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row).toBeTruthy();
    await confirmForgeUpgrade(t.db, id, 0);
    const invested = await sumForgeCycleGoldInvested(t.db, row!.acquisitionCycleId, id);
    expect(invested).toBeGreaterThan(0);
    const before = await rpgRepo.getGoldBalance(t.db);
    const sell = await confirmSellForgedEquipment(t.db, id);
    expect(sell.ok).toBe(true);
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(after - before).toBe(Math.max(1, Math.floor(invested * 0.5)));
    const craftLedger = await t.db.getFirstAsync<{ idempotency_key: string }>(
      `SELECT idempotency_key FROM wallet_ledger WHERE idempotency_key = ?`,
      forgeCraftKey(row!.acquisitionCycleId),
    );
    expect(craftLedger).toBeTruthy();
    const sellKey = forgeSellKey(row!.acquisitionCycleId);
    const sellLedger = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
      sellKey,
    );
    expect(sellLedger?.amount).toBe(after - before);
  });

  test('re-forge après revente — clé craft cycle unique', async () => {
    const id = 'eq_capuche_voyage';
    await confirmForgeCraft(t.db, id);
    await confirmSellForgedEquipment(t.db, id);
    const again = await confirmForgeCraft(t.db, id);
    expect(again.ok).toBe(true);
    const row = await forgeEquipmentRepo.getForgedEquipment(t.db, id);
    expect(row?.acquisitionCycleId).toMatch(/^acq_/);
  });

  test('entraînement — gym requis, mode training', async () => {
    const blocked = await startTrainingCombat(t.db);
    expect(blocked.ok).toBe(false);
    await kingdomRepo.setBuildingLevel(t.db, 'training', 1, new Date().toISOString());
    const ok = await startTrainingCombat(t.db);
    expect(ok.ok).toBe(true);
    const st = await kingdomRepo.getCombatState(t.db);
    expect(st.combatMode).toBe('training');
  });

  test('trophées régionaux — 10 paliers boss', () => {
    expect(
      Object.keys(REGIONAL_BOSS_TROPHY_BY_STAGE)
        .map(Number)
        .sort((a, b) => a - b),
    ).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });
});