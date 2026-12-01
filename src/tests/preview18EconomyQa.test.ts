import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { compensateGoldAmount } from '../domain/services/economyCompensationService';
import { confirmForgeCraft, confirmSellForgedEquipment } from '../domain/services/forgeEquipmentService';
import { getSharedGoldEarnedToday, utcDayStart } from '../domain/services/goldDailyCap';
import {
  acceptDailyQuest,
} from '../domain/services/dailyQuestService';
import { claimRenewableQuest } from '../domain/services/renewableQuestService';
import { addCall, addContact } from '../domain/services/prochesTrackerService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { createId } from '../utils/id';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const D1 = '2026-03-11';
const T_ACCEPT = '2026-03-11T08:00:00.000Z';
const T_ACT = '2026-03-11T08:35:00.000Z';
const T_CLAIM = '2026-03-11T09:00:00.000Z';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });

suite('Preview.18 — économie claim / plafond', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p18', 'Test', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('claimRenewableQuest legacy — gold et message = net sous dette', async () => {
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd-p18', 'void:legacy', 10, 'test', ?)`,
      T_ACCEPT,
    );
    const inst = createId('rnw');
    const legacyAccept = '2026-02-01T10:00:00.000Z';
    await t.db.runAsync(
      `INSERT INTO renewable_quest_instances (id, template_id, category, status, reward_gold, progress_json, accepted_at, created_at, updated_at)
       VALUES (?, 'rnw_declare_habit', 'habitudes', 'ready', 10, '{}', ?, ?, ?)`,
      inst,
      legacyAccept,
      legacyAccept,
      legacyAccept,
    );
    const claim = await claimRenewableQuest(t.db, inst, at(T_CLAIM));
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect(claim.gold).toBe(0);
    expect(claim.debtSettled).toBe(8);
    expect(claim.grossGold).toBe(8);
    expect(claim.message).toMatch(/dette/);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
  });

  test('mission du jour — bonus net et message sous dette', async () => {
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd-dq', 'void:daily', 12, 'test', ?)`,
      T_ACCEPT,
    );
    await t.db.runAsync(
      `INSERT OR IGNORE INTO daily_quest_sets (local_date, replacements_used, created_at, updated_at) VALUES (?, 0, ?, ?)`,
      D1,
      T_ACCEPT,
      T_ACCEPT,
    );
    const offerId = `off-${D1}-dq_proches_call`;
    await t.db.runAsync(
      `INSERT INTO daily_quest_offers (id, local_date, slot_index, template_id, params_json, state, created_at, updated_at)
       VALUES (?, ?, 0, 'dq_proches_call', '{}', 'offered', ?, ?)`,
      offerId,
      D1,
      T_ACCEPT,
      T_ACCEPT,
    );
    const acc = await acceptDailyQuest(t.db, offerId, o(T_ACCEPT));
    expect(acc.ok).toBe(true);
    if (!acc.ok) return;
    const c = await addContact(t.db, { name: 'Test' }, o(T_ACT));
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    await addCall(t.db, { contactId: c.contact.id, calledAt: at(T_ACT) }, o(T_ACT));
    const claim = await claimRenewableQuest(t.db, acc.instanceId, at(T_CLAIM));
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect((claim.debtSettled ?? 0)).toBeGreaterThan(0);
    expect(claim.message).toMatch(/dette|Bonus/);
    expect(claim.gold).toBe(claim.netCredited);
  });

  test('compensation solde nul — une seule dette sans double débit', async () => {
    const ref = 'comp:p18-zero';
    let summary = { reversedGold: 0, debtGold: 0 };
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      summary = await compensateGoldAmount(tx, 1, 'Annulation preview.18', ref, T_CLAIM);
    });
    expect(summary.debtGold).toBe(1);
    const first = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE reference_key = ?`,
      ref,
    );
    const owed1 = Number(first?.amount_owed ?? 0);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const again = await compensateGoldAmount(tx, 1, 'Annulation preview.18', ref, T_CLAIM);
      expect(again.debtGold).toBe(0);
    });
    const second = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE reference_key = ?`,
      ref,
    );
    expect(Number(second?.amount_owed)).toBe(owed1);
  });

  test('revente forge — hors plafond journalier habit', async () => {
    const T = '2026-03-11T12:00:00.000Z';
    await rpgRepo.addGold(t.db, 800, 'seed', 'p18-forge-seed', T);
    await confirmForgeCraft(t.db, 'eq_dague_rustique');
    const earnedBefore = await getSharedGoldEarnedToday(t.db, utcDayStart(at(T)));
    const balBeforeSell = await rpgRepo.getGoldBalance(t.db);
    const sell = await confirmSellForgedEquipment(t.db, 'eq_dague_rustique');
    expect(sell.ok).toBe(true);
    const earnedAfter = await getSharedGoldEarnedToday(t.db, utcDayStart(at(T)));
    expect(earnedAfter).toBe(earnedBefore);
    expect(await rpgRepo.getGoldBalance(t.db)).toBeGreaterThan(balBeforeSell);
  });
});