jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: '/tmp/',
  documentDirectory: '/tmp/',
  EncodingType: { Base64: 'base64' },
  writeAsStringAsync: jest.fn(),
  readAsStringAsync: jest.fn(),
}));

import { confirmGoalDay } from '../domain/services/trackingService';
import { addCall, addContact, cancelCall } from '../domain/services/prochesTrackerService';
import { addSession, cancelSession, editSession } from '../domain/services/sportTrackerService';
import { addConsumption, declareZeroDay } from '../domain/services/alcoholTrackerService';
import { declareVape, startVapeMainSession } from '../domain/services/vapeTrackerService';
import {
  reconcileAllHabitProjectionsFromTrackers,
  reconcileHabitProjectionsForDates,
  reconcileVapeDays,
} from '../domain/services/habitTrackerProjectionService';
import {
  startChallengeSession,
  closeChallengeSession,
  completeSportChallenge,
  completeScreenChallenge,
  interruptVapeChallenge,
} from '../domain/services/challengeService';
import { voidVapeSession } from '../domain/services/vapeTrackerService';
import { habitProjectionNote } from '../domain/rules/habitProjection';
import { isHabitProjectionNote } from '../domain/rules/habitProjection';
import { validateDrinkForm } from '../domain/rules/alcohol';
import { validateSessionForm } from '../domain/rules/sport';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import * as sportRepo from '../data/db/repositories/sportRepo';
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

  test('13. deux appels le même jour → objectif appels/jour = 2', async () => {
    await t.db.execAsync(`
      INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
        VALUES ('g_calls_n', 'Nombre d''appels', 'quantity', 'appels', 1, 'active', NULL, 0, 0, '2026-01-01T00:00:00.000Z', 'proches');
      INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
        VALUES ('gv_calls_n', 'g_calls_n', 1, 'normal', 2, 'daily', NULL, NULL, '2026-01-01', NULL);
    `);
    const c = await addContact(t.db, { name: 'A' }, opts(NOW));
    if (!c.ok) throw new Error('contact');
    const cId = c.contact.id;
    await addCall(t.db, { contactId: cId, calledAt: at('2026-03-11T09:00:00Z') }, opts(NOW));
    await addCall(t.db, { contactId: cId, calledAt: at('2026-03-11T11:00:00Z') }, opts(NOW));
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_calls_n' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(2);
  });

  test('14. saisie manuelle : séance sport ne remplace pas la valeur manuelle', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 30 });
    await confirmGoalDay(t.db, 'g_sp', '2026-03-11', 'success', 5, 'manuel');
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
    const tr = await t.db.getFirstAsync<{ value: number; note: string | null }>(
      `SELECT value, note FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(5);
    expect(tr?.note).toBe('manuel');
  });

  test('15. journée zéro alcool → plafond à 0 verres', async () => {
    await insertGoal(t, { id: 'g_a', templateId: 'alcohol_limit', kind: 'limit', unit: 'verres', target: 2 });
    const declared = await declareZeroDay(t.db, '2026-03-11', opts(NOW));
    expect(declared.ok).toBe(true);
    const tr = await t.db.getFirstAsync<{ status: string; value: number }>(
      `SELECT status, value FROM tracking_events WHERE goal_id = 'g_a' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status).toBe('success');
    expect(tr?.value).toBe(0);
  });

  test('16. défi chrono sport n’alimente pas sport_minutes', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const start = await startChallengeSession(t.db, 'sport', 1200);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T10:00:00.000Z', start.session.id);
    await closeChallengeSession(t.db, start.session.id, 'completed');
    const tr = await t.db.getFirstAsync(`SELECT id FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`);
    expect(tr).toBeNull();
  });

  test('17. replay après coupure : séance seule puis reconcileAll', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 15 });
    const v = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '18',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v.ok) throw new Error('session');
    await sportRepo.insertSession(t.db, {
      id: 'spt_orphan',
      clientRequestId: null,
      activityId: 'walking',
      disciplineName: null,
      performedAt: '2026-03-11T10:00:00.000Z',
      localDate: '2026-03-11',
      reps: null,
      durationSec: 18 * 60,
      distanceM: null,
      outcome: 'free',
      goalId: null,
      goalMetric: null,
      goalTarget: null,
      note: null,
      createdAt: '2026-03-11T10:00:00.000Z',
    });
    await reconcileAllHabitProjectionsFromTrackers(t.db, { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(18);
  });

  test('18. replay : dates des projections même sans journal actif', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 15 });
    await confirmGoalDay(
      t.db,
      'g_sp',
      '2026-03-11',
      'success',
      12,
      habitProjectionNote('sport'),
    );
    await reconcileAllHabitProjectionsFromTrackers(t.db, { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ status: string; value: number | null }>(
      `SELECT status, value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status).toBe('unknown');
    expect(tr?.value).toBeNull();
  });

  test('19. pas de projection avant la date d\'effet de l\'objectif', async () => {
    await t.db.execAsync(`
      INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at, category_id)
        VALUES ('g_sp2', 'Sport', 'duration', 'min', 1, 'active', 'sport_minutes', 0, 0, '2026-03-11T00:00:00.000Z', 'sport');
      INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
        VALUES ('gv_sp2', 'g_sp2', 1, 'normal', 20, 'daily', NULL, NULL, '2026-03-11', NULL);
    `);
    const v = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '10',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v.ok) throw new Error('session');
    await sportRepo.insertSession(t.db, {
      id: 'spt_early',
      clientRequestId: null,
      activityId: 'walking',
      disciplineName: null,
      performedAt: '2026-03-10T10:00:00.000Z',
      localDate: '2026-03-10',
      reps: null,
      durationSec: 600,
      distanceM: null,
      outcome: 'free',
      goalId: null,
      goalMetric: null,
      goalTarget: null,
      note: null,
      createdAt: '2026-03-10T10:00:00.000Z',
    });
    const v11 = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '10',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v11.ok) throw new Error('session');
    await addSession(t.db, { session: v11.value, performedAt: at('2026-03-11T10:00:00Z') }, opts(NOW));
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-10', '2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const before = await t.db.getFirstAsync(`SELECT id FROM tracking_events WHERE goal_id = 'g_sp2' AND local_date = '2026-03-10'`);
    expect(before).toBeNull();
    const onDay = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp2' AND local_date = '2026-03-11'`,
    );
    expect(onDay?.value).toBe(10);
  });

  test('20. défi sport interrompu sans confirmation → pas de sport_minutes', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const start = await startChallengeSession(t.db, 'sport', 1200);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    const interrupted = await interruptVapeChallenge(t.db, start.session.id);
    expect(interrupted.ok).toBe(true);
    const tr = await t.db.getFirstAsync(`SELECT id FROM tracking_events WHERE goal_id = 'g_sp'`);
    expect(tr).toBeNull();
  });

  test('21. dernière session vape annulée → projection effacée', async () => {
    await insertGoal(t, { id: 'g_v', templateId: 'vape_sessions', kind: 'quantity', unit: 'séances' });
    await startVapeMainSession(t.db, at(NOW));
    const d = await declareVape(t.db, { now: at(NOW) });
    expect(d.ok).toBe(true);
    const sessionId = (await t.db.getFirstAsync<{ id: string }>(
      `SELECT id FROM vape_main_sessions WHERE status = 'closed' LIMIT 1`,
    ))!.id;
    const voided = await voidVapeSession(t.db, sessionId, at(NOW));
    expect(voided.ok).toBe(true);
    await reconcileAllHabitProjectionsFromTrackers(t.db, { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ status: string }>(
      `SELECT status FROM tracking_events WHERE goal_id = 'g_v' AND local_date = '2026-03-11'`,
    );
    expect(tr?.status ?? 'unknown').toBe('unknown');
  });

  test('22. chrono sport confirmé alimente sport_minutes une fois', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const start = await startChallengeSession(t.db, 'sport', 1200);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T10:00:00.000Z', start.session.id);
    const done = await completeSportChallenge(t.db, start.session.id, 20, {
      endedUtc: '2026-03-11T10:35:00.000Z',
    });
    expect(done.ok).toBe(true);
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ value: number; note: string | null }>(
      `SELECT value, note FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(20);
    expect(isHabitProjectionNote(tr?.note)).toBe(true);
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const tr2 = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr2?.value).toBe(20);
  });

  test('23. sans écran respecté alimente screen_free', async () => {
    await insertGoal(t, { id: 'g_scr', templateId: 'screen_free', kind: 'duration', unit: 'min', target: 30 });
    const start = await startChallengeSession(t.db, 'no_screen', 1800);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T09:00:00.000Z', start.session.id);
    const done = await completeScreenChallenge(t.db, start.session.id, true);
    expect(done.ok).toBe(true);
    await t.db.runAsync(
      `UPDATE challenge_sessions SET ended_utc = ?, duration_sec = ? WHERE id = ?`,
      '2026-03-11T09:30:00.000Z',
      30 * 60,
      start.session.id,
    );
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_scr' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(30);
  });

  test('24. chrono sport confirmé + journal lié : une seule fois dans sport_minutes', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const start = await startChallengeSession(t.db, 'sport', 1200);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T10:00:00.000Z', start.session.id);
    const done = await completeSportChallenge(t.db, start.session.id, 25, {
      endedUtc: '2026-03-11T10:30:00.000Z',
    });
    expect(done.ok).toBe(true);
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(25);
    const journal = await t.db.getFirstAsync<{ source_challenge_id: string | null }>(
      `SELECT source_challenge_id FROM sport_sessions WHERE status = 'active' LIMIT 1`,
    );
    expect(journal?.source_challenge_id).toBe(start.session.id);
    const v = validateSessionForm({
      activityId: 'walking',
      reps: '',
      durationMin: '25',
      distanceKm: '',
      freeMetric: 'duration',
      disciplineName: '',
      note: '',
    });
    if (!v.ok) throw new Error('session');
    await addSession(t.db, { session: v.value, performedAt: at('2026-03-11T11:00:00Z') }, opts(NOW));
    const tr2 = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr2?.value).toBe(50);
  });

  test('26. journal lié annulé : défi sport ne ressuscite pas les minutes', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const start = await startChallengeSession(t.db, 'sport', 1200);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T10:00:00.000Z', start.session.id);
    const done = await completeSportChallenge(t.db, start.session.id, 18, {
      endedUtc: '2026-03-11T10:25:00.000Z',
    });
    expect(done.ok).toBe(true);
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const journal = await sportRepo.getActiveSessionByChallengeId(t.db, start.session.id);
    expect(journal).not.toBeNull();
    if (!journal) return;
    expect(await cancelSession(t.db, journal.id, opts(NOW))).toMatchObject({ ok: true });
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ value: number | null }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value ?? 0).toBe(0);
  });

  test('27. sauvegarde mig 020 : source_challenge_id conservé', async () => {
    await insertGoal(t, { id: 'g_sp_bk', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    const start = await startChallengeSession(t.db, 'sport', 900);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    await t.db.runAsync(`UPDATE challenge_sessions SET started_utc = ? WHERE id = ?`, '2026-03-11T10:00:00.000Z', start.session.id);
    const done = await completeSportChallenge(t.db, start.session.id, 12, { endedUtc: '2026-03-11T10:15:00.000Z' });
    expect(done.ok).toBe(true);
    const row = await t.db.getFirstAsync<{ source_challenge_id: string | null }>(
      `SELECT source_challenge_id FROM sport_sessions WHERE source_challenge_id = ? LIMIT 1`,
      start.session.id,
    );
    expect(row?.source_challenge_id).toBe(start.session.id);
    const exported = await exportBackupPayload(t.db);
    const t2 = await openNodeSqliteDb();
    await seedProfile(t2);
    await importBackupPayload(t2.db, exported.manifest, exported.data);
    const row2 = await t2.db.getFirstAsync<{ source_challenge_id: string | null }>(
      `SELECT source_challenge_id FROM sport_sessions WHERE source_challenge_id = ? LIMIT 1`,
      start.session.id,
    );
    expect(row2?.source_challenge_id).toBe(start.session.id);
    t2.close();
  });

  test('25. chrono sport legacy sans journal : minutes conservées', async () => {
    await insertGoal(t, { id: 'g_sp', templateId: 'sport_minutes', kind: 'duration', unit: 'min', target: 20 });
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, target_duration_sec, duration_sec, user_confirmed, user_confirmed_duration_sec, created_at, updated_at)
       VALUES ('cs_legacy', 'sport', 'completed', '2026-03-11T08:00:00.000Z', '2026-03-11T08:20:00.000Z', 1200, 1200, 1, 1200, 'x', 'x')`,
    );
    await reconcileHabitProjectionsForDates(t.db, ['2026-03-11'], { timeZone: TZ, dayStartHour: 4 });
    const tr = await t.db.getFirstAsync<{ value: number }>(
      `SELECT value FROM tracking_events WHERE goal_id = 'g_sp' AND local_date = '2026-03-11'`,
    );
    expect(tr?.value).toBe(20);
  });
});