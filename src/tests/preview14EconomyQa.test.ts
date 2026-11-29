import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import {
  computeSharedGoldGrant,
  getSharedGoldEarnedToday,
  SHARED_DAILY_GOLD_CAP,
  utcDayStart,
} from '../domain/services/goldDailyCap';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { creditRealActionBase, creditQuestBonus, realActionBonusLedgerKey } from '../domain/services/realActionRewardService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { QUEST_BONUS_MULTIPLIER } from '../domain/services/realActionRewardPolicy';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const at = (iso: string) => new Date(iso);
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const T = '2026-03-11T10:00:00.000Z';

suite('Preview.14 — économie / QA', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('compensation quête : pas de double débit bonus + gold_credited', async () => {
    await rpgRepo.addGold(t.db, 10, 'seed', 'seed:gold', T);
    const inst = 'inst_daily_1';
    const ev = 'sport_session:s1';
    await t.db.runAsync(
      `INSERT INTO real_action_base_rewards
         (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at, policy_version)
       VALUES ('rab1', ?, 'g', 'sport', 'sport_achieved', 6, ?, ?, ?, 2)`,
      ev,
      `real-action:base:${ev}`,
      T,
      T,
    );
    await rpgRepo.addGold(t.db, 6, 'base', `real-action:base:${ev}`, T);
    await rpgRepo.addGold(t.db, 6, 'bonus', realActionBonusLedgerKey(inst), T);
    await t.db.runAsync(
      `INSERT INTO quest_evidence_claims (id, evidence_key, evidence_group, instance_id, source, gold_credited, claimed_at)
       VALUES ('qec1', ?, 'g', ?, 'sport', 6, ?)`,
      ev,
      inst,
      T,
    );
    const before = await rpgRepo.getGoldBalance(t.db);
  await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Test annulation', at(T));
    });
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(before - after).toBe(12);
  });

  test('dette compensation : gain suivant rembourse idempotent', async () => {
    await rpgRepo.addGold(t.db, 6, 'seed', 'seed:debt', T);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await rpgRepo.spendGold(tx, 6, 'dépense', 'wallet:spent', T);
    });
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd1', 'sport_session:x', 6, 'Annulation', ?)`,
      T,
    );
    await rpgRepo.addGold(t.db, 10, 'gain', 'gain:next', T);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(4);
    const owed = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE id = 'gcd1'`,
    );
    expect(Number(owed?.amount_owed)).toBe(0);
    await rpgRepo.addGold(t.db, 10, 'gain', 'gain:next', T);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(4);
  });

  test('bonus ×2 : une seule courbe sur base+bonus', async () => {
    const earned = SHARED_DAILY_GOLD_CAP - 1;
    const basePaid = 4;
    const bonusNominal = Math.floor(basePaid * QUEST_BONUS_MULTIPLIER);
    const single = computeSharedGoldGrant(basePaid + bonusNominal, earned - basePaid);
    const double = computeSharedGoldGrant(bonusNominal, earned);
    expect(single - basePaid).toBeGreaterThanOrEqual(double);
  });

  test('politique v2 présente après migration 025', async () => {
    const row = await t.db.getFirstAsync<{ version: number }>(
      `SELECT version FROM real_action_policy_versions WHERE version = 2`,
    );
    expect(row?.version).toBe(2);
  });

  test('action base 0 or : pas de re-paiement', async () => {
    const ev = 'proches_call:c1';
    await t.db.runAsync(
      `INSERT INTO real_action_base_rewards
         (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at, policy_version)
       VALUES ('rab0', ?, 'g', 'proches', 'proches_call', 0, ?, ?, ?, 2)`,
      ev,
      `real-action:base:${ev}`,
      T,
      T,
    );
    const fb = await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: 'g',
        source: 'proches',
        actionKind: 'proches_call',
        occurredAt: T,
      },
      at(T),
    );
    expect(fb).toMatchObject({ baseGold: 0, capReached: true });
    const bal = await rpgRepo.getGoldBalance(t.db);
    expect(bal).toBe(0);
  });

  test('backup : export / import gold_compensation_debt', async () => {
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd_b', 'ref', 3, 'test', ?)`,
      T,
    );
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.14');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    const row = await t2.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE id = 'gcd_b'`,
    );
    expect(Number(row?.amount_owed)).toBe(3);
    t2.close();
  });

  test('migration max : 025 appliquée (preview.13 → 020 only simulated)', async () => {
    const m = await t.db.getAllAsync<{ version: number }>(`SELECT version FROM schema_migrations ORDER BY version DESC`);
    expect(m[0]?.version).toBeGreaterThanOrEqual(25);
  });

  test('bonus quête avec base payée sous plafond', async () => {
    const ev = 'divers:act1';
    await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: 'd1',
        source: 'divers',
        actionKind: 'divers_activity',
        occurredAt: T,
      },
      at(T),
    );
    const inst = 'i_bonus';
    const bonus = await creditQuestBonus(t.db, { instanceId: inst, evidenceKey: ev, questTitle: 'Test', now: at(T) });
    const baseRow = await t.db.getFirstAsync<{ base_gold: number }>(
      `SELECT base_gold FROM real_action_base_rewards WHERE evidence_key = ?`,
      ev,
    );
    const base = Number(baseRow?.base_gold ?? 0);
    expect(bonus).toBe(Math.floor(base * QUEST_BONUS_MULTIPLIER));
  });

  test('thème : policy row v2 indépendante de v1', async () => {
    const versions = await t.db.getAllAsync<{ version: number }>(
      `SELECT version FROM real_action_policy_versions ORDER BY version`,
    );
    expect(versions.map((v) => v.version)).toContain(1);
    expect(versions.map((v) => v.version)).toContain(2);
  });
});