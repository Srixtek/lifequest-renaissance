jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

import { confirmGoalDay } from '../domain/services/trackingService';
import { addCall, addContact, cancelCall } from '../domain/services/prochesTrackerService';
import { addSession, editSession } from '../domain/services/sportTrackerService';
import { addConsumption, declareZeroDay } from '../domain/services/alcoholTrackerService';
import { declareVape, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { reconcileHabitProjectionsForDates, reconcileVapeDays } from '../domain/services/habitTrackerProjectionService';
import { isHabitProjectionNote } from '../domain/rules/habitProjection';
import { validateDrinkForm } from '../domain/rules/alcohol';
import { validateSessionForm } from '../domain/rules/sport';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const at = (iso: string) => new Date(iso);
const opts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: 4, now: at(nowIso) });
const NOW = '2026-03-11T12:00:00.000Z';

async function seedProfile(t: TestDb) {
  await t.db.runAsync(
    `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
     VALUES ('p1', 'Test', 'warrior', 'fantasy', 4, ?, '2026-01-01T00:00:00.000Z', 1)`,
    TZ,
  );
}

async function insertGoal(
  t: TestDb,
  row: {
    id: string;
    templateId: string;
    kind: string;
    unit?: string | null;
    categoryId?: string;
    target?: number | null;
    schedule?: 'daily' | 'weekly';
    weeklyTarget?: number | null;
  },
) {
  await t.db.execAsync(`
    INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
      VALUES ('${row.id}', 'T', '${row.kind}', ${row.unit ? `'${row.unit}'` : 'NULL'}, 1, 'active', '${row.templateId}', 0, 0, '2026-01-01T00:00:00.000Z', ${row.categoryId ? `'${row.categoryId}'` : `'${row.templateId === 'call_family' ? 'proches' : row.templateId === 'sport_minutes' ? 'sport' : row.templateId === 'alcohol_limit' ? 'alcool' : 'vape'}'`});
    INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
      VALUES ('gv_${row.id}', '${row.id}', 1, 'normal', ${row.target ?? 'NULL'}, '${row.schedule ?? 'daily'}', ${row.weeklyTarget ?? 'NULL'}, NULL, '2026-01-01', NULL);
  `);
}

suite('V1-06D — projection habitudes / trackers', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await seedProfile(t);
  });
  afterEach(() => t.close());

  test('1. appel → call_family mis à jour, note projection', async () => {
    await insertGoal(t, { id: 'g_call', templateId: 'call_family', kind: 'habit', schedule: 'weekly', weeklyTarget: 2 });
    const c = await addContact(t.db, { name: 'Maman' }, opts(NOW));
    if (!c.ok) throw new Error('contact');
    const r = await addCall(t.db, { contactId: c.contact.id, calledAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    expect(r.ok).toBe(true);
    const tr = await t.db.getFirstAsync<{ status: string; note: string | null }>(
      `SELECT status, note FROM tracking_events WHERE goal_id = 'g_call' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status).toBe('success');
    expect(isHabitProjectionNote(tr?.note)).toBe(true);
  });

  test('2. suppression appel → recalcul unknown', async () => {
    await insertGoal(t, { id: 'g_call', templateId: 'call_family', kind: 'habit', schedule: 'weekly', weeklyTarget: 2 });
    const c = await addContact(t.db, { name: 'A' }, opts(NOW));
    const call = await addCall(t.db, { contactId: (c as { contact: { id: string } }).contact.id, calledAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    if (!call.ok) throw new Error('call');
    await cancelCall(t.db, call.call.id, opts(NOW));
    const tr = await t.db.getFirstAsync<{ status: string }>(
      `SELECT status FROM tracking_events WHERE goal_id = 'g_call' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status).toBe('unknown');
  });

  test('3. marche 20 min → sport_minutes +20', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 30 });
    const session = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '20',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!session.ok) throw new Error('session');
    await addSession(t.db, { session: session.value, performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(20);
  });

  test('4. deux séances → agrégation', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 30 });
    const walk = (min: string) => {
      const v = validateSessionForm({
        activityId: 'walking',
        reps: '',
        durationMin: min,
        distanceKm: '',
        freeMetric: 'duration',
        disciplineName: '',
        note: '',
      });
      if (!v.ok) throw new Error('session');
      return v.value;
    };
    await addSession(t.db, { session: walk('10'), performedAt: at('2026-03-11T08:00:00Z') }, opts(NOW));
    await addSession(t.db, { session: walk('15'), performedAt: at('2026-03-11T11:00:00Z') }, opts(NOW));
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(25);
  });

  test('5. correction durée → pas de double comptage', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 30 });
    const walk = (min: string) => {
      const v = validateSessionForm({
        activityId: 'walking',
        reps: '',
        durationMin: min,
        distanceKm: '',
        freeMetric: 'duration',
        disciplineName: '',
        note: '',
      });
      if (!v.ok) throw new Error('session');
      return v.value;
    };
    await addSession(t.db, { session: walk('20'), performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    const id = (await t.db.getFirstAsync<{ id: string }>(`SELECT id FROM sport_sessions LIMIT 1`))!.id;
    const next = walk('12');
    await editSession(t.db, id, { session: next, performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(12);
  });

  test('6. 8 pompes → objectif reps, pas de fausse durée', async () => {
    await t.db.execAsync(`
      INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
        VALUES ('g_push', 'Pompes', 'quantity', 'pompes', 1, 'active', NULL, 0, 0, '2026-01-01T00:00:00.000Z', 'sport');
      INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
        VALUES ('gv_push', 'g_push', 1, 'normal', 10, 'daily', NULL, NULL, '2026-01-01', NULL);
    `);
    const v = validateSessionForm({
      activityId: 'pushups',
      reps: '8',
      durationMin: '',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v.ok) throw new Error('session');
    await addSession(t.db, { session: v.value, performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_push' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(8);
    expect(await t.db.getFirstAsync(`SELECT id FROM tracking_events WHERE goal_id = 'g_sp'`)).toBeNull();
  });

  test('7. vape abstinence : pas de qty obligatoire après session', async () => {
    await insertGoal(t, { id: 'g_v', templateId: 'vape_sessions', kind: 'abstinence', unit: 'séances' });
    await startVapeMainSession(t.db, at(NOW));
    const d = await declareVape(t.db, { now: at(NOW) });
    expect(d.ok).toBe(true);
    const tr = await t.db.getFirstAsync<{ status: string; value: number | null }>(
      `SELECT status, value FROM tracking_events WHERE goal_id = 'g_v' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status).toBe('miss');
    expect(tr?.value).toBe(1);
  });

  test('8. alcool au-dessus du plafond accepté', async () => {
    await insertGoal(t, { id: 'g_a', templateId: 'alcohol_limit', kind: 'limit', unit: 'verres', target: 2 });
    const form = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '3' });
    if (!form.ok) throw new Error('drink');
    const added = await addConsumption(t.db, { drink: form.value, consumedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    expect(added.ok).toBe(true);
    if (!added.ok) throw new Error('consumption');
    const tr = await t.db.getFirstAsync<{ status: string; value: number }>(
      `SELECT status, value FROM tracking_events WHERE goal_id = 'g_a' AND local_date = ?`,
      added.consumption.localDate,
    );
    expect(tr?.status).toBe('partial');
    expect((tr?.value ?? 0) > 2).toBe(true);
  });

  test('9. réouverture : données identiques après reconcile', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const v = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '20',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v.ok) throw new Error('session');
    await addSession(t.db, { session: v.value, performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    const before = await t.db.getFirstAsync(`SELECT * FROM tracking_events WHERE goal_id = 'g_sp'`);
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const after = await t.db.getFirstAsync(`SELECT * FROM tracking_events WHERE goal_id = 'g_sp'`);
    expect(after).toEqual(before);
  });

  test('10. reconcile répété : pas de doublon XP', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const v = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '22',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v.ok) throw new Error('session');
    await addSession(t.db, { session: v.value, performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const xp = await t.db.getAllAsync(`SELECT * FROM xp_ledger WHERE local_date = '2026-03-11'`);
    const keys = (xp as Array<{ idempotency_key: string }>).map((r) => r.idempotency_key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('11. jour sans journal → unknown', async () => {
    await insertGoal(t, { id: 'g_v', templateId: 'vape_sessions', kind: 'abstinence' });
    await reconcileVapeDays(t.db, ['2026-03-10'], { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync(`SELECT id FROM tracking_events WHERE goal_id = 'g_v' AND local_date = '2026-03-10'`);
    expect(tr).toBeNull();
  });

  test('12. sauvegarde : tracking_events préservés', async () => {
    await insertGoal(t, { id: 'g_call', templateId: 'call_family', kind: 'habit', schedule: 'weekly', weeklyTarget: 2 });
    const c = await addContact(t.db, { name: 'Z' }, opts(NOW));
    await addCall(t.db, { contactId: (c as { contact: { id: string } }).contact.id, calledAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    const exported = await exportBackupPayload(t.db);
    const t2 = await openNodeSqliteDb();
    await seedProfile(t2);
    await importBackupPayload(t2.db, exported.manifest, exported.data);
    const tr = await t2.db.getFirstAsync<{ status: string }>(
      `SELECT status FROM tracking_events WHERE goal_id = 'g_call' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status).toBe('success');
    t2.close();
  });
});