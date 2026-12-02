import { migrate } from '../data/db/client';
import { validateDrinkForm, type ValidatedDrink } from '../domain/rules/alcohol';
import { alcoholLogicalDate } from '../domain/rules/alcohol';
import {
  addConsumption,
  cancelConsumption,
  declareZeroDay,
  editConsumption,
} from '../domain/services/alcoholTrackerService';
import {
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
  startAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import { getEvolutionSeries, getBilanPeriodOverviewKpis } from '../domain/services/bilanAdvancedService';
import { completeScreenChallenge, startChallengeSession } from '../domain/services/challengeService';
import { confirmForgeCraft, confirmForgeUpgrade } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { startCombat } from '../domain/services/kingdomService';
import { declareVape, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { closePornMainVoluntary, startPornMainSession } from '../domain/services/pornTrackerService';
import { validateSessionForm } from '../domain/rules/sport';
import { addSession } from '../domain/services/sportTrackerService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as campaignRepo from '../data/db/repositories/campaignRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const DAY_START = 4;
const POLICY_AT = '2020-01-01T00:00:00.000Z';
const at = (iso: string) => new Date(iso);
const alcOpts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: DAY_START, now: at(nowIso) });
const bilanOpts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: DAY_START, now: at(nowIso) });

function beer(): ValidatedDrink {
  const v = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
  if (!v.ok) throw new Error('beer');
  return v.value;
}

async function profile(db: TestDb['db']) {
  await profileRepo.upsertProfile(db, {
    id: 'r2',
    pseudo: 'R2',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: DAY_START,
    timezone: TZ,
    createdAt: '2026-03-11T12:00:00.000Z',
    onboardingDone: true,
  });
}

suite('V1-10F-R2 — R2-A alcool atomique add/edit', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('A1 — add : consommation + événement cohérents', async () => {
    const r = await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ev = await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_events WHERE consumption_id = ?`, r.consumption.id);
    expect(Number(ev?.c)).toBe(1);
  });

  test('A2 — clientRequestId : une seule ligne', async () => {
    const a = await addConsumption(
      t.db,
      { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z'), clientRequestId: 'a2' },
      alcOpts('2026-03-11T12:00:00.000Z'),
    );
    const b = await addConsumption(
      t.db,
      { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z'), clientRequestId: 'a2' },
      alcOpts('2026-03-11T12:00:00.000Z'),
    );
    expect(a.ok && b.ok).toBe(true);
    if (a.ok && b.ok) expect(b.duplicate).toBe(true);
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_consumptions`))?.c)).toBe(1);
  });

  test('A3 — refus futur : rien écrit', async () => {
    const before = Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_consumptions`))?.c);
    expect(await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T20:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'))).toEqual({
      ok: false,
      code: 'future_time',
    });
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_consumptions`))?.c)).toBe(before);
  });

  test('A4 — edit : correction + local_date recalculée', async () => {
    const added = await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T02:30:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    expect(added.consumption.localDate).toBe('2026-03-10');
    const edited = await editConsumption(
      t.db,
      added.consumption.id,
      { drink: beer(), consumedAt: at('2026-03-11T05:00:00.000Z') },
      alcOpts('2026-03-11T12:00:00.000Z'),
    );
    expect(edited.ok).toBe(true);
    if (!edited.ok) return;
    expect(edited.consumption.localDate).toBe('2026-03-11');
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_corrections WHERE consumption_id = ?`, added.consumption.id))?.c)).toBeGreaterThanOrEqual(1);
  });

  test('A5 — cancel : active unique, cancelled conservé', async () => {
    const a = await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T08:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    await cancelConsumption(t.db, a.consumption.id, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_consumptions WHERE status = 'active'`))?.c)).toBe(0);
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_consumptions WHERE status = 'cancelled'`))?.c)).toBe(1);
  });

  test('A6 — zéro révoqué dans la même transaction', async () => {
    await declareZeroDay(t.db, '2026-03-10', alcOpts('2026-03-11T12:00:00.000Z'));
    const r = await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T20:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.revokedZeroDay).toBe(true);
    const z = await t.db.getFirstAsync<{ revoked_at: string | null }>(`SELECT revoked_at FROM alcohol_zero_days WHERE local_date = '2026-03-10'`);
    expect(z?.revoked_at).toBeTruthy();
  });

  test('A7 — consommation + clôture abstinence même transaction', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T08:00:00.000Z'));
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z') }, alcOpts('2026-03-11T10:05:00.000Z'));
    const row = await t.db.getFirstAsync<{ status: string; end_reason: string; duration_sec: number }>(
      `SELECT status, end_reason, duration_sec FROM alcohol_abstinence_sessions ORDER BY created_at DESC LIMIT 1`,
    );
    expect(row?.status).toBe('closed');
    expect(row?.end_reason).toBe('drank');
    expect(Number(row?.duration_sec)).toBe(2 * 3600);
  });
});

suite('V1-10F-R2 — R2-B consommation rétroactive & paliers', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('B1 — session active clôturée à consumedAt', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T08:00:00.000Z'));
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T09:30:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    const s = await t.db.getFirstAsync<{ ended_at: string; duration_sec: number }>(
      `SELECT ended_at, duration_sec FROM alcohol_abstinence_sessions WHERE status = 'closed' LIMIT 1`,
    );
    expect(s?.ended_at).toBe('2026-03-11T09:30:00.000Z');
    expect(Number(s?.duration_sec)).toBe(90 * 60);
  });

  test('B2 — clôture volontaire longue puis consommation rétro : duration raccourcie', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T08:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-11T20:00:00.000Z') });
    expect(closed.ok).toBe(true);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T11:00:00.000Z') }, alcOpts('2026-03-11T21:00:00.000Z'));
    const s = await t.db.getFirstAsync<{ duration_sec: number; end_reason: string; ended_at: string }>(
      `SELECT duration_sec, end_reason, ended_at FROM alcohol_abstinence_sessions WHERE id = ?`,
      closed.ok ? closed.sessionId : 'x',
    );
    expect(s?.end_reason).toBe('drank');
    expect(s?.ended_at).toBe('2026-03-11T11:00:00.000Z');
    expect(Number(s?.duration_sec)).toBe(3 * 3600);
  });

  test('B3 — paliers payés invalidés si consommation rétro', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-11T15:00:00.000Z') });
    expect(closed.ok).toBe(true);
    if (!closed.ok) return;
    const gold0 = await rpgRepo.getGoldBalance(t.db);
    const claim = await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: closed.sessionId,
      now: at('2026-03-11T15:00:00.000Z'),
    });
    expect(claim.ok).toBe(true);
    const goldAfterClaim = await rpgRepo.getGoldBalance(t.db);
    expect(goldAfterClaim).toBeGreaterThanOrEqual(gold0);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T10:00:00.000Z') }, alcOpts('2026-03-11T16:00:00.000Z'));
    const claims = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM alcohol_abstinence_claims WHERE session_id = ? AND granted_gold > 0`,
      closed.sessionId,
    );
    expect(Number(claims?.c)).toBe(0);
    const s = await t.db.getFirstAsync<{ duration_sec: number }>(`SELECT duration_sec FROM alcohol_abstinence_sessions WHERE id = ?`, closed.sessionId);
    expect(Number(s?.duration_sec)).toBe(2 * 3600);
  });

  test('B4 — edit consommation déplace l’ancre chrono', async () => {
    const a = await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T11:00:00.000Z'));
    await editConsumption(
      t.db,
      a.consumption.id,
      { drink: beer(), consumedAt: at('2026-03-11T11:30:00.000Z') },
      alcOpts('2026-03-11T14:00:00.000Z'),
    );
    const active = await t.db.getFirstAsync<{ status: string }>(`SELECT status FROM alcohol_abstinence_sessions WHERE status = 'active'`);
    expect(active).toBeFalsy();
  });

  test('B5 — pas de double clôture drank si déjà drank', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T08:00:00.000Z'));
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z') }, alcOpts('2026-03-11T10:01:00.000Z'));
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T12:00:00.000Z') }, alcOpts('2026-03-11T12:01:00.000Z'));
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_abstinence_sessions WHERE status = 'closed' AND end_reason = 'drank'`))?.c)).toBe(1);
  });
});

suite('V1-10F-R2 — R2-C audit trackers (comportement)', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('C1 — vape : déclaration clôture session', async () => {
    await startVapeMainSession(t.db, at('2026-03-11T08:00:00.000Z'));
    const d = await declareVape(t.db, { now: at('2026-03-11T08:30:00.000Z') });
    expect(d.ok).toBe(true);
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM vape_main_sessions WHERE status = 'closed'`))?.c)).toBe(1);
  });

  test('C2 — porn : close voluntary', async () => {
    await startPornMainSession(t.db, at('2026-03-11T08:00:00.000Z'));
    expect((await closePornMainVoluntary(t.db, { now: at('2026-03-11T09:00:00.000Z') })).ok).toBe(true);
  });

  test('C3 — sport : clientRequestId idempotent', async () => {
    const session = validateSessionForm({ activityId: 'pushups', reps: '10', durationMin: '', distanceKm: '', freeMetric: 'reps', disciplineName: '', note: '' });
    if (!session.ok) throw new Error('session');
    const input = {
      session: session.value,
      performedAt: at('2026-03-11T10:00:00.000Z'),
      outcome: 'free' as const,
      clientRequestId: 'sp-r2',
    };
    const r1 = await addSession(t.db, input, alcOpts('2026-03-11T12:00:00.000Z'));
    const r2 = await addSession(t.db, input, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(r1.ok && r2.ok).toBe(true);
    if (r1.ok && r2.ok) expect(r2.duplicate).toBe(true);
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM sport_sessions`))?.c)).toBe(1);
  });

  test('C4 — sans écran : complétion une fois', async () => {
    const started = await startChallengeSession(t.db, 'no_screen', null, {
      startedUtc: at('2026-03-11T10:00:00.000Z').toISOString(),
    });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const c1 = await completeScreenChallenge(t.db, started.session.id, true);
    const c2 = await completeScreenChallenge(t.db, started.session.id, true);
    expect(c1.ok).toBe(true);
    expect(c2.ok).toBe(false);
    expect(Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM challenge_sessions WHERE state = 'completed'`))?.c)).toBe(1);
  });
});

suite('V1-10F-R2 — R2-D bilan alcool_grams zéro explicite', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => t.close());

  test('D1 — zéro déclaré → 0 g, pas null', async () => {
    await declareZeroDay(t.db, '2026-03-10', alcOpts('2026-03-11T12:00:00.000Z'));
    const series = await getEvolutionSeries(t.db, 'alcool_grams', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const day = series.find((b) => b.startDate <= '2026-03-10' && b.endDate >= '2026-03-10');
    expect(day?.value).toBe(0);
  });

  test('D2 — aucune donnée → null', async () => {
    const series = await getEvolutionSeries(t.db, 'alcool_grams', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const day = series.find((b) => b.startDate <= '2026-03-09' && b.endDate >= '2026-03-09');
    expect(day?.value).toBeNull();
  });

  test('D3 — consommation → grammes entiers depuis alcohol_mg', async () => {
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T10:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    const series = await getEvolutionSeries(t.db, 'alcool_grams', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const day = series.find((b) => b.startDate <= '2026-03-11' && b.endDate >= '2026-03-11');
    expect(day?.value).toBe(10);
  });
});

suite('V1-10F-R2 — R2-E dates logiques vs substr', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => t.close());

  test('E1 — règle alcool 02:30Z → veille logique', () => {
    expect(alcoholLogicalDate(at('2026-03-11T02:30:00.000Z'), TZ, DAY_START)).toBe('2026-03-10');
    expect('2026-03-11T02:30:00.000Z'.substring(0, 10)).toBe('2026-03-11');
  });

  test('E2 — proches : appel 02:30Z compté jour logique veille', async () => {
    await t.db.runAsync(
      `INSERT INTO proches_contacts (id, name, status, created_at, updated_at) VALUES ('pc-r2', 'Maman', 'active', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO proches_calls (id, contact_id, status, called_at, local_date, created_at, updated_at)
       VALUES ('cl-r2', 'pc-r2', 'active', '2026-03-11T02:30:00.000Z', '2026-03-10', '2026-03-11T02:30:00.000Z', '2026-03-11T02:30:00.000Z')`,
    );
    const tiles = await getBilanPeriodOverviewKpis(t.db, '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const proches = tiles.find((x) => x.categoryId === 'proches');
    expect(proches?.value).toBe('1');
  });

  test('E3 — consommation local_date persistée', async () => {
    const r = await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T02:30:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.consumption.localDate).toBe('2026-03-10');
  });
});

suite('V1-10F-R2 — R2-F sessions multi-jours (recoupement)', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => t.close());

  test('F1 — abstinence alcool chevauchant 2 jours logiques visible sur les deux buckets', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('aas-md', 'closed', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z', 43200, 'voluntary', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z')`,
    );
    const s10 = await getEvolutionSeries(t.db, 'alcool_abstinence_min', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const s11 = s10;
    const b10 = s11.find((b) => b.startDate <= '2026-03-10' && b.endDate >= '2026-03-10');
    const b11 = s11.find((b) => b.startDate <= '2026-03-11' && b.endDate >= '2026-03-11');
    expect((b10?.value ?? 0)).toBeGreaterThan(0);
    expect((b11?.value ?? 0)).toBeGreaterThan(0);
  });
});

suite('V1-10F-R2 — R2-G QA19 backup riche', () => {
  test('G1 — round-trip preview19 matrix + double import', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 420, 'seed', 'r2-g1', '2026-06-01T00:00:00.000Z');
    await rpgRepo.addShards(t.db, 12, 'seed', 'r2-sh');
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 500, level = 6 WHERE id = 1`);
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d-r2','void:r2',8,'compensation','2026-06-01T00:00:00.000Z')`,
    );
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    await confirmForgeCraft(t.db, 'eq_capuche_voyage');
    await confirmForgeUpgrade(t.db, 'eq_capuche_voyage', 0);
    await startCombat(t.db);
    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const shardsBefore = (await rpgRepo.getCharacter(t.db)).shards;
    const debtBefore = Number(
      (await t.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd-r2'`))?.amount_owed,
    );
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    expect(data.wallet_ledger?.length).toBeGreaterThan(0);
    const skillsAfter = await t.db.getAllAsync(`SELECT node_id FROM hero_skill_unlocks WHERE class_id = 'rodeur'`);
    expect(skillsAfter.length).toBeGreaterThanOrEqual(1);
    expect((data.hero_skill_unlocks ?? []).length).toBeGreaterThanOrEqual(1);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect((await rpgRepo.getCharacter(t2.db)).shards).toBe(shardsBefore);
    expect(Number((await t2.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd-r2'`))?.amount_owed)).toBe(debtBefore);
    const progress = await campaignRepo.getCampaignProgress(t2.db);
    expect(progress.highestUnlocked).toBeGreaterThanOrEqual(1);
    const ledgerBefore = Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect(Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c)).toBe(ledgerBefore);
    expect(await t2.db.getAllAsync(`PRAGMA foreign_key_check`)).toEqual([]);
    t.close();
    t2.close();
  });
});