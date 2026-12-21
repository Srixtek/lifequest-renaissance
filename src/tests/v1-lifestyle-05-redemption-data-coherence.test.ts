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
});