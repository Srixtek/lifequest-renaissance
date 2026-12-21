/**
 * Cohérence métier Accueil / Habitudes / Bilan — fixture 90j (redemption gate).
 */
import { migrate } from '../data/db/client';
import { weekBoundsMondaySunday } from '../domain/rules/weeklyTracking';
import { loadBilanHautesTerresSynth } from '../domain/services/bilanHautesTerresSynthService';
import { countCategoryDocumentedDays } from '../domain/services/habitCategoryDocumentedDaysService';
import { loadHabitsWeekOverview } from '../domain/services/habitsWeekAggregateService';
import { groupGoalsByCategory } from '../data/content/habitCategories';
import {
  seedLifestyleRedemptionFixture,
  assertFixtureNonEmpty,
} from './helpers/lifestyleRedemptionFixture';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as goalRepo from '../data/db/repositories/goalRepo';
import {
  categoryAbstinenceDaySet,
  categoryDocumentedDaySet,
} from '../domain/services/habitCategoryDocumentedDaysService';
import * as profileRepo from '../data/db/repositories/profileRepo';
import { confirmGoalDay } from '../domain/services/trackingService';

const run = process.env.JEST_LIFESTYLE_PRODUCT === '1';
const describeIf = run ? describe : describe.skip;

describeIf('LIFESTYLE 05 — cohérence données trackers (Fixture90j)', () => {
  test('semaine courante : vape Habitudes abstinence ⊆ Bilan vape renseignés ⊆ jours actifs 90j', async () => {
    if (!nodeSqliteAvailable()) return;
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const stats = await seedLifestyleRedemptionFixture(t.db);
    assertFixtureNonEmpty(stats);
    const anchor = stats.anchorEnd;
    const goals = await goalRepo.listGoals(t.db, true);
    const goalsByCategory = groupGoalsByCategory(goals);
    const { start, end } = weekBoundsMondaySunday(anchor);
    const overview = await loadHabitsWeekOverview(t.db, anchor, goalsByCategory, 3);
    const synth90 = await loadBilanHautesTerresSynth(t.db, '90d', anchor);
    const vapeRow = overview.rows.find((r) => r.categoryId === 'vape');
    const vapeReg = synth90.regularity.find((r) => r.categoryId === 'vape');
    expect(vapeRow).toBeDefined();
    expect(vapeReg).toBeDefined();
    expect(vapeReg!.days).toBeGreaterThan(0);
    expect(synth90.activeDays).toBeGreaterThan(0);
    expect(vapeRow!.summaryLine).toMatch(/sans vape|renseignés/);
    expect(vapeRow!.activeDays).toBeLessThanOrEqual(vapeReg!.days);
    const weekDocVape = await countCategoryDocumentedDays(t.db, 'vape', start, end);
    expect(weekDocVape).toBe(vapeRow!.activeDays);
    expect(end >= start).toBe(true);
    t.close();
  });

  test('aucune catégorie Bilan 90j à 0 alors que tracking fixture alimente la semaine', async () => {
    if (!nodeSqliteAvailable()) return;
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const stats = await seedLifestyleRedemptionFixture(t.db);
    assertFixtureNonEmpty(stats);
    const synth = await loadBilanHautesTerresSynth(t.db, '90d', stats.anchorEnd);
    for (const line of synth.regularity) {
      expect(line.days).toBeGreaterThan(0);
    }
    t.close();
  });

  test('vape/porno — clôture volontaire documente le jour sans compter en abstinence journée complète', async () => {
    if (!nodeSqliteAvailable()) return;
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const day = '2026-06-15';
    await profileRepo.upsertProfile(t.db, {
      id: 'abst',
      pseudo: 'AbstinenceQA',
      classId: 'rodeur',
      tone: 'sobre',
      dayStartHour: 4,
      timezone: 'Europe/Paris',
      createdAt: '2026-01-01T00:00:00.000Z',
      onboardingDone: true,
    });
    await t.db.runAsync(
      `INSERT INTO goal_definitions
       (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
       VALUES ('g_vape', 'Vape', 'abstinence', 'day', 1, 'active', 'vape_sessions', 0, 0, '2026-01-01T00:00:00.000Z', 'vape'),
             ('g_porn', 'Porn', 'abstinence', 'day', 1, 'active', 'porn_abstinence', 0, 0, '2026-01-01T00:00:00.000Z', 'porn')`,
    );
    await t.db.runAsync(
      `INSERT INTO goal_versions
       (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
       VALUES ('gv_v', 'g_vape', 1, 'normal', NULL, 'daily', NULL, NULL, '2026-01-01', NULL),
              ('gv_p', 'g_porn', 1, 'normal', NULL, 'daily', NULL, NULL, '2026-01-01', NULL)`,
    );
    await t.db.runAsync(
      `INSERT INTO vape_main_sessions
       (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('v-short', 'closed', '2026-06-15T08:00:00.000Z', '2026-06-15T08:30:00.000Z', 1800, 'voluntary', '2026-06-15T08:00:00.000Z', '2026-06-15T08:30:00.000Z'),
              ('v-same-vaped', 'closed', '2026-06-15T20:00:00.000Z', '2026-06-15T20:05:00.000Z', 300, 'vaped', '2026-06-15T20:00:00.000Z', '2026-06-15T20:05:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO porn_main_sessions
       (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('p-short', 'closed', '2026-06-15T09:00:00.000Z', '2026-06-15T09:20:00.000Z', 1200, 'voluntary', '2026-06-15T09:00:00.000Z', '2026-06-15T09:20:00.000Z')`,
    );
    const vapeDoc = await categoryDocumentedDaySet(t.db, 'vape', day, day);
    const vapeAbs = await categoryAbstinenceDaySet(t.db, 'vape', day, day);
    const pornDoc = await categoryDocumentedDaySet(t.db, 'porn', day, day);
    const pornAbs = await categoryAbstinenceDaySet(t.db, 'porn', day, day);
    expect(vapeDoc.has(day)).toBe(true);
    expect(pornDoc.has(day)).toBe(true);
    expect(vapeAbs.has(day)).toBe(false);
    expect(pornAbs.has(day)).toBe(false);

    await confirmGoalDay(t.db, 'g_vape', day, 'success', null, null);
    const vapeAbsDeclared = await categoryAbstinenceDaySet(t.db, 'vape', day, day);
    expect(vapeAbsDeclared.has(day)).toBe(true);
    t.close();
  });
});