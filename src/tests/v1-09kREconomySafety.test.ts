import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { compensateGoldAmount, compensateLedgerKeys } from '../domain/services/economyCompensationService';
import { restoreDebtRepaymentsForCredit } from '../domain/services/goldCompensationDebtService';
import { getSharedGoldEarnedToday, utcDayStart } from '../domain/services/goldDailyCap';
import {
  claimVapeRewards,
  startVapeMainSession,
  voidVapeSession,
} from '../domain/services/vapeTrackerService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const DAY = '2026-12-01T12:00:00.000Z';
const DAY2 = '2026-12-02T12:00:00.000Z';
const at = (iso: string) => new Date(iso);
const MIN = 60_000;

async function seedDebt(t: TestDb, id: string, owed: number, ref = 'void:test') {
  await t.db.runAsync(
    `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
     VALUES (?, ?, ?, 'test', ?)`,
    id,
    ref,
    owed,
    DAY,
  );
}

async function debtOwed(t: TestDb, id: string) {
  const row = await t.db.getFirstAsync<{ amount_owed: number }>(
    `SELECT amount_owed FROM gold_compensation_debt WHERE id = ?`,
    id,
  );
  return Number(row?.amount_owed ?? 0);
}

async function restoreRowCount(t: TestDb, creditKey: string) {
  const row = await t.db.getFirstAsync<{ c: number }>(
    `SELECT COUNT(*) AS c FROM wallet_ledger WHERE idempotency_key LIKE ?`,
    `compensation:debt-repay:%:${creditKey}:restore:${creditKey}`,
  );
  return Number(row?.c ?? 0);
}

suite('V1-09K-R — annulation idempotente dette', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p09kr', 'Test', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => t.close());

  test('double annulation même instant — dette non doublée', async () => {
    const key = 'vape:09kr:step-a';
    await seedDebt(t, 'gcd-r1', 4);
    await rpgRepo.creditGold(t.db, 3, 'palier', key, DAY);
    expect(await debtOwed(t, 'gcd-r1')).toBe(1);
    const reason = 'Annulation test';
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], reason, at(DAY));
      await compensateLedgerKeys(tx, [key], reason, at(DAY));
    });
    expect(await debtOwed(t, 'gcd-r1')).toBe(4);
    expect(await restoreRowCount(t, key)).toBe(1);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
  });

  test('double annulation dates différentes — dette stable', async () => {
    const key = 'vape:09kr:step-b';
    await seedDebt(t, 'gcd-r2', 5);
    await rpgRepo.creditGold(t.db, 5, 'palier', key, DAY);
    expect(await debtOwed(t, 'gcd-r2')).toBe(0);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], 'Annulation 1', at(DAY));
    });
    expect(await debtOwed(t, 'gcd-r2')).toBe(5);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], 'Annulation 2', at(DAY2));
    });
    expect(await debtOwed(t, 'gcd-r2')).toBe(5);
    expect(await restoreRowCount(t, key)).toBe(1);
  });

  test('annulation après remboursement partiel — solde et dette cohérents', async () => {
    const key = 'vape:09kr:step-c';
    await rpgRepo.creditGold(t.db, 10, 'seed', '09kr-seed', DAY);
    await seedDebt(t, 'gcd-r3', 6);
    const ins = await rpgRepo.creditGold(t.db, 4, 'palier', key, DAY);
    expect(ins.status).toBe('inserted');
    if (ins.status === 'inserted') {
      expect(ins.debtSettled).toBe(4);
      expect(ins.netCredited).toBe(0);
    }
    expect(await debtOwed(t, 'gcd-r3')).toBe(2);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(10);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], 'Annulation partielle', at(DAY));
    });
    expect(await debtOwed(t, 'gcd-r3')).toBe(6);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(10);
  });

  test('annulation solde nul — compensation idempotente sans double dette', async () => {
    const key = 'vape:09kr:step-d';
    const ref = 'comp:09kr-zero';
    await rpgRepo.creditGold(t.db, 2, 'palier', key, DAY);
    let summary = { reversedGold: 0, debtGold: 0 };
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      summary = await compensateGoldAmount(tx, 3, 'Annulation test', ref, DAY);
    });
    expect(summary.reversedGold).toBe(2);
    expect(summary.debtGold).toBe(1);
    const owed = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE reference_key = ?`,
      ref,
    );
    expect(Number(owed?.amount_owed)).toBe(1);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const again = await compensateGoldAmount(tx, 3, 'Annulation test', ref, DAY2);
      expect(again.reversedGold).toBe(0);
      expect(again.debtGold).toBe(0);
    });
    const owedAfter = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE reference_key = ?`,
      ref,
    );
    expect(Number(owedAfter?.amount_owed)).toBe(1);
    const markers = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM wallet_ledger WHERE idempotency_key = ?`,
      `compensation:wallet:${ref}`,
    );
    expect(Number(markers?.c)).toBe(1);
  });

  test('lignes ledger repay legacy à zéro — restore ignoré', async () => {
    const creditKey = 'legacy:09kr';
    await t.db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES ('wal-zero-repay', 'gold', 0, 'legacy', ?, ?)`,
      `compensation:debt-repay:legacy-debt:${creditKey}`,
      DAY,
    );
    await seedDebt(t, 'legacy-debt', 0);
    let restored = 0;
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      restored = await restoreDebtRepaymentsForCredit(tx, creditKey, DAY);
    });
    expect(restored).toBe(0);
    expect(await debtOwed(t, 'legacy-debt')).toBe(0);
  });
});

suite('V1-09K-R — plafond, mission, backup', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p09kr2', 'Test', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => t.close());

  test('mission / récompense avec dette ouverte — gross, net, repay', async () => {
    await seedDebt(t, 'gcd-mission', 8);
    const key = 'renewable:rnw-mission:reward';
    const ins = await rpgRepo.creditGold(t.db, 5, 'Quête test', key, DAY);
    expect(ins.status).toBe('inserted');
    if (ins.status !== 'inserted') return;
    expect(ins.gross).toBe(5);
    expect(ins.debtSettled).toBe(5);
    expect(ins.netCredited).toBe(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
    expect(await debtOwed(t, 'gcd-mission')).toBe(3);
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)));
    expect(earned).toBe(5);
  });

  test('repay ledger n’augmente pas le solde dépensable', async () => {
    await rpgRepo.creditGold(t.db, 7, 'seed', '09kr-bal', DAY);
    await seedDebt(t, 'gcd-bal', 3);
    await rpgRepo.creditGold(t.db, 2, 'palier', 'vape:09kr:bal', DAY);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(7);
    const repaySum = await t.db.getFirstAsync<{ s: number }>(
      `SELECT COALESCE(SUM(amount), 0) AS s FROM wallet_ledger WHERE idempotency_key LIKE 'compensation:debt-repay:%'`,
    );
    expect(Number(repaySum?.s)).toBeGreaterThan(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(7);
  });

  test('backup / restore — lignes repay conservées', async () => {
    await migrate(t.db);
    await seedDebt(t, 'gcd-bak', 4);
    const key = 'vape:09kr:bak';
    await rpgRepo.creditGold(t.db, 3, 'palier', key, DAY);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.18-qa');
    const repayBefore = await t.db.getAllAsync(
      `SELECT idempotency_key, amount FROM wallet_ledger WHERE idempotency_key LIKE 'compensation:debt-repay:%'`,
    );
    expect(repayBefore.length).toBeGreaterThan(0);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    const repayAfter = await t2.db.getAllAsync(
      `SELECT idempotency_key, amount FROM wallet_ledger WHERE idempotency_key LIKE 'compensation:debt-repay:%'`,
    );
    expect(repayAfter).toEqual(repayBefore);
    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    t2.close();
  });
});

suite('V1-09K-R — void vape dette et solde', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p09kr3', 'Test', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => t.close());

  test('void après palier sous dette — balance et dette compensées', async () => {
    const t0 = at('2026-12-01T08:00:00.000Z');
    await seedDebt(t, 'gcd-void', 10, 'vape:void');
    const balBefore = await rpgRepo.getGoldBalance(t.db);
    const start = await startVapeMainSession(t.db, t0);
    expect(start.ok).toBe(true);
    if (!start.ok || !('session' in start)) return;
    const sid = start.session.id;
    const claimAt = new Date(t0.getTime() + 35 * MIN);
    const claim = await claimVapeRewards(t.db, { confirmed: true, sessionId: sid, now: claimAt });
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect(claim.debtAbsorbed).toBeGreaterThan(0);
    const owedMid = await debtOwed(t, 'gcd-void');
    expect(owedMid).toBeLessThan(10);
    const voidAt = new Date(claimAt.getTime() + MIN);
    const v = await voidVapeSession(t.db, sid, voidAt);
    expect(v.ok).toBe(true);
    const owedAfter = await debtOwed(t, 'gcd-void');
    expect(owedAfter).toBe(10);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(balBefore);
    const claimsAfter = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM vape_main_claims WHERE session_id = ?`,
      sid,
    );
    expect(Number(claimsAfter?.c)).toBe(0);
  });
});