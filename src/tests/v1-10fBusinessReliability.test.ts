import * as fs from 'fs';
import * as path from 'path';
import { migrate } from '../data/db/client';
import { DIVERS_ACTIVITY_IDS } from '../data/content/diversActivities';
import {
  cancelDiversCompletion,
  confirmDiversActivity,
  DIVERS_MAX_CONFIRMATIONS_PER_DAY,
} from '../domain/services/diversTrackerService';
import { REAL_ACTION_BASE_GOLD } from '../domain/services/realActionRewardPolicy';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { getSharedGoldEarnedToday, utcDayStart } from '../domain/services/goldDailyCap';
import { creditRealActionBase, getBaseRewardRow } from '../domain/services/realActionRewardService';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import { addConsumption } from '../domain/services/alcoholTrackerService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { claimVapeRewards, declareVape, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { alcoholLogicalDate } from '../domain/rules/alcohol';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const POLICY_AT = '2020-01-01T00:00:00.000Z';
const T = '2026-03-11T12:00:00.000Z';
const at = (iso: string) => new Date(iso);
const diversOpts = { timeZone: TZ, dayStartHour: 4, now: at(T) };

suite('V1-10F — F02 divers 3 récompenses / jour', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profileRepo.upsertProfile(t.db, {
      id: 'pf',
      pseudo: 'Test',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: T,
      onboardingDone: true,
    });
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('3 confirmations même activité — clés de preuve uniques et or payé', async () => {
    const act = DIVERS_ACTIVITY_IDS[0]!;
    for (let i = 0; i < DIVERS_MAX_CONFIRMATIONS_PER_DAY; i++) {
      const r = await confirmDiversActivity(t.db, act, `f02-${i}`, {
        ...diversOpts,
        allowCatalog: true,
        explicitNew: i > 0,
      });
      expect(r.ok).toBe(true);
    }
    const rows = await t.db.getAllAsync<{ evidence_key: string; base_gold: number; ledger_key: string }>(
      `SELECT evidence_key, base_gold, ledger_key FROM real_action_base_rewards WHERE source = 'divers' ORDER BY created_at`,
    );
    expect(rows).toHaveLength(3);
    expect(new Set(rows.map((r) => r.evidence_key)).size).toBe(3);
    expect(rows.every((r) => r.base_gold > 0)).toBe(true);
    expect(new Set(rows.map((r) => r.ledger_key)).size).toBe(3);
  });
});

suite('V1-10F — F01/F03/F04 économie', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('F01 — GlobalRewardOverlay affiche nominal / non-paiement', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/GlobalRewardOverlay.tsx'), 'utf8');
    expect(src).toMatch(/nonPaymentReason/);
    expect(src).toMatch(/nominalGold/);
    const bridge = fs.readFileSync(path.join(__dirname, '../domain/services/rewardNotificationBridge.ts'), 'utf8');
    expect(bridge).toMatch(/nonPaymentReason/);
  });

  test('F03 — plafond compte le brut (dette), pas le net', async () => {
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p', 'T', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd-f03', 'void', 5, 't', ?)`,
      T,
    );
    const ins = await rpgRepo.creditGold(t.db, 4, 'palier', 'vape:f03-key', T);
    expect(ins.status).toBe('inserted');
    if (ins.status !== 'inserted') return;
    expect(ins.netCredited).toBe(0);
    expect(ins.gross).toBe(4);
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(T)));
    expect(earned).toBe(4);
  });

  test('F04 — skipWalletCredit lie ledger_key au wallet vape', async () => {
    await profileRepo.upsertProfile(t.db, {
      id: 'pf2',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: T,
      onboardingDone: true,
    });
    const session = await startVapeMainSession(t.db, at('2026-03-11T08:00:00.000Z'));
    expect(session.ok).toBe(true);
    if (!session.ok) return;
    const claim = await claimVapeRewards(t.db, {
      confirmed: true,
      sessionId: session.session.id,
      now: new Date(at('2026-03-11T08:40:00.000Z').getTime()),
    });
    expect(claim.ok).toBe(true);
    const rows = await t.db.getAllAsync<{ ledger_key: string; evidence_key: string }>(
      `SELECT ledger_key, evidence_key FROM real_action_base_rewards WHERE source = 'vape'`,
    );
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const wallet = await t.db.getFirstAsync<{ idempotency_key: string }>(
        `SELECT idempotency_key FROM wallet_ledger WHERE idempotency_key = ?`,
        row.ledger_key,
      );
      expect(wallet?.idempotency_key).toBe(row.ledger_key);
      expect(row.ledger_key).not.toMatch(/^real-action:base:/);
    }
  });
});

suite('V1-10F — F05 bonus hebdo partiel', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('annulation partielle — trace gross sans double restore', async () => {
    const inst = 'wq-inst-f05';
    const ev = 'sport:s-f05';
    const weeklyKey = `real-action:bonus:weekly:${inst}`;
    await rpgRepo.creditGold(t.db, 12, 'bonus', weeklyKey, T);
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa1', ?, 'g', ?, 'sport', ?, 4)`,
      ev,
      inst,
      T,
    );
    await t.db.runAsync(
      `INSERT INTO real_action_base_rewards
         (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at, policy_version)
       VALUES ('rab-f05', ?, 'g', 'sport', 'sport_achieved', 6, ?, ?, ?, 2)`,
      ev,
      `real-action:base:${ev}`,
      T,
      T,
    );
    let sum = { reversedGold: 0, debtGold: 0 };
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      sum = await compensateAndReleaseEvidence(tx, ev, 'Annulation hebdo', at(T));
    });
    expect(sum.reversedGold + sum.debtGold).toBeGreaterThan(0);
    const traces = Number(
      (await t.db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM economy_compensation_traces WHERE instance_id = ? AND scope = 'weekly_partial'`,
        inst,
      ))?.c,
    );
    expect(traces).toBeGreaterThanOrEqual(1);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const again = await compensateAndReleaseEvidence(tx, ev, 'Annulation hebdo', at(T));
      expect(again.reversedGold + again.debtGold).toBe(0);
    });
  });
});

suite('V1-10F — F06 scénarios économie (échantillon A–D)', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('A — base divers politique v2', () => {
    expect(REAL_ACTION_BASE_GOLD.divers_activity).toBe(3);
  });

  test('B — courbe au-delà palier doux', async () => {
    for (let i = 0; i < 10; i++) {
      await rpgRepo.creditGold(t.db, 6, 'seed', `real-action:base:f06-cap-${i}`, T);
    }
    const fb = await creditRealActionBase(
      t.db,
      {
        evidenceKey: 'sport:s-b',
        evidenceGroup: 'sport:s-b',
        source: 'sport',
        actionKind: 'sport_achieved',
        occurredAt: T,
      },
      at(T),
    );
    expect(fb?.baseGold).toBeGreaterThanOrEqual(1);
    expect(fb?.baseGold).toBeLessThan(REAL_ACTION_BASE_GOLD.sport_achieved);
  });

  test('C — preuve dupliquée sans second crédit', async () => {
    await profileRepo.upsertProfile(t.db, {
      id: 'pfc',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: T,
      onboardingDone: true,
    });
    const ev = 'proches:c';
    await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: ev,
        source: 'proches',
        actionKind: 'proches_call',
        occurredAt: T,
      },
      at(T),
    );
    const dup = await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: ev,
        source: 'proches',
        actionKind: 'proches_call',
        occurredAt: T,
      },
      at(T),
    );
    expect(dup).toBeNull();
    expect(await getBaseRewardRow(t.db, ev)).not.toBeNull();
  });

  test('D — annulation divers libère récompense', async () => {
    await profileRepo.upsertProfile(t.db, {
      id: 'pfd',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: T,
      onboardingDone: true,
    });
    const act = DIVERS_ACTIVITY_IDS[1]!;
    const first = await confirmDiversActivity(t.db, act, 'f06-d1', { ...diversOpts, allowCatalog: true });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    await cancelDiversCompletion(t.db, first.completion.id, diversOpts);
    const second = await confirmDiversActivity(t.db, act, 'f06-d2', { ...diversOpts, allowCatalog: true, explicitNew: true });
    expect(second.ok).toBe(true);
    const paid = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM real_action_base_rewards WHERE evidence_group LIKE 'divers_activity:%' AND base_gold > 0`,
    );
    expect(Number(paid?.c)).toBe(1);
  });
});

suite('V1-10F — F07/F08 alcool consommation', () => {
  let t: TestDb;
  const beer = () => ({ drinkType: 'beer' as const, name: 'Bière', volumeMlX10: 250, abvX10: 50, quantityX100: 100, note: null });
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await profileRepo.upsertProfile(t.db, {
      id: 'pfa',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: T,
      onboardingDone: true,
    });
  });
  afterEach(() => t.close());

  test('addConsumption double clientRequestId — une seule ligne', async () => {
    const r1 = await addConsumption(
      t.db,
      { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z'), clientRequestId: 'alc-1' },
      { timeZone: TZ, dayStartHour: 4, now: at(T) },
    );
    const r2 = await addConsumption(
      t.db,
      { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z'), clientRequestId: 'alc-1' },
      { timeZone: TZ, dayStartHour: 4, now: at(T) },
    );
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) expect(r2.duplicate).toBe(true);
    const count = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_consumptions`))?.c);
    expect(count).toBe(1);
  });

  test('F11 — jour logique alcool ≠ substr ISO brut', () => {
    const iso = '2026-03-11T02:30:00.000Z';
    const logical = alcoholLogicalDate(at(iso), TZ, 4);
    expect(logical).toBe('2026-03-10');
    expect(iso.substring(0, 10)).toBe('2026-03-11');
  });
});

suite('V1-10F — F10 alcool pur zéro', () => {
  test('schéma & agrégats — alcohol_mg entier (0 autorisé), pas confondu avec NULL', () => {
    const mig = fs.readFileSync(
      path.join(__dirname, '../data/db/migrations/013_alcohol_tracker.ts'),
      'utf8',
    );
    expect(mig).toMatch(/alcohol_mg INTEGER NOT NULL/);
    const bilan = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(bilan).toMatch(/alcohol_mg/);
    expect(bilan).not.toMatch(/alcohol_grams/);
  });
});

suite('V1-10F — F12 backup QA19', () => {
  test('round-trip sans or fantôme au second import', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 77, 'seed', 'f12-seed', T);
    const before = await rpgRepo.getGoldBalance(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.18-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(before);
    const ledgerBefore = Number(
      (await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c,
    );
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(before);
    const ledgerAfter = Number(
      (await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c,
    );
    expect(ledgerAfter).toBe(ledgerBefore);
    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    t.close();
    t2.close();
  });
});

suite('V1-10F — F09 autres trackers (comportement)', () => {
  test('vape declareVape clôture une session active', async () => {
    const t = await openNodeSqliteDb();
    await profileRepo.upsertProfile(t.db, {
      id: 'f09',
      pseudo: 'T',
      classId: 'rodeur',
      tone: 'fantasy',
      dayStartHour: 4,
      timezone: TZ,
      createdAt: T,
      onboardingDone: true,
    });
    await startVapeMainSession(t.db, at('2026-03-11T08:00:00.000Z'));
    expect((await declareVape(t.db, { now: at('2026-03-11T08:30:00.000Z') })).ok).toBe(true);
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM vape_main_sessions WHERE status = 'closed'`))?.c)).toBe(1);
    t.close();
  });
});