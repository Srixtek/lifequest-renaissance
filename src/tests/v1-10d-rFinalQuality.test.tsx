import * as fs from 'fs';
import * as path from 'path';
import * as kingdomRepo from '../data/db/repositories/kingdomRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import {
  BILAN_CATEGORY_EVOLUTION_METRICS,
  defaultEvolutionMetric,
  getBilanPeriodOverviewKpis,
  getBilanPersonnelPeriodKpi,
  getEvolutionSeries,
} from '../domain/services/bilanAdvancedService';
import { confirmBuildingUpgrade, startTrainingCombat } from '../domain/services/kingdomService';
import { heroSkillNextPointAtLevel, heroSkillPointsBudget } from '../data/content/heroSkillTree';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const dbSuite = nodeSqliteAvailable() ? describe : describe.skip;

dbSuite('V1-10D-R — entraînement (8 étapes)', () => {
  test('parcours sqlite complet', async () => {
    const t = await openNodeSqliteDb();
    const now = new Date().toISOString();

    const blocked = await startTrainingCombat(t.db);
    expect(blocked.ok).toBe(false);
    expect(blocked.code).toBe('no_gym');

    const lvl = await kingdomRepo.getBuildingLevel(t.db, 'training');
    expect(lvl.level).toBe(0);

    await rpgRepo.addGold(t.db, 50, 'test', 'training:seed:gold', now);
    const up0 = await confirmBuildingUpgrade(t.db, 'training', 0);
    expect(up0.ok).toBe(true);

    const ok = await startTrainingCombat(t.db);
    expect(ok.ok).toBe(true);
    const st = await kingdomRepo.getCombatState(t.db);
    expect(st.combatMode).toBe('training');

    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    expect(goldBefore).toBe(40);

    const resume = await startTrainingCombat(t.db);
    expect(resume.ok).toBe(true);

    await rpgRepo.addGold(t.db, 30, 'test', 'training:seed:gold2', now);
    const up1 = await confirmBuildingUpgrade(t.db, 'training', 1);
    expect(up1.ok).toBe(true);

    const afterUp = await startTrainingCombat(t.db);
    expect(afterUp.ok).toBe(true);

    t.close();
  });
});

dbSuite('V1-10D-R — métriques évolution (8 cas)', () => {
  const anchor = '2026-06-15';
  const bilanOpts = { now: new Date('2026-06-20T12:00:00.000Z') };
  const cases: Array<{
    metric: (typeof BILAN_CATEGORY_EVOLUTION_METRICS)['sport'][number];
    seed: (db: Awaited<ReturnType<typeof openNodeSqliteDb>>['db']) => Promise<void>;
    expectPositive: boolean;
  }> = [
    {
      metric: 'sport_minutes',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, duration_sec, outcome, status, created_at, updated_at)
           VALUES ('r-sm', 'pushups', '2026-06-10T10:00:00.000Z', '2026-06-10', 1200, 'free', 'active', '2026-06-10T10:00:00.000Z', '2026-06-10T10:00:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'sport_walk_km',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, duration_sec, distance_m, outcome, status, created_at, updated_at)
           VALUES ('r-wk', 'walking', '2026-06-11T10:00:00.000Z', '2026-06-11', 600, 2500, 'free', 'active', '2026-06-11T10:00:00.000Z', '2026-06-11T10:00:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'alcool_grams',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO alcohol_consumptions (id, drink_type, volume_ml_x10, abv_x10, quantity_x100, alcohol_mg, consumed_at, local_date, status, created_at, updated_at)
           VALUES ('r-al', 'beer', 5000, 500, 100, 12000, '2026-06-12T20:00:00.000Z', '2026-06-12', 'active', '2026-06-12T20:00:00.000Z', '2026-06-12T20:00:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'alcool_abstinence_min',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, created_at, updated_at)
           VALUES ('r-ab', 'closed', '2026-06-13T08:00:00.000Z', '2026-06-13T10:00:00.000Z', 7200, '2026-06-13T08:00:00.000Z', '2026-06-13T10:00:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'vape_abstinence_min',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO vape_main_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
           VALUES ('r-vp', 'closed', '2026-06-10T10:00:00.000Z', '2026-06-10T11:00:00.000Z', 3600, 'voluntary', '2026-06-10T11:00:00.000Z', '2026-06-10T11:00:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'proches_calls',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO proches_contacts (id, name, status, created_at, updated_at)
           VALUES ('pc1', 'Test', 'active', '2026-06-01T00:00:00.000Z', '2026-06-01T00:00:00.000Z')`,
        );
        await db.runAsync(
          `INSERT INTO proches_calls (id, contact_id, status, called_at, local_date, created_at, updated_at)
           VALUES ('r-pc', 'pc1', 'active', '2026-06-10T12:00:00.000Z', '2026-06-10', '2026-06-10T12:00:00.000Z', '2026-06-10T12:00:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'sans_ecran_min',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
           VALUES ('r-sc', 'no_screen', 'completed', '2026-06-10T08:00:00.000Z', '2026-06-10T08:30:00.000Z', 1800, 1, '2026-06-10T08:30:00.000Z', '2026-06-10T08:30:00.000Z')`,
        );
      },
      expectPositive: true,
    },
    {
      metric: 'porn_abstinence_min',
      seed: async (db) => {
        await db.runAsync(
          `INSERT INTO porn_main_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
           VALUES ('r-pn', 'closed', '2026-06-10T09:00:00.000Z', '2026-06-10T09:45:00.000Z', 2700, 'voluntary', '2026-06-10T09:45:00.000Z', '2026-06-10T09:45:00.000Z')`,
        );
      },
      expectPositive: true,
    },
  ];

  test.each(cases.map((c, i) => [c.metric, i, c] as const))('%s', async (_metric, _i, c) => {
    const t = await openNodeSqliteDb();
    await c.seed(t.db);
    const series = await getEvolutionSeries(t.db, c.metric, '30d', anchor, bilanOpts);
    const total = series.reduce((s, b) => s + (b.value ?? 0), 0);
    if (c.expectPositive) expect(total).toBeGreaterThan(0);
    t.close();
  });

  test('overview 7 tuiles + personnel séparé', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, category_id, sensitive, follow_without_xp, created_at)
       VALUES ('g-pers', 'Perso test', 'count', NULL, 1, 'active', 'freq_regulation', 'personnel', 1, 0, '2026-06-01T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO tracking_events (id, goal_id, local_date, status, value, note, created_at, updated_at)
       VALUES ('te-pers', 'g-pers', '2026-06-14', 'success', 1, NULL, '2026-06-14T10:00:00.000Z', '2026-06-14T10:00:00.000Z')`,
    );
    const tiles = await getBilanPeriodOverviewKpis(t.db, '30d', anchor, bilanOpts);
    expect(tiles).toHaveLength(7);
    expect(tiles.map((x) => x.categoryId)).not.toContain('personnel');
    const pers = await getBilanPersonnelPeriodKpi(t.db, '30d', anchor, bilanOpts);
    expect(pers.value).toMatch(/1 suivi/);
    t.close();
  });
});

describe('V1-10D-R — fichiers critiques', () => {
  test('training.tsx — BuildingUpgradeCard, pas bouton arène', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/training.tsx'), 'utf8');
    expect(src).toMatch(/BuildingUpgradeCard/);
    expect(src).not.toMatch(/Arène officielle/);
    expect(src).toMatch(/confirmBuildingUpgrade/);
  });

  test('stats.tsx — grille KPI, pas compteurs 8 lignes', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(src).toMatch(/kpiGrid/);
    expect(src).not.toMatch(/7 catégories — activité période/);
    expect(src).toMatch(/BILAN_EVOLUTION_METRIC_LABELS/);
  });

  test('CategoryHeader — icônes 48dp', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CategoryHeader.tsx'), 'utf8');
    expect(src).toMatch(/nav_back/);
    expect(src).toMatch(/nav_settings/);
    expect(src).toMatch(/minHeight: 48/);
    expect(src).not.toMatch(/‹ Habitudes/);
  });

  test('sport et alcool — métriques explicites', () => {
    expect(defaultEvolutionMetric('sport')).toBe('sport_minutes');
    expect(BILAN_CATEGORY_EVOLUTION_METRICS.alcool).toEqual(['alcool_grams', 'alcool_abstinence_min']);
    const svc = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAdvancedService.ts'), 'utf8');
    expect(svc).not.toMatch(/bucketMetricForCategory/);
    expect(svc).toMatch(/bucketMetricForEvolutionId/);
  });

  test('hero — prochain point compétence', () => {
    expect(heroSkillPointsBudget(3)).toBe(1);
    expect(heroSkillNextPointAtLevel(3)).toBe(5);
  });

  test('adventure — sans panneau intro forge', () => {
    const adv = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(adv).not.toMatch(/Première victoire arène/);
  });
});