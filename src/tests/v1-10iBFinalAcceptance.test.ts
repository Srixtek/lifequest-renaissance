/**
 * V1-10I-B — acceptance finale produit (B01–B08).
 * B09 = gates CI documentés dans internal/mission-v1-10i-b-report.md
 */
import fs from 'fs';
import path from 'path';
import {
  compensateAndReleaseEvidence,
  compensateLedgerKeys,
} from '../domain/services/economyCompensationService';
import { getSharedGoldEarnedToday, utcDayStart } from '../domain/services/goldDailyCap';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { categoryForGoal, categoryForTemplate, TEMPLATE_CATEGORY } from '../data/content/habitCategories';
import { declareVape, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { addConsumption } from '../domain/services/alcoholTrackerService';
import { addSession } from '../domain/services/sportTrackerService';
import { addCall, addContact } from '../domain/services/prochesTrackerService';
import { startChallengeSession, completeScreenChallenge } from '../domain/services/challengeService';
import { startPornMainSession, closePornMainVoluntary } from '../domain/services/pornTrackerService';
import { confirmDiversActivity, getDiversDashboard } from '../domain/services/diversTrackerService';
import { validateDrinkForm } from '../domain/rules/alcohol';
import { validateSessionForm } from '../domain/rules/sport';
import { getBilanPeriodOverviewKpis, getEvolutionSeries } from '../domain/services/bilanAdvancedService';
import {
  dismissCombat,
  getKingdomView,
  performCombatAction,
  startCombat,
} from '../domain/services/kingdomService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { migrate } from '../data/db/client';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const ROOT = path.join(__dirname, '../..');
const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const opts = (iso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(iso) });
const NOW = '2026-06-15T12:00:00.000Z';

async function seedProfile(t: TestDb) {
  await profileRepo.upsertProfile(t.db, {
    id: 'pf-10ib',
    pseudo: 'QA',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: 4,
    timezone: TZ,
    createdAt: NOW,
    onboardingDone: true,
  });
}

function bilanChartBarX(index: number): number {
  return index * 16 + 2;
}

function bilanChartLineX(index: number): number {
  return index * 20 + 10;
}

function bilanChartViewWidth(pointCount: number, mode: 'bar' | 'line'): number {
  const step = mode === 'bar' ? 16 : 20;
  return Math.max(pointCount * step, 320);
}

suite('V1-10I-B — B01 économie résiduelle (10 scénarios SQLite)', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
  });
  afterEach(() => t.close());

  test('S01 — legacyWeeklyShare part égale 4 (12 or, 3 preuves sans share figée)', async () => {
    const inst = 'wqi_10ib_legacy';
    const weeklyKey = `real-action:bonus:weekly:${inst}`;
    const evKeys = ['ev10ib-a', 'ev10ib-b', 'ev10ib-c'];
    for (const ev of evKeys) {
      await t.db.runAsync(
        `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
         VALUES (?, ?, ?, ?, 'sport', ?, NULL)`,
        `qa_${ev}`,
        ev,
        `grp:${ev}`,
        inst,
        NOW,
      );
    }
    await rpgRepo.creditGold(t.db, 12, 'hebdo', weeklyKey, NOW);
    const before = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evKeys[0]!, 'Annulation legacy', at('2026-06-16T10:00:00.000Z'));
    });
    const trace = await t.db.getFirstAsync<{ gross_gold: number }>(
      `SELECT gross_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
      evKeys[0],
    );
    expect(trace?.gross_gold).toBe(4);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before - 4);
    const remaining = Number(
      (await t.db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM quest_evidence_allocations WHERE instance_id = ?`,
        inst,
      ))?.c,
    );
    expect(remaining).toBe(2);
  });

  test('S02 — paid = net wallet + remboursement dette sur clé hebdo', async () => {
    const inst = 'wqi_10ib_debt';
    const weeklyKey = `real-action:bonus:weekly:${inst}`;
    const ev = 'ev10ib-debt';
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd-10ib', 'void:10ib', 20, 'test', ?)`,
      NOW,
    );
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa_debt', ?, 'g', ?, 'sport', ?, 8)`,
      ev,
      inst,
      NOW,
    );
    await rpgRepo.creditGold(t.db, 5, 'hebdo', weeklyKey, NOW);
    const repay = Number(
      (
        await t.db.getFirstAsync<{ s: number }>(
          `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE idempotency_key LIKE ?`,
          `compensation:debt-repay:%:${weeklyKey}`,
        )
      )?.s ?? 0,
    );
    expect(repay).toBeGreaterThan(0);
    await rpgRepo.creditGold(t.db, 20, 'seed', 'seed-10ib-s02', NOW);
    const bal = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await rpgRepo.spendGold(tx, bal, 'dépense', 'spend-10ib', NOW);
    });
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const rev = await compensateAndReleaseEvidence(tx, ev, 'Annulation', at('2026-06-16T11:00:00.000Z'));
      expect(rev.reversedGold).toBe(0);
      expect(rev.debtGold).toBeGreaterThan(0);
    });
  });

  test('S03 — replay idempotent compensation hebdo partielle', async () => {
    const inst = 'wqi_10ib_idem';
    const ev = 'ev10ib-idem';
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa_idem', ?, 'g', ?, 'sport', ?, 6)`,
      ev,
      inst,
      NOW,
    );
    await rpgRepo.creditGold(t.db, 6, 'hebdo', `real-action:bonus:weekly:${inst}`, NOW);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'A', at('2026-06-16T10:00:00.000Z'));
    });
    const bal = await rpgRepo.getGoldBalance(t.db);
    const traceCount = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces WHERE evidence_key = ?`, ev))?.c,
    );
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'B', at('2026-06-16T11:00:00.000Z'));
    });
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(bal);
    expect(
      Number(
        (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces WHERE evidence_key = ?`, ev))?.c,
      ),
    ).toBe(traceCount);
  });

  test('S04 — append-only : ledger hebdo conservé après compensation', async () => {
    const inst = 'wqi_10ib_append';
    const ev = 'ev10ib-append';
    const weeklyKey = `real-action:bonus:weekly:${inst}`;
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa_ap', ?, 'g', ?, 'sport', ?, 3)`,
      ev,
      inst,
      NOW,
    );
    await rpgRepo.creditGold(t.db, 3, 'hebdo', weeklyKey, NOW);
    const countBefore = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Annulation', at('2026-06-16T10:00:00.000Z'));
    });
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c)).toBeGreaterThanOrEqual(
      countBefore,
    );
    expect(await t.db.getFirstAsync(`SELECT amount FROM wallet_ledger WHERE idempotency_key = ?`, weeklyKey)).toBeTruthy();
  });

  test('S05 — plafond journalier : annulation palier ne réduit pas brut compté', async () => {
    const key = 'vape:10ib-cap';
    await rpgRepo.creditGold(t.db, 4, 'palier', key, NOW);
    expect(await getSharedGoldEarnedToday(t.db, utcDayStart(at(NOW)))).toBe(4);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], 'Annulation', at(NOW));
    });
    expect(await getSharedGoldEarnedToday(t.db, utcDayStart(at(NOW)))).toBe(4);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
  });

  test('S06 — veille UTC exclue du plafond partagé', async () => {
    const dayStart = utcDayStart(at(NOW));
    const yesterday = new Date(dayStart);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    await rpgRepo.creditGold(t.db, 9, 'palier', 'vape:10ib-old', yesterday.toISOString());
    await rpgRepo.creditGold(t.db, 2, 'palier', 'vape:10ib-today', NOW);
    expect(await getSharedGoldEarnedToday(t.db, dayStart)).toBe(2);
  });

  test('S07 — compensation palier après solde dépensé → dette interne', async () => {
    const key = 'vape:10ib-debt-palier';
    await rpgRepo.creditGold(t.db, 5, 'palier', key, NOW);
    const bal = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await rpgRepo.spendGold(tx, bal, 'dépense', 'spend-all-10ib', NOW);
    });
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const rev = await compensateLedgerKeys(tx, [key], 'Annulation', at('2026-06-16T10:00:00.000Z'));
      expect(rev.reversedGold).toBe(0);
      expect(rev.debtGold).toBe(5);
    });
  });

  test('S08 — parts figées weekly_bonus_share prioritaires sur legacy', async () => {
    const inst = 'wqi_10ib_frozen';
    const ev = 'ev10ib-frozen';
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa_fr', ?, 'g', ?, 'sport', ?, 9)`,
      ev,
      inst,
      NOW,
    );
    await rpgRepo.creditGold(t.db, 9, 'hebdo', `real-action:bonus:weekly:${inst}`, NOW);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Test', at('2026-06-16T10:00:00.000Z'));
    });
    const trace = await t.db.getFirstAsync<{ gross_gold: number }>(
      `SELECT gross_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
      ev,
    );
    expect(trace?.gross_gold).toBe(9);
  });

  test('S09 — headroom : somme traces ≤ paid brut hebdo', async () => {
    const inst = 'wqi_10ib_head';
    const weeklyKey = `real-action:bonus:weekly:${inst}`;
    const evs = ['ev10ib-h1', 'ev10ib-h2'];
    for (const [i, ev] of evs.entries()) {
      await t.db.runAsync(
        `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
         VALUES (?, ?, ?, ?, 'sport', ?, 5)`,
        `qa_h${i}`,
        ev,
        `grp:${ev}`,
        inst,
        NOW,
      );
    }
    await rpgRepo.creditGold(t.db, 8, 'hebdo', weeklyKey, NOW);
    for (const ev of evs) {
      await t.db.withExclusiveTransactionAsync(async (tx) => {
        await compensateAndReleaseEvidence(tx, ev, 'Test', at('2026-06-16T10:00:00.000Z'));
      });
    }
    const sumGross = Number(
      (await t.db.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(gross_gold),0) AS s FROM economy_compensation_traces WHERE instance_id = ?`,
        inst,
      ))?.s ?? 0,
    );
    expect(sumGross).toBeLessThanOrEqual(8);
  });

  test('S10 — dette initiale : remboursement lié à la clé hebdo compte dans paid', async () => {
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd-10ib-s10', 'void:s10', 15, 'test', ?)`,
      NOW,
    );
    const inst = 'wqi_10ib_s10';
    const ev = 'ev10ib-s10';
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa_s10', ?, 'g', ?, 'sport', ?, 4)`,
      ev,
      inst,
      NOW,
    );
    await rpgRepo.creditGold(t.db, 2, 'hebdo', `real-action:bonus:weekly:${inst}`, NOW);
    const repay = Number(
      (
        await t.db.getFirstAsync<{ s: number }>(
          `SELECT COALESCE(SUM(amount),0) AS s FROM wallet_ledger WHERE idempotency_key LIKE ?`,
          `compensation:debt-repay:%:real-action:bonus:weekly:${inst}`,
        )
      )?.s ?? 0,
    );
    expect(repay + 2).toBeGreaterThan(2);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, ev, 'Test', at('2026-06-16T10:00:00.000Z'));
    });
    const trace = await t.db.getFirstAsync<{ gross_gold: number }>(
      `SELECT gross_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
      ev,
    );
    expect(Number(trace?.gross_gold)).toBeGreaterThan(0);
  });
});

suite('V1-10I-B — B02 sauvegarde QA18/19 + compat porn', () => {
  test('QA19 riche + FK — délégué preview19 / v1-10f-r2 (non dupliqué)', () => {
    expect(fs.existsSync(path.join(ROOT, 'src/tests/preview19MigrationQa.test.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/tests/v1-10fR2TrackersSaveIntegrity.test.ts'))).toBe(true);
  });

  test('porn_abstinence historique — catégorie porn, pas personnel', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
    await t.db.runAsync(
      `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
       VALUES ('g_porn_hist', 'Pornographie', 'limit', 'séances', 1, 'active', 'porn_abstinence', 0, 0, ?, 'personnel')`,
      NOW,
    );
    const row = await t.db.getFirstAsync<{ template_id: string; category_id: string }>(
      `SELECT template_id, category_id FROM goal_definitions WHERE id = 'g_porn_hist'`,
    );
    expect(
      categoryForGoal({
        templateId: row!.template_id,
        categoryId: row!.category_id as import('../domain/models/types').HabitCategoryId,
      }),
    ).toBe('porn');
    expect(categoryForTemplate('porn_abstinence')).toBe('porn');
    expect(TEMPLATE_CATEGORY.porn_abstinence).toBe('porn');
    expect(categoryForTemplate('freq_regulation')).toBe('personnel');

    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect(await t2.db.getAllAsync(`PRAGMA foreign_key_check`)).toEqual([]);
    const restored = await t2.db.getFirstAsync<{ template_id: string; category_id: string }>(
      `SELECT template_id, category_id FROM goal_definitions WHERE id = 'g_porn_hist'`,
    );
    expect(
      categoryForGoal({
        templateId: restored!.template_id,
        categoryId: restored!.category_id as import('../domain/models/types').HabitCategoryId,
      }),
    ).toBe('porn');
    t.close();
    t2.close();
  });

  test('restore — pas de crédit or fantôme post-import', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
    await rpgRepo.creditGold(t.db, 100, 'seed', 'bk-10ib', NOW);
    const { manifest, data } = await exportBackupPayload(t.db);
    const ledgerBefore = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    const ledgerAfterFirst = Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    const ledgerAfterSecond = Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    expect(ledgerAfterFirst).toBe(ledgerBefore);
    expect(ledgerAfterSecond).toBe(ledgerBefore);
    t.close();
    t2.close();
  });
});

suite('V1-10I-B — B03 sept habitudes (services réels)', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
  });
  afterEach(() => t.close());

  test('parcours services vape / alcool / sport / proches / sans écran / porn / divers', async () => {
    const t0 = at('2026-06-15T10:00:00.000Z');
    const t1 = at('2026-06-15T12:00:00.000Z');
    expect((await startVapeMainSession(t.db, t0)).ok).toBe(true);
    const vape = await declareVape(t.db, { now: t1 });
    expect(vape.ok).toBe(true);

    const drink = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
    expect(drink.ok).toBe(true);
  if (drink.ok) {
      const alc = await addConsumption(t.db, { drink: drink.value, consumedAt: at(NOW) }, opts(NOW));
      expect(alc.ok).toBe(true);
    }

    const sportForm = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '15',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    expect(sportForm.ok).toBe(true);
    if (sportForm.ok) {
      const sport = await addSession(t.db, { session: sportForm.value, performedAt: at(NOW) }, opts(NOW));
      expect(sport.ok).toBe(true);
    }

    const contact = await addContact(t.db, { name: 'Ami' }, opts(NOW));
    expect(contact.ok).toBe(true);
    if (contact.ok) {
      const call = await addCall(
        t.db,
        { contactId: contact.contact.id, calledAt: at(NOW), clientRequestId: 'call-10ib-b03' },
        opts(NOW),
      );
      expect(call.ok).toBe(true);
    }

    const screenCh = await startChallengeSession(t.db, 'no_screen', 600);
    expect(screenCh.ok).toBe(true);
    if (screenCh.ok) {
      const doneScreen = await completeScreenChallenge(t.db, screenCh.session.id, opts(NOW));
      expect(doneScreen.ok).toBe(true);
    }

    const pornStart = await startPornMainSession(t.db, at(NOW));
    expect(pornStart.ok).toBe(true);
    if (pornStart.ok) {
      const pornEnd = await closePornMainVoluntary(t.db, { now: at(NOW) });
      expect(pornEnd.ok).toBe(true);
    }

    const dash = await getDiversDashboard(t.db, opts(NOW));
    const actId = dash.suggestions[0]?.activityId;
    expect(actId).toBeTruthy();
    const divers = await confirmDiversActivity(t.db, actId!, 'creq-10ib-b03', opts(NOW));
    expect(divers.ok).toBe(true);
  });
});

suite('V1-10I-B — B04 bilan KPI + géométrie charts + jour logique', () => {
  test('géométrie barres / courbes — positions et viewBox ≥ 320', () => {
    const n = 20;
    expect(bilanChartViewWidth(n, 'bar')).toBe(320);
    expect(bilanChartViewWidth(n, 'line')).toBe(400);
    expect(bilanChartBarX(0)).toBe(2);
    expect(bilanChartBarX(19)).toBe(306);
    expect(bilanChartLineX(0)).toBe(10);
    expect(bilanChartLineX(19)).toBe(390);
    const charts = fs.readFileSync(path.join(ROOT, 'src/design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/Math\.max\(points\.length \* 16, 320\)/);
    expect(charts).toMatch(/Math\.max\(points\.length \* 20, 320\)/);
  });

  test('KPI doubles + série porn — jour logique Europe/Paris', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
    await t.db.runAsync(
      `INSERT INTO porn_main_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('pms-10ib', 'closed', '2026-06-14T22:00:00.000Z', '2026-06-15T06:00:00.000Z', 28800, 'voluntary', '2026-06-15T06:00:00.000Z', '2026-06-15T06:00:00.000Z')`,
    );
    const series = await getEvolutionSeries(t.db, 'porn_abstinence_min', '7d', '2026-06-15', {
      timeZone: TZ,
      dayStartHour: 4,
      now: at('2026-06-15T12:00:00.000Z'),
    });
    const bucket = series.find((b) => b.startDate <= '2026-06-15' && b.endDate >= '2026-06-15');
    expect((bucket?.value ?? 0)).toBeGreaterThan(0);
    const tiles = await getBilanPeriodOverviewKpis(t.db, 'month', '2026-06-15', {
      timeZone: TZ,
      dayStartHour: 4,
      now: at('2026-06-15T12:00:00.000Z'),
    });
    expect(tiles.filter((x) => x.categoryId !== 'personnel').length).toBe(7);
    t.close();
  });
});

suite('V1-10I-B — B05 RPG smoke (transactions idempotentes, pas or combat ordinaire)', () => {
  test('combat victoire — pas de crédit or ledger combat', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
    await rpgRepo.grantItem(t.db, 'lantern');
    await rpgRepo.equipItem(t.db, 'hand', 'lantern');
    const ledgerBefore = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger WHERE resource = 'gold'`))?.c);
    expect((await startCombat(t.db)).ok).toBe(true);
    let view = await getKingdomView(t.db);
    let guard = 0;
    while (view.combat.active && !view.combat.outcome && guard < 25) {
      const act = view.combat.concentration >= 2 ? 'skill' : 'defend';
      await performCombatAction(t.db, act, view.combat.turnNumber, view.combat.updatedAt);
      view = await getKingdomView(t.db);
      guard += 1;
    }
    expect(view.combat.outcome).toBe('victory');
    const ledgerAfter = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger WHERE resource = 'gold'`))?.c,
    );
    expect(ledgerAfter).toBe(ledgerBefore);
    await dismissCombat(t.db);
    const forgeCraft = await t.db.getFirstAsync(
      `SELECT id FROM wallet_ledger WHERE reason LIKE '%forge%' OR idempotency_key LIKE 'forge:%' LIMIT 1`,
    );
    expect(forgeCraft).toBeFalsy();
    t.close();
  });
});

describe('V1-10I-B — B07 qa-visual-current strict', () => {
  test('script rejette loading / invalid et exige empreinte', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/qa-visual-current.mjs'), 'utf8');
    expect(src).toMatch(/computeVisualRenderFingerprint/);
    expect(src).toMatch(/captureStatus === 'loading'/);
    expect(src).toMatch(/captureStatus === 'invalid'/);
    expect(src).not.toMatch(/acceptable si pipeline non recapturé/);
  });
});

describe('V1-10I-B — B08 finitions (titres, ItemTile, RPG léger)', () => {
  test('ItemTile 2 lignes · royaume sans niveau répété · connectors skill', () => {
    const item = fs.readFileSync(path.join(ROOT, 'src/design-system/ux/ItemTile.tsx'), 'utf8');
    expect(item).toMatch(/numberOfLines=\{art \? 1 : 2\}/);
    const kingdom = fs.readFileSync(path.join(ROOT, 'src/design-system/KingdomScene.tsx'), 'utf8');
    expect(kingdom).not.toMatch(/Niveau.*Niveau/);
    const skills = fs.readFileSync(path.join(ROOT, 'src/design-system/hero/HeroSkillTreeGrid.tsx'), 'utf8');
    expect(skills).toMatch(/connector/);
    const camp = fs.readFileSync(path.join(ROOT, 'app/(tabs)/camp.tsx'), 'utf8');
    expect(camp).not.toMatch(/profile\?\.pseudo/);
  });
});