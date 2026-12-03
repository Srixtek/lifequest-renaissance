import { migrate } from '../data/db/client';
import { validateDrinkForm, type ValidatedDrink } from '../domain/rules/alcohol';
import { sessionOverlapSecInLogicalWindow } from '../domain/rules/bilanLogicalSession';
import {
  addConsumption,
  editConsumption,
} from '../domain/services/alcoholTrackerService';
import {
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
  startAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import {
  evolutionGramsFromMg,
  getBilanPeriodOverviewKpis,
  getBilanRecords,
  getEvolutionSeries,
} from '../domain/services/bilanAdvancedService';
import { confirmForgeCraft, confirmForgeUpgrade } from '../domain/services/forgeEquipmentService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import { startCombat } from '../domain/services/kingdomService';
import { declareVape, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { closePornMainVoluntary, startPornMainSession } from '../domain/services/pornTrackerService';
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
    id: 'r3',
    pseudo: 'R3',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: DAY_START,
    timezone: TZ,
    createdAt: '2026-03-11T12:00:00.000Z',
    onboardingDone: true,
  });
}

suite('V1-10F-R3 — R3-A compensation sélective', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
    await rpgRepo.creditGold(t.db, 100, 'seed', 'r3-a-seed', '2026-03-01T00:00:00.000Z');
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('A1 — paliers bas conservés, paliers hauts compensés (wallet exact)', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T00:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-12T12:00:00.000Z') });
    expect(closed.ok).toBe(true);
    if (!closed.ok) return;
    const before = await rpgRepo.getGoldBalance(t.db);
    const claim = await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: closed.sessionId,
      now: at('2026-03-12T12:00:00.000Z'),
    });
    expect(claim.ok).toBe(true);
    const afterClaim = await rpgRepo.getGoldBalance(t.db);
    const gained = afterClaim - before;
    expect(gained).toBeGreaterThan(0);
    const stepsBefore = Number(
      (await t.db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM alcohol_abstinence_claims WHERE session_id = ? AND kind = 'step'`,
        closed.sessionId,
      ))?.c,
    );
    expect(stepsBefore).toBeGreaterThanOrEqual(3);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T00:00:00.000Z') }, alcOpts('2026-03-12T14:00:00.000Z'));
    const stepsAfter = Number(
      (await t.db.getFirstAsync<{ c: number }>(
        `SELECT COUNT(*) AS c FROM alcohol_abstinence_claims WHERE session_id = ? AND kind = 'step' AND granted_gold > 0`,
        closed.sessionId,
      ))?.c,
    );
    expect(stepsAfter).toBeLessThan(stepsBefore);
    expect(stepsAfter).toBeGreaterThan(0);
    const walletAfter = await rpgRepo.getGoldBalance(t.db);
    expect(walletAfter).toBeLessThan(afterClaim);
    expect(walletAfter).toBeGreaterThan(before);
  });

  test('A2 — evidence_key record = alcohol_abstinence:record', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('aas-rec', 'closed', '2026-03-01T00:00:00.000Z', '2026-03-03T00:00:00.000Z', 172800, 'voluntary', '2026-03-01T00:00:00.000Z', '2026-03-03T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_claims (id, kind, session_id, step, requested_gold, granted_gold, ledger_key, claimed_at)
       VALUES ('c-rec', 'record', 'aas-rec', 1440, 12, 12, 'alcohol:abstinence:record:1440', '2026-03-03T00:00:00.000Z')`,
    );
    await rpgRepo.creditGold(t.db, 12, 'record', 'alcohol:abstinence:record:1440', '2026-03-03T00:00:00.000Z');
    await t.db.runAsync(
      `INSERT INTO real_action_base_rewards (evidence_key, evidence_group, ledger_key, source, action_kind, base_gold, occurred_at, created_at)
       VALUES ('alcohol_abstinence:record:1440', 'alcohol:abstinence:record:1440', 'alcohol:abstinence:record:1440', 'alcohol_abstinence', 'alcohol_abstinence_record', 4, '2026-03-03T00:00:00.000Z', '2026-03-03T00:00:00.000Z')`,
    );
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-01T12:00:00.000Z') }, alcOpts('2026-03-04T00:00:00.000Z'));
    const gone = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM real_action_base_rewards WHERE evidence_key = 'alcohol_abstinence:record:1440'`,
    );
    expect(Number(gone?.c)).toBe(0);
    const walletHit = await t.db.getFirstAsync<{ idempotency_key: string }>(
      `SELECT idempotency_key FROM wallet_ledger WHERE idempotency_key = 'compensation:wallet:alcohol:abstinence:record:1440' LIMIT 1`,
    );
    expect(walletHit?.idempotency_key).toBe('compensation:wallet:alcohol:abstinence:record:1440');
  });

  test('A3 — pas de compensation si aucun palier invalidé', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-10T14:00:00.000Z') });
    expect(closed.ok).toBe(true);
    if (!closed.ok) return;
    const wallet = await rpgRepo.getGoldBalance(t.db);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T13:00:00.000Z') }, alcOpts('2026-03-10T15:00:00.000Z'));
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(wallet);
    expect(
      Number(
        (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger WHERE idempotency_key LIKE 'compensation:wallet:%'`))?.c,
      ),
    ).toBe(0);
  });

  test('A4 — step ledger compensé, evidence step inchangée', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T00:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-11T00:00:00.000Z') });
    if (!closed.ok) return;
    await claimAlcoholAbstinenceRewards(t.db, { confirmed: true, sessionId: closed.sessionId, now: at('2026-03-11T00:00:00.000Z') });
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T08:00:00.000Z') }, alcOpts('2026-03-11T02:00:00.000Z'));
    const ledger = await t.db.getFirstAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key LIKE ? ORDER BY created_at DESC LIMIT 1`,
      `compensation:wallet:alcohol:abstinence:${closed.sessionId}:step:%`,
    );
    expect(Number(ledger?.amount ?? 0)).toBeLessThan(0);
  });

  test('A5 — zéro or : lignes claim conservées sans wallet', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-10T20:00:00.000Z') });
    if (!closed.ok) return;
    await claimAlcoholAbstinenceRewards(t.db, { confirmed: true, sessionId: closed.sessionId, now: at('2026-03-10T20:00:00.000Z') });
    const z = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM alcohol_abstinence_claims WHERE session_id = ? AND granted_gold = 0`,
      closed.sessionId,
    );
    const zCount = Number(z?.c ?? 0);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T09:00:00.000Z') }, alcOpts('2026-03-10T21:00:00.000Z'));
    const after = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM alcohol_abstinence_claims WHERE session_id = ? AND granted_gold = 0`, closed.sessionId))
        ?.c,
    );
    if (zCount > 0) expect(after).toBeLessThanOrEqual(zCount);
  });

  test('A6 — wallet final = seed + or encore valide', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T00:00:00.000Z'));
    const closed = await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-11T12:00:00.000Z') });
    if (!closed.ok) return;
    await claimAlcoholAbstinenceRewards(t.db, { confirmed: true, sessionId: closed.sessionId, now: at('2026-03-11T12:00:00.000Z') });
    const afterClaim = await rpgRepo.getGoldBalance(t.db);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T18:00:00.000Z') }, alcOpts('2026-03-11T14:00:00.000Z'));
    const validGold = Number(
      (
        await t.db.getFirstAsync<{ s: number }>(
          `SELECT COALESCE(SUM(granted_gold),0) AS s FROM alcohol_abstinence_claims WHERE session_id = ? AND granted_gold > 0`,
          closed.sessionId,
        )
      )?.s,
    );
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(100 + validGold);
    expect(afterClaim).toBeGreaterThan(100 + validGold);
  });
});

suite('V1-10F-R3 — R3-B sélection sessions', () => {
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

  test('B1 — session active seulement si conso après start', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T08:00:00.000Z'));
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-11T09:00:00.000Z') }, alcOpts('2026-03-11T10:00:00.000Z'));
    const s = await t.db.getFirstAsync<{ status: string; duration_sec: number }>(
      `SELECT status, duration_sec FROM alcohol_abstinence_sessions WHERE status = 'closed' LIMIT 1`,
    );
    expect(s?.status).toBe('closed');
    expect(Number(s?.duration_sec)).toBe(3600);
  });

  test('B2 — conso avant start active : session close historique raccourcie, active intacte', async () => {
    await startAlcoholAbstinenceSession(t.db, at('2026-03-11T08:00:00.000Z'));
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('old', 'closed', '2026-03-09T08:00:00.000Z', '2026-03-11T20:00:00.000Z', 216000, 'voluntary', '2026-03-09T08:00:00.000Z', '2026-03-11T20:00:00.000Z')`,
    );
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T10:00:00.000Z') }, alcOpts('2026-03-11T12:00:00.000Z'));
    const active = await t.db.getFirstAsync<{ status: string; started_at: string }>(
      `SELECT status, started_at FROM alcohol_abstinence_sessions WHERE id = (SELECT id FROM alcohol_abstinence_sessions WHERE started_at = '2026-03-11T08:00:00.000Z')`,
    );
    expect(active?.status).toBe('active');
    expect(active?.started_at).toBe('2026-03-11T08:00:00.000Z');
    const old = await t.db.getFirstAsync<{ duration_sec: number; end_reason: string }>(
      `SELECT duration_sec, end_reason FROM alcohol_abstinence_sessions WHERE id = 'old'`,
    );
    expect(old?.end_reason).toBe('drank');
    expect(Number(old?.duration_sec)).toBe(26 * 3600);
  });

  test('B3 — session drank aussi raccourcie si conso rétro dedans', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('drank', 'closed', '2026-03-10T08:00:00.000Z', '2026-03-10T18:00:00.000Z', 36000, 'drank', '2026-03-10T08:00:00.000Z', '2026-03-10T18:00:00.000Z')`,
    );
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T12:00:00.000Z') }, alcOpts('2026-03-11T00:00:00.000Z'));
    const s = await t.db.getFirstAsync<{ duration_sec: number; ended_at: string }>(
      `SELECT duration_sec, ended_at FROM alcohol_abstinence_sessions WHERE id = 'drank'`,
    );
    expect(s?.ended_at).toBe('2026-03-10T12:00:00.000Z');
    expect(Number(s?.duration_sec)).toBe(4 * 3600);
  });

  test('B4 — plusieurs sessions close touchées', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('s1', 'closed', '2026-03-09T00:00:00.000Z', '2026-03-11T00:00:00.000Z', 172800, 'voluntary', '2026-03-09T00:00:00.000Z', '2026-03-11T00:00:00.000Z')`,
    );
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('s2', 'closed', '2026-03-10T12:00:00.000Z', '2026-03-11T12:00:00.000Z', 86400, 'voluntary', '2026-03-10T12:00:00.000Z', '2026-03-11T12:00:00.000Z')`,
    );
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T18:00:00.000Z') }, alcOpts('2026-03-11T14:00:00.000Z'));
    const s1 = await t.db.getFirstAsync<{ ended_at: string }>(`SELECT ended_at FROM alcohol_abstinence_sessions WHERE id = 's1'`);
    const s2 = await t.db.getFirstAsync<{ ended_at: string }>(`SELECT ended_at FROM alcohol_abstinence_sessions WHERE id = 's2'`);
    expect(s1?.ended_at).toBe('2026-03-10T18:00:00.000Z');
    expect(s2?.ended_at).toBe('2026-03-10T18:00:00.000Z');
  });

  test('B5 — voided ignorée', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('void', 'voided', '2026-03-10T08:00:00.000Z', '2026-03-10T20:00:00.000Z', 43200, 'voluntary', '2026-03-10T08:00:00.000Z', '2026-03-10T20:00:00.000Z')`,
    );
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T12:00:00.000Z') }, alcOpts('2026-03-11T00:00:00.000Z'));
    const s = await t.db.getFirstAsync<{ duration_sec: number }>(`SELECT duration_sec FROM alcohol_abstinence_sessions WHERE id = 'void'`);
    expect(Number(s?.duration_sec)).toBe(43200);
  });
});

suite('V1-10F-R3 — R3-C bilan statistiques', () => {
  let t: TestDb;
  beforeEach(async () => {
    t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
  });
  afterEach(() => t.close());

  test('C1 — overlap utilitaire 22h→10h', () => {
    const sec = sessionOverlapSecInLogicalWindow(
      '2026-03-10T22:00:00.000Z',
      '2026-03-11T10:00:00.000Z',
      '2026-03-10',
      '2026-03-10',
      TZ,
      DAY_START,
    );
    expect(Math.round(sec / 60)).toBe(300);
  });

  test('C2 — évolution split buckets 300 + 420', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('aas-md', 'closed', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z', 43200, 'voluntary', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z')`,
    );
    const series = await getEvolutionSeries(t.db, 'alcool_abstinence_min', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const b10 = series.find((b) => b.startDate <= '2026-03-10' && b.endDate >= '2026-03-10');
    const b11 = series.find((b) => b.startDate <= '2026-03-11' && b.endDate >= '2026-03-11');
    expect(b10?.value).toBe(300);
    expect(b11?.value).toBe(420);
  });

  test('C3 — record période : durée pleine seulement jour de clôture', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_abstinence_sessions (id, status, started_at, ended_at, duration_sec, end_reason, created_at, updated_at)
       VALUES ('aas-md', 'closed', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z', 43200, 'voluntary', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z')`,
    );
    const rec10 = await getBilanRecords(t.db, 'alcool', '7d', '2026-03-10', bilanOpts('2026-03-10T23:00:00.000Z'));
    const per10 = rec10.find((l) => l.label === 'Meilleure période abstinence alcool' && l.scope === 'periode');
    expect(per10?.value).toBe('—');
    const rec11 = await getBilanRecords(t.db, 'alcool', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const per11 = rec11.find((l) => l.label === 'Meilleure période abstinence alcool' && l.scope === 'periode');
    expect(per11?.value).toMatch(/^12 h /);
  });

  test('C4 — cumul vape overlap', async () => {
    await t.db.runAsync(
      `INSERT INTO vape_main_sessions (id, status, started_at, ended_at, duration_sec, created_at, updated_at)
       VALUES ('v1', 'closed', '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z', 43200, '2026-03-10T22:00:00.000Z', '2026-03-11T10:00:00.000Z')`,
    );
    const series = await getEvolutionSeries(t.db, 'vape_abstinence_min', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const b10 = series.find((b) => b.startDate <= '2026-03-10' && b.endDate >= '2026-03-10');
    expect(b10?.value).toBe(300);
  });

  test('C5 — alcool_grams décimale alignée formatGrams', () => {
    expect(evolutionGramsFromMg(400)).toBe(0.4);
    expect(evolutionGramsFromMg(499)).toBe(0.5);
    expect(evolutionGramsFromMg(500)).toBe(0.5);
    expect(evolutionGramsFromMg(0)).toBeNull();
  });

  test('C6 — évolution alcool_grams sub-0.5', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_consumptions (id, drink_type, volume_ml_x10, abv_x10, quantity_x100, alcohol_mg, consumed_at, local_date, status, created_at, updated_at)
       VALUES ('tiny', 'beer', 10, 1, 100, 400, '2026-03-11T10:00:00.000Z', '2026-03-11', 'active', '2026-03-11T10:00:00.000Z', '2026-03-11T10:00:00.000Z')`,
    );
    const series = await getEvolutionSeries(t.db, 'alcool_grams', '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const day = series.find((b) => b.startDate <= '2026-03-11' && b.endDate >= '2026-03-11');
    expect(day?.value).toBe(0.4);
  });

  test('C7 — KPI période alcool partiel (somme mg)', async () => {
    await t.db.runAsync(
      `INSERT INTO alcohol_consumptions (id, drink_type, volume_ml_x10, abv_x10, quantity_x100, alcohol_mg, consumed_at, local_date, status, created_at, updated_at)
       VALUES ('c7', 'beer', 2500, 50, 100, 400, '2026-03-11T10:00:00.000Z', '2026-03-11', 'active', '2026-03-11T10:00:00.000Z', '2026-03-11T10:00:00.000Z')`,
    );
    const tiles = await getBilanPeriodOverviewKpis(t.db, '7d', '2026-03-11', bilanOpts('2026-03-11T12:00:00.000Z'));
    const alcool = tiles.find((x) => x.categoryId === 'alcool');
    expect(alcool?.value).toBe('0,4 g');
  });
});

suite('V1-10F-R3 — R3-D backup enrichi', () => {
  test('G1 — historiques multi-catégories + compensation post-restore', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
    await rpgRepo.creditGold(t.db, 420, 'seed', 'r3-g1', '2026-06-01T00:00:00.000Z');
    await rpgRepo.addShards(t.db, 12, 'seed', 'r3-sh');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('d-r3','void:r3',6,'compensation','2026-06-01T00:00:00.000Z')`,
    );
    await startVapeMainSession(t.db, at('2026-06-01T08:00:00.000Z'));
    await declareVape(t.db, { now: at('2026-06-01T09:00:00.000Z') });
    await startPornMainSession(t.db, at('2026-06-01T10:00:00.000Z'));
    await closePornMainVoluntary(t.db, { now: at('2026-06-01T11:00:00.000Z') });
    await startAlcoholAbstinenceSession(t.db, at('2026-06-01T12:00:00.000Z'));
    await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-06-01T14:00:00.000Z') });
  await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-06-02T10:00:00.000Z') }, alcOpts('2026-06-02T12:00:00.000Z'));
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    await confirmForgeCraft(t.db, 'eq_capuche_voyage');
    await confirmForgeUpgrade(t.db, 'eq_capuche_voyage', 0);
    await startCombat(t.db);
    const ids = {
      vape: (await t.db.getFirstAsync<{ id: string }>(`SELECT id FROM vape_main_sessions LIMIT 1`))?.id,
      porn: (await t.db.getFirstAsync<{ id: string }>(`SELECT id FROM porn_main_sessions LIMIT 1`))?.id,
      alc: (await t.db.getFirstAsync<{ id: string }>(`SELECT id FROM alcohol_consumptions LIMIT 1`))?.id,
      abs: (await t.db.getFirstAsync<{ id: string }>(`SELECT id FROM alcohol_abstinence_sessions LIMIT 1`))?.id,
    };
    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const debtBefore = Number((await t.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd-r3'`))?.amount_owed);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    expect((data.vape_main_sessions ?? []).length).toBeGreaterThanOrEqual(1);
    expect((data.porn_main_sessions ?? []).length).toBeGreaterThanOrEqual(1);
    expect((data.alcohol_consumptions ?? []).length).toBeGreaterThanOrEqual(1);
    expect((data.alcohol_abstinence_sessions ?? []).length).toBeGreaterThanOrEqual(1);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect(Number((await t2.db.getFirstAsync<{ amount_owed: number }>(`SELECT amount_owed FROM gold_compensation_debt WHERE id = 'd-r3'`))?.amount_owed)).toBe(debtBefore);
    expect(ids.vape).toBeTruthy();
    expect(ids.porn).toBeTruthy();
    expect(ids.alc).toBeTruthy();
    expect(ids.abs).toBeTruthy();
    expect((await t2.db.getFirstAsync<{ id: string }>(`SELECT id FROM vape_main_sessions WHERE id = ?`, ids.vape!))?.id).toBe(ids.vape);
    expect((await t2.db.getFirstAsync<{ id: string }>(`SELECT id FROM porn_main_sessions WHERE id = ?`, ids.porn!))?.id).toBe(ids.porn);
    expect((await t2.db.getFirstAsync<{ id: string }>(`SELECT id FROM alcohol_consumptions WHERE id = ?`, ids.alc!))?.id).toBe(ids.alc);
    expect((await t2.db.getFirstAsync<{ id: string }>(`SELECT id FROM alcohol_abstinence_sessions WHERE id = ?`, ids.abs!))?.id).toBe(ids.abs);
    const ledgerBefore = Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c);
    const tracesBefore = Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces`))?.c);
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    await migrate(t2.db);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    expect(Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c)).toBe(ledgerBefore);
    expect(Number((await t2.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM economy_compensation_traces`))?.c)).toBe(tracesBefore);
    expect(await t2.db.getAllAsync(`PRAGMA foreign_key_check`)).toEqual([]);
    const progress = await campaignRepo.getCampaignProgress(t2.db);
    expect(progress.highestUnlocked).toBeGreaterThanOrEqual(1);
    t.close();
    t2.close();
  });
});