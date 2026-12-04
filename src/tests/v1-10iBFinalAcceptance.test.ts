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
import {
  bilanChartBarX,
  bilanChartBarWidth,
  bilanChartLineX,
  bilanChartViewWidth,
  BILAN_CHART_BAR_INSET,
  BILAN_CHART_LINE_INSET,
} from '../design-system/bilanChartGeometry';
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
import { confirmForgeCraft, confirmForgeUpgrade } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import {
  closeAlcoholAbstinenceVoluntary,
  startAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import * as forgeEquipmentRepo from '../data/db/repositories/forgeEquipmentRepo';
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

async function seedLegacyWeekly12Gold(t: TestDb, inst: string, evKeys: string[]) {
  for (const ev of evKeys) {
    await t.db.runAsync(
      `INSERT INTO real_action_base_rewards
         (id, evidence_key, evidence_group, source, action_kind, base_gold, ledger_key, occurred_at, created_at, policy_version)
       VALUES (?, ?, ?, 'sport', 'sport_achieved', 4, ?, ?, ?, 2)`,
      `rab_${ev}`,
      ev,
      `grp:${ev}`,
      `real-action:base:${ev}`,
      NOW,
      NOW,
    );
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
  await rpgRepo.creditGold(t.db, 12, 'hebdo', `real-action:bonus:weekly:${inst}`, NOW);
}

async function sumOpenCompensationDebt(t: TestDb): Promise<number> {
  const row = await t.db.getFirstAsync<{ s: number }>(
    `SELECT COALESCE(SUM(amount_owed), 0) AS s FROM gold_compensation_debt`,
  );
  return Number(row?.s ?? 0);
}

suite('V1-10I-B — B01 économie résiduelle (10 scénarios SQLite)', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
  });
  afterEach(() => t.close());

  test('S01 — legacy 12 or, 3 preuves équivalentes → 4+4+4, ordres multiples, dette', async () => {
    const evKeys = ['ev10ib-a', 'ev10ib-b', 'ev10ib-c'] as const;
    const orders = [
      [0, 1, 2],
      [2, 0, 1],
      [1, 2, 0],
    ] as const;

    for (const order of orders) {
      const inst = `wqi_10ib_legacy_${order.join('')}`;
      await seedLegacyWeekly12Gold(t, inst, [...evKeys]);
      const startBal = await rpgRepo.getGoldBalance(t.db);
      expect(startBal).toBe(12);
      let expectedBal = startBal;
      for (const idx of order) {
        const ev = evKeys[idx]!;
        await t.db.withExclusiveTransactionAsync(async (tx) => {
          await compensateAndReleaseEvidence(tx, ev, 'Annulation legacy', at('2026-06-16T10:00:00.000Z'));
        });
        expectedBal -= 4;
        expect(await rpgRepo.getGoldBalance(t.db)).toBe(expectedBal);
        const trace = await t.db.getFirstAsync<{ gross_gold: number }>(
          `SELECT gross_gold FROM economy_compensation_traces WHERE evidence_key = ?`,
          ev,
        );
        expect(trace?.gross_gold).toBe(4);
      }
      expect(
        Number(
          (await t.db.getFirstAsync<{ c: number }>(
            `SELECT COUNT(*) AS c FROM quest_evidence_allocations WHERE instance_id = ?`,
            inst,
          ))?.c,
        ),
      ).toBe(0);
      const traceSum = Number(
        (await t.db.getFirstAsync<{ s: number }>(
          `SELECT COALESCE(SUM(gross_gold),0) AS s FROM economy_compensation_traces WHERE instance_id = ?`,
          inst,
        ))?.s ?? 0,
      );
      expect(traceSum).toBe(12);
      expect(await rpgRepo.getGoldBalance(t.db)).toBe(0);
      const debt = await sumOpenCompensationDebt(t);
      const netPosition = (await rpgRepo.getGoldBalance(t.db)) - debt;
      expect(netPosition).toBe(0);
    }

    const instDebt = 'wqi_10ib_legacy_debt';
    await seedLegacyWeekly12Gold(t, instDebt, [...evKeys]);
    const balSpend = await rpgRepo.getGoldBalance(t.db);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await rpgRepo.spendGold(tx, balSpend, 'dépense totale', 'spend-legacy-all', NOW);
    });
    let debtAfterSpend = await sumOpenCompensationDebt(t);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      const rev = await compensateAndReleaseEvidence(tx, evKeys[0]!, 'Annulation dette', at('2026-06-16T11:00:00.000Z'));
      expect(rev.reversedGold).toBe(0);
      expect(rev.debtGold).toBe(4);
    });
    debtAfterSpend = await sumOpenCompensationDebt(t);
    expect(debtAfterSpend).toBeGreaterThan(0);
    expect((await rpgRepo.getGoldBalance(t.db)) - debtAfterSpend).toBeLessThan(0);
    await rpgRepo.creditGold(t.db, 20, 'seed', 'repay-legacy', NOW);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evKeys[1]!, 'Annulation 2', at('2026-06-16T12:00:00.000Z'));
    });
    expect(await rpgRepo.getGoldBalance(t.db)).toBeGreaterThanOrEqual(8);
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

  test('S11 — partiel compensé puis deux annulations : parts figées + plafond brut', async () => {
    const inst = 'wqi_10ib_r2_partial';
    const weeklyKey = `real-action:bonus:weekly:${inst}`;
    const evKeys = ['ev10ib-p1', 'ev10ib-p2', 'ev10ib-p3'] as const;
    await seedLegacyWeekly12Gold(t, inst, [...evKeys]);
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evKeys[0]!, 'Annulation 1', at('2026-06-16T10:00:00.000Z'));
    });
    const sharesAfterFirst = await t.db.getAllAsync<{ evidence_key: string; weekly_bonus_share: number }>(
      `SELECT evidence_key, weekly_bonus_share FROM quest_evidence_allocations WHERE instance_id = ? ORDER BY evidence_key`,
      inst,
    );
    for (const row of sharesAfterFirst) {
      expect(Number(row.weekly_bonus_share)).toBe(4);
    }
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evKeys[1]!, 'Annulation 2', at('2026-06-16T11:00:00.000Z'));
    });
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateAndReleaseEvidence(tx, evKeys[2]!, 'Annulation 3', at('2026-06-16T12:00:00.000Z'));
    });
    const traceSum = Number(
      (await t.db.getFirstAsync<{ s: number }>(
        `SELECT COALESCE(SUM(gross_gold),0) AS s FROM economy_compensation_traces WHERE instance_id = ?`,
        inst,
      ))?.s ?? 0,
    );
    expect(traceSum).toBe(12);
    expect(traceSum).toBeLessThanOrEqual(12);
    const paid = Number(
      (await t.db.getFirstAsync<{ amount: number }>(
        `SELECT amount FROM wallet_ledger WHERE idempotency_key = ? AND resource = 'gold'`,
        weeklyKey,
      ))?.amount ?? 0,
    );
    expect(traceSum).toBeLessThanOrEqual(paid);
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

suite('V1-10I-B — B02 sauvegarde représentative unique + compat porn', () => {
  test('fixture riche — export/import, double import, FK, compensation post-restore', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t);
    await rpgRepo.creditGold(t.db, 420, 'seed', 'rep-b02', NOW);
    await rpgRepo.addShards(t.db, 12, 'seed', 'rep-sh');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d-rep','void:rep',8,'compensation',?)`,
      NOW,
    );
    await t.db.runAsync(
      `UPDATE kingdom_campaign SET highest_unlocked = 14, cleared_stages_json = '["eloria_forest_10"]'`,
    );
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    await confirmForgeCraft(t.db, 'eq_capuche_voyage');
    await confirmForgeUpgrade(t.db, 'eq_capuche_voyage', 0);
    await startCombat(t.db);
    await startVapeMainSession(t.db, at('2026-06-01T08:00:00.000Z'));
    await declareVape(t.db, { now: at('2026-06-01T09:00:00.000Z') });
    await startPornMainSession(t.db, at('2026-06-01T10:00:00.000Z'));
    await closePornMainVoluntary(t.db, { now: at('2026-06-01T11:00:00.000Z') });
    await startAlcoholAbstinenceSession(t.db, at('2026-06-01T12:00:00.000Z'));
    await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-06-01T14:00:00.000Z') });
    await t.db.runAsync(
      `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
       VALUES ('g_rep_porn', 'Pornographie', 'limit', 'séances', 1, 'active', 'porn_abstinence', 0, 0, ?, 'personnel')`,
      NOW,
    );

    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const debtBefore = Number(
      (await t.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd-rep'`))
        ?.amount_owed,
    );
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    expect((data.vape_main_sessions ?? []).length).toBeGreaterThanOrEqual(1);
    expect((data.porn_main_sessions ?? []).length).toBeGreaterThanOrEqual(1);
    expect((data.goal_definitions ?? []).length).toBeGreaterThanOrEqual(1);

    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect(
      Number((await t2.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd-rep'`))?.amount_owed),
    ).toBe(debtBefore);
    expect(await t2.db.getAllAsync(`PRAGMA foreign_key_check`)).toEqual([]);
    const ledgerBefore = Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    const tracesBefore = Number(
      (await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces`))?.c,
    );
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect(Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c)).toBe(ledgerBefore);
    expect(Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces`))?.c)).toBe(
      tracesBefore,
    );
    const restored = await t2.db.getFirstAsync<{ template_id: string; category_id: string }>(
      `SELECT template_id, category_id FROM goal_definitions WHERE id = 'g_rep_porn'`,
    );
    expect(categoryForGoal({ templateId: restored!.template_id, categoryId: restored!.category_id as import('../domain/models/types').HabitCategoryId })).toBe('porn');
    const progress = await campaignRepo.getCampaignProgress(t2.db);
    expect(progress.highestUnlocked).toBeGreaterThanOrEqual(1);
    const forge = await forgeEquipmentRepo.getForgedEquipment(t2.db, 'eq_capuche_voyage');
    expect(forge?.upgradeLevel).toBe(1);
    t.close();
    t2.close();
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
      const doneScreen = await completeScreenChallenge(t.db, screenCh.session.id, true);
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
  test('géométrie barres / courbes — positions 1/3/7/30/52 et viewBox ≥ 320', () => {
    for (const n of [1, 3, 7, 30, 52] as const) {
      const wBar = bilanChartViewWidth(n, 'bar');
      const wLine = bilanChartViewWidth(n, 'line');
      expect(wBar).toBe(Math.max(n * 16, 320));
      expect(wLine).toBe(Math.max(n * 20, 320));
      expect(bilanChartBarX(0, n)).toBe(BILAN_CHART_BAR_INSET);
      expect(bilanChartLineX(0, n)).toBe(BILAN_CHART_LINE_INSET);
      if (n >= 2) {
        const barW = bilanChartBarWidth(n);
        expect(bilanChartBarX(n - 1, n)).toBe(wBar - BILAN_CHART_BAR_INSET - barW);
        expect(bilanChartLineX(n - 1, n)).toBe(wLine - BILAN_CHART_LINE_INSET);
      }
    }
    const charts = fs.readFileSync(path.join(ROOT, 'src/design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/bilanChartViewWidth/);
    expect(charts).toMatch(/bilanChartBarX/);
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
  test('script rejette loading / invalid, assertions loading, empreinte obligatoire', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts/qa-visual-current.mjs'), 'utf8');
    expect(src).toMatch(/computeVisualRenderFingerprint/);
    expect(src).toMatch(/captureStatus !== 'loading'/);
    expect(src).toMatch(/captureStatus !== 'invalid'/);
    expect(src).toMatch(/visual-qa-loading/);
    expect(src).toMatch(/pngHash/);
    expect(src).not.toMatch(/acceptable si pipeline non recapturé/);
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa/visual/capture-metadata.json'), 'utf8'));
    const invalidDaily = (meta.shots ?? []).filter(
      (s: { captureId?: string; captureStatus?: string }) =>
        ['IA04', 'IA05', 'IA09', 'IA10'].includes(s.captureId ?? '') && s.captureStatus !== 'loading',
    );
    expect(invalidDaily).toEqual([]);
  });
});

describe('V1-10I-B-R — LOT 6 finitions calendrier', () => {
  test('MonthlyCalendar — futur distinct de inconnu', () => {
    const src = fs.readFileSync(path.join(ROOT, 'src/design-system/MonthlyCalendar.tsx'), 'utf8');
    expect(src).toMatch(/future: palette\.bgElevated/);
    expect(src).toMatch(/unknown: palette\.line/);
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