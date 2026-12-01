import { skillKindLabelFr } from '../data/content/heroSkillTree';
import {
  pornMonthVisualsForDb,
  screenFreeMonthVisualsForDb,
  sportMonthVisualsForDb,
  vapeMonthVisualsForDb,
} from '../domain/services/trackerMonthVisualsService';
import { loadTrackerDayDetail } from '../domain/services/trackerDayDetailService';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('Preview.19 — calendriers trackers', () => {
  test('compétences — kinds affichés en français', () => {
    expect(skillKindLabelFr('passive')).toBe('passif');
    expect(skillKindLabelFr('upgrade')).toBe('amélioration');
    expect(skillKindLabelFr('specialization')).toBe('spécialisation');
    expect(skillKindLabelFr('ultimate')).toBe('ultime');
  });
  const DAY = '2026-06-15';

  test('sport — séance libre seule ≠ échec', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, duration_sec, discipline_name, outcome, status, created_at, updated_at)
       VALUES ('s19-free', 'free', '2026-06-15T10:00:00.000Z', ?, 2400, 'Yoga', 'free', 'active', '2026-06-15T10:00:00.000Z', '2026-06-15T10:00:00.000Z')`,
      DAY,
    );
    const map = await sportMonthVisualsForDb(t.db, DAY, DAY);
    expect(map[DAY]).toBe('success');
    t.close();
  });

  test('sport — échec objectif sans activité libre', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO sport_goals (id, activity_id, metric, target_value, effective_from, source, created_at)
       VALUES ('g19-fail', 'pushups', 'reps', 20, '2026-06-01T00:00:00.000Z', 'manual', '2026-06-01T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO sport_sessions (id, activity_id, performed_at, local_date, reps, outcome, status, goal_id, goal_metric, goal_target, created_at, updated_at)
       VALUES ('s19-fail', 'pushups', '2026-06-15T10:00:00.000Z', ?, 2, 'failed', 'active', 'g19-fail', 'reps', 20, '2026-06-15T10:00:00.000Z', '2026-06-15T10:00:00.000Z')`,
      DAY,
    );
    const map = await sportMonthVisualsForDb(t.db, DAY, DAY);
    expect(map[DAY]).toBe('fail');
    t.close();
  });

  test('vape — session voided ne colore pas le jour en échec', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO vape_main_sessions (id, started_at, ended_at, status, end_reason, duration_sec, created_at, updated_at)
       VALUES ('v19-void', '2026-06-15T09:00:00.000Z', '2026-06-15T09:30:00.000Z', 'voided', 'vaped', 1800, '2026-06-15T09:00:00.000Z', '2026-06-15T09:30:00.000Z')`,
    );
    const map = await vapeMonthVisualsForDb(t.db, DAY, DAY);
    expect(map[DAY]).toBeUndefined();
    t.close();
  });

  test('vape — jour sans donnée ≠ échec', async () => {
    const t = await openNodeSqliteDb();
    const map = await vapeMonthVisualsForDb(t.db, DAY, DAY);
    expect(map[DAY]).toBeUndefined();
    t.close();
  });

  test('porn — voided sans rechute active', async () => {
    const t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT INTO porn_main_sessions (id, started_at, ended_at, status, end_reason, duration_sec, created_at, updated_at)
       VALUES ('p19-void', '2026-06-15T09:00:00.000Z', '2026-06-15T10:00:00.000Z', 'voided', 'relapsed', 3600, '2026-06-15T09:00:00.000Z', '2026-06-15T10:00:00.000Z')`,
    );
    const map = await pornMonthVisualsForDb(t.db, DAY, DAY);
    expect(map[DAY]).toBeUndefined();
    t.close();
  });

  test('sans écran — agrégation déterministe (succès gagne)', async () => {
    const t = await openNodeSqliteDb();
    const short = 10 * 60;
    const long = 20 * 60;
    const ts = '2026-06-15T08:00:00.000Z';
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('c19-long', 'no_screen', 'completed', '2026-06-15T08:00:00.000Z', '2026-06-15T08:20:00.000Z', ?, 1, ?, ?)`,
      long,
      ts,
      ts,
    );
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('c19-short', 'no_screen', 'interrupted', '2026-06-15T18:00:00.000Z', '2026-06-15T18:10:00.000Z', ?, 0, ?, ?)`,
      short,
      ts,
      ts,
    );
    const map = await screenFreeMonthVisualsForDb(t.db, DAY, DAY, 'UTC', 4);
    expect(map[DAY]).toBe('success');
    t.close();
  });

  test('sans écran — détail <15 min validé vs interrompu', async () => {
    const t = await openNodeSqliteDb();
    const ts = '2026-06-15T09:00:00.000Z';
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('c19-ok', 'no_screen', 'completed', '2026-06-15T09:00:00.000Z', '2026-06-15T09:10:00.000Z', 600, 1, ?, ?)`,
      ts,
      ts,
    );
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('c19-int', 'no_screen', 'interrupted', '2026-06-15T11:00:00.000Z', '2026-06-15T11:08:00.000Z', 480, 0, ?, ?)`,
      ts,
      ts,
    );
    const detail = await loadTrackerDayDetail('screen_free', DAY, { timeZone: 'UTC', dayStartHour: 4, db: t.db });
    expect(detail.lines).toHaveLength(2);
    expect(detail.lines[0]?.primary).toMatch(/sans récompense|<15 min/);
    expect(detail.lines[1]?.primary).toMatch(/interrompue/);
    t.close();
  });
});