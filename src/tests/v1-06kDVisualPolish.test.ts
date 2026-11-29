import * as fs from 'fs';
import * as path from 'path';
import {
  claimedStepsMap,
  milestoneRailNodesFromClaimedSteps,
} from '../domain/rules/abstinenceMilestone';
import { getSharedGoldEarnedToday, utcDayStart } from '../domain/services/goldDailyCap';
import { addSession } from '../domain/services/sportTrackerService';
import { validateSessionForm } from '../domain/rules/sport';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const T = '2026-03-11T10:00:00.000Z';

suite('V1-06K-D — polish visuel & intégrité', () => {
  test('frise : états depuis claims (payé vs 0 or)', () => {
    const claimed = claimedStepsMap([
      { kind: 'step', step: 1, grantedGold: 2 },
      { kind: 'step', step: 2, grantedGold: 0 },
    ]);
    const nodes = milestoneRailNodesFromClaimedSteps(3, claimed);
    expect(nodes.find((n) => n.step === 1)?.state).toBe('paid');
    expect(nodes.find((n) => n.step === 2)?.state).toBe('validated_zero');
    expect(nodes.find((n) => n.step === 3)?.state).toBe('reached_unconfirmed');
  });

  test('goldDailyCap : alcohol:abstinence dans le total journalier', async () => {
    const t = await openNodeSqliteDb();
  await t.db.runAsync(
      `INSERT INTO wallet_ledger (id, resource, amount, reason, idempotency_key, created_at)
       VALUES ('w1', 'gold', 3, 'test', 'alcohol:abstinence:s1:step:1', ?)`,
      T,
    );
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(T)));
    expect(earned).toBe(3);
    t.close();
  });

  test('migration 027 présente (preview.14 baseline)', async () => {
    const t = await openNodeSqliteDb();
    const m = await t.db.getFirstAsync<{ version: number }>(
      `SELECT MAX(version) AS version FROM schema_migrations`,
    );
    expect(Number(m?.version ?? 0)).toBeGreaterThanOrEqual(27);
    t.close();
  });

  test('J\'ai raté visible avec chrono actif (vape)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/VapeTracker.tsx'), 'utf8');
    expect(src).toMatch(/label="J'ai raté"/);
    expect(src).not.toMatch(/!abstinenceMode\s*\?\s*\([\s\S]*?J'ai raté/);
  });

  test('Tout récupérer dans AbstinenceChronoPanel', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/AbstinenceChronoPanel.tsx'), 'utf8');
    expect(src).toMatch(/Tout récupérer/);
  });

  test('Bilan : stats abstinence alcool', () => {
    const adv = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(adv).toMatch(/Record abstinence alcool/);
    expect(adv).toMatch(/alcohol_abstinence_sessions/);
  });
});

suite('V1-06K-D — économie hebdo (LOT C)', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('compensation hebdo partielle ≤ bonus payé', async () => {
    const sessionForm = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '20',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!sessionForm.ok) throw new Error('form');
    const r = await addSession(t.db, { session: sessionForm.value, performedAt: at(T) }, o(T));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ev = `sport_session:${r.session.id}`;
    const inst = 'wq_inst_partial';
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at)
       VALUES ('qea1', ?, 'g1', ?, 'sport', ?)`,
      ev,
      inst,
      T,
    );
    await rpgRepo.addGold(t.db, 10, 'bonus hebdo', `real-action:bonus:weekly:${inst}`, T);
    const before = await rpgRepo.getGoldBalance(t.db);
    const weeklyPaid = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
      `real-action:bonus:weekly:${inst}`,
    );
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Annulation test', at(T));
    });
    const after = await rpgRepo.getGoldBalance(t.db);
    const weeklyRow = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`,
      `real-action:bonus:weekly:${inst}`,
    );
    const weeklyReversed = Number(weeklyPaid?.amount ?? 0) - Number(weeklyRow?.amount ?? 0);
    expect(weeklyReversed).toBeLessThanOrEqual(Number(weeklyPaid?.amount ?? 0));
    expect(before - after).toBeGreaterThan(0);
  });
});