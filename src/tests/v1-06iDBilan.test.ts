import * as fs from 'fs';
import * as path from 'path';
import { migrate } from '../data/db/client';
import { challengeSessionsSupportsNoPorn } from '../data/db/migrations/023_pornography_tracker';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import {
  getBilanOverview,
  getCategoryDistribution,
  getEvolutionSeries,
  getPornCategoryKpis,
  BILAN_EXTRA_CATEGORIES,
} from '../domain/services/bilanAdvancedService';
import { chartBuckets } from '../domain/services/bilanAnalyticsService';
import {
  getSharedGoldEarnedToday,
  SHARED_DAILY_GOLD_CAP,
  utcDayStart,
} from '../domain/services/goldDailyCap';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-06I-D — Bilan avancé, plafond or, mig 023', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('1. trois vues Bilan (fichiers)', () => {
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(stats).toMatch(/BilanViewTabs/);
    const charts = fs.readFileSync(path.join(__dirname, '../design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/Vue d'ensemble/);
    expect(stats).toMatch(/viewTab === 'calendar'/);
    expect(stats).toMatch(/viewTab === 'category'/);
    expect(stats).not.toMatch(/XP totale/);
  });

  test('2. MonthlyCalendar conservé, pas de 3e calendrier Proches', () => {
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    const proches = fs.readFileSync(path.join(__dirname, '../design-system/ProchesTracker.tsx'), 'utf8');
    expect(stats).toMatch(/MonthlyCalendar/);
    expect(stats).toMatch(/<MonthlyCalendar/);
    expect(proches).not.toMatch(/buildMonthGrid/);
  });

  test('3. granularité 1 an', () => {
    const dates = Array.from({ length: 365 }, (_, i) => `2025-${String(Math.floor(i / 28) + 1).padStart(2, '0')}-${String((i % 28) + 1).padStart(2, '0')}`);
    const { size } = chartBuckets(dates);
    expect(size).toBeGreaterThan(1);
  });

  test('4. unknown ≠ 0 dans graphiques (barres neutres)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/BilanCharts.tsx'), 'utf8');
    expect(src).toMatch(/value != null/);
    expect(src).toMatch(/colors\.line/);
  });

  test('5. catégorie Pornographie distincte (tables 023)', async () => {
    const kpis = await getPornCategoryKpis(t.db, '30d', '2026-03-15');
    expect(kpis.some((k) => k.label === 'Record validé')).toBe(true);
    expect(BILAN_EXTRA_CATEGORIES.porn.label).toMatch(/Pornographie/);
  });

  test('6. vue d\'ensemble : quêtes et actions réelles', async () => {
    const lines = await getBilanOverview(t.db, '7d', '2026-03-15');
    expect(lines.map((l) => l.label)).toEqual(
      expect.arrayContaining(['Quêtes accomplies', 'Actions réelles']),
    );
  });

  test('7. répartition par catégorie', async () => {
    const dist = await getCategoryDistribution(t.db, '30d', '2026-03-15');
    expect(Array.isArray(dist)).toBe(true);
  });

  test('8. évolution : null si aucune donnée', async () => {
    const series = await getEvolutionSeries(t.db, 'real_actions', '7d', '2026-03-15');
    expect(series.every((b) => b.value === null || b.value >= 0)).toBe(true);
  });

  test('9. porn compté dans le plafond or partagé', async () => {
    const day = utcDayStart(new Date('2026-03-10T12:00:00Z'));
    await rpgRepo.addGold(t.db, 10, 'porn', 'porn:main:seed:step:1', day);
    await rpgRepo.addGold(t.db, 5, 'adapt', 'adaptive:porn:delay:tier:0:gold', day);
    const earned = await getSharedGoldEarnedToday(t.db, day);
    expect(earned).toBe(15);
  });

  test('10. plafond vape + quêtes + porn + sport même jour sans double real-action', async () => {
    const day = utcDayStart(new Date('2026-03-10T12:00:00Z'));
    await rpgRepo.addGold(t.db, 20, 'renewable', 'renewable:a:reward', day);
    await rpgRepo.addGold(t.db, 10, 'vape', 'vape:main:x:step:1', day);
    await rpgRepo.addGold(t.db, 8, 'porn', 'porn:main:y:step:1', day);
    await rpgRepo.addGold(t.db, 6, 'sport', 'real-action:base:sport:walk:1', day);
    const earned = await getSharedGoldEarnedToday(t.db, day);
    expect(earned).toBe(44);
  });

  test('11. migration 023 : support no_porn après upgrade', async () => {
    expect(await challengeSessionsSupportsNoPorn(t.db)).toBe(true);
  });

  test('12. migration 023 : idempotent si déjà en 023', async () => {
    const before = await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM challenge_sessions`);
    await migrate(t.db);
    const after = await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM challenge_sessions`);
    expect(after?.c).toBe(before?.c);
  });

  test('13. migration 022→023 : FK sport et adaptatif conservées', async () => {
    const base = await openNodeSqliteDb(undefined, 22);
    const csId = 'cs_mig_test';
    const sportId = 'sp_mig_test';
    await base.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, started_utc, state, duration_sec, user_confirmed, created_at, updated_at)
       VALUES (?, 'sport', '2026-01-01T00:00:00Z', 'completed', 1200, 1, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
      csId,
    );
    await base.db.runAsync(
      `INSERT INTO sport_sessions (id, activity_id, local_date, status, duration_sec, source_challenge_id, performed_at, created_at, updated_at)
       VALUES (?, 'walking', '2026-01-01', 'active', 1200, ?, '2026-01-01T10:00:00Z', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
      sportId,
      csId,
    );
    await base.db.runAsync(
      `INSERT INTO adaptive_challenge_attempts
         (id, habit_category, format, tier_index, outcome, challenge_session_id, target_duration_sec, started_at, created_at, updated_at)
       VALUES ('att1', 'vape', 'delay_craving', 0, 'success', ?, 300, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')`,
      csId,
    );
    const goldBefore = await base.db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM wallet_ledger`);
    await migrate(base.db);
    expect(await challengeSessionsSupportsNoPorn(base.db)).toBe(true);
    const fk = await base.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk.length).toBe(0);
    const sport = await base.db.getFirstAsync<{ source_challenge_id: string }>(
      `SELECT source_challenge_id FROM sport_sessions WHERE id = ?`,
      sportId,
    );
    expect(sport?.source_challenge_id).toBe(csId);
    const goldAfter = await base.db.getFirstAsync<{ n: number }>(`SELECT COUNT(*) AS n FROM wallet_ledger`);
    expect(goldAfter?.n).toBe(goldBefore?.n);
    base.close();
  });

  test('14. libellés FR Bilan (pas d\'ids techniques visibles)', () => {
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(stats).not.toMatch(/template_id/);
    const adv = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(adv).toMatch(/Quêtes accomplies/);
  });

  test('15. react-native-svg graphiques', () => {
    const charts = fs.readFileSync(path.join(__dirname, '../design-system/BilanCharts.tsx'), 'utf8');
    expect(charts).toMatch(/react-native-svg/);
    expect(charts).toMatch(/BilanLineChart/);
    expect(charts).toMatch(/BilanBarChart/);
    expect(charts).toMatch(/BilanPieChart/);
  });

  test('16. périodes 7j/30j/1an/mois civil dans stats', () => {
    const periods = fs.readFileSync(path.join(__dirname, '../design-system/bilan/BilanStatsUi.tsx'), 'utf8');
    expect(periods).toMatch(/'7d'/);
    expect(periods).toMatch(/'30d'/);
    expect(periods).toMatch(/'365d'/);
    expect(periods).toMatch(/'month'/);
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(stats).toMatch(/PeriodSelector/);
  });
});