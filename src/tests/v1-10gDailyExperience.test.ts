import fs from 'fs';
import path from 'path';
import { migrate } from '../data/db/client';
import { validateDrinkForm, type ValidatedDrink } from '../domain/rules/alcohol';
import { addConsumption } from '../domain/services/alcoholTrackerService';
import {
  startAlcoholAbstinenceSession,
  claimAlcoholAbstinenceRewards,
  closeAlcoholAbstinenceVoluntary,
} from '../domain/services/alcoholAbstinenceService';
import { evolutionGramsFromMg, getEvolutionSeries } from '../domain/services/bilanAdvancedService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import * as profileRepo from '../data/db/repositories/profileRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

const TZ = 'Europe/Paris';
const DAY_START = 4;
const POLICY_AT = '2020-01-01T00:00:00.000Z';
const at = (iso: string) => new Date(iso);
const alcOpts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: DAY_START, now: at(nowIso) });
const bilanOpts = (nowIso: string) => ({ timeZone: TZ, dayStartHour: DAY_START, now: at(nowIso) });

async function profile(db: Awaited<ReturnType<typeof openNodeSqliteDb>>['db']) {
  await profileRepo.upsertProfile(db, {
    id: 'g00',
    pseudo: 'G00',
    classId: 'rodeur',
    tone: 'fantasy',
    dayStartHour: DAY_START,
    timezone: TZ,
    createdAt: '2026-03-11T12:00:00.000Z',
    onboardingDone: true,
  });
}

function beer(): ValidatedDrink {
  const v = validateDrinkForm({ type: 'beer', name: '', volumeMl: '250', abvPct: '5', quantity: '1' });
  if (!v.ok) throw new Error('beer');
  return v.value;
}

suite('V1-10G — G00 comportement', () => {
  beforeEach(() => __setPolicyActivatedAtForTests(POLICY_AT));
  afterEach(() => __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z'));

  test('G00-A — session active, rétro conso : garde palier 6h, compense 12h', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
    await rpgRepo.creditGold(t.db, 200, 'seed', 'g00-a', '2026-03-10T00:00:00.000Z');
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    const row = await t.db.getFirstAsync<{ id: string }>(
      `SELECT id FROM alcohol_abstinence_sessions WHERE status = 'active' LIMIT 1`,
    );
    expect(row?.id).toBeTruthy();
    const claim = await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: row!.id,
      now: at('2026-03-10T21:00:00.000Z'),
    });
    expect(claim.ok).toBe(true);
    const beforeWallet = await rpgRepo.getGoldBalance(t.db);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T14:00:00.000Z') }, alcOpts('2026-03-10T22:00:00.000Z'));
    const steps = await t.db.getAllAsync<{ step: number; granted_gold: number }>(
      `SELECT step, granted_gold FROM alcohol_abstinence_claims WHERE session_id = ? AND kind = 'step' ORDER BY step`,
      row!.id,
    );
    expect(steps.some((s) => s.step === 1 && s.granted_gold > 0)).toBe(true);
    expect(steps.some((s) => s.step === 2 && s.granted_gold > 0)).toBe(false);
    expect(await rpgRepo.getGoldBalance(t.db)).toBeLessThan(beforeWallet);
    const closed = await t.db.getFirstAsync<{ duration_sec: number }>(
      `SELECT duration_sec FROM alcohol_abstinence_sessions WHERE id = ?`,
      row!.id,
    );
    expect(Number(closed?.duration_sec)).toBe(6 * 3600);
    t.close();
  });

  test('G00-A — closeActiveSession voluntary ne casse pas A3 (rétro sans paliers)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
    await startAlcoholAbstinenceSession(t.db, at('2026-03-10T08:00:00.000Z'));
    await closeAlcoholAbstinenceVoluntary(t.db, { now: at('2026-03-10T14:00:00.000Z') });
    const wallet = await rpgRepo.getGoldBalance(t.db);
    await addConsumption(t.db, { drink: beer(), consumedAt: at('2026-03-10T13:00:00.000Z') }, alcOpts('2026-03-10T15:00:00.000Z'));
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(wallet);
    t.close();
  });

  test('G00-B — sans_ecran overlap somme 360 + 360 = 720 min', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('sc-a', 'no_screen', 'completed', '2026-03-11T08:00:00.000Z', '2026-03-11T14:00:00.000Z', 21600, 1, '2026-03-11T14:00:00.000Z', '2026-03-11T14:00:00.000Z'),
              ('sc-b', 'no_screen', 'completed', '2026-03-11T15:00:00.000Z', '2026-03-11T21:00:00.000Z', 21600, 1, '2026-03-11T21:00:00.000Z', '2026-03-11T21:00:00.000Z')`,
    );
    const series = await getEvolutionSeries(t.db, 'sans_ecran_min', '7d', '2026-03-11', bilanOpts('2026-03-11T22:00:00.000Z'));
    const day = series.find((b) => b.startDate <= '2026-03-11' && b.endDate >= '2026-03-11');
    expect(day?.value).toBe(720);
    t.close();
  });

  test('G00-B — session longue : overlap journalier pas duration entière', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await profile(t.db);
    await t.db.runAsync(
      `INSERT INTO challenge_sessions (id, type, state, started_utc, ended_utc, duration_sec, user_confirmed, created_at, updated_at)
       VALUES ('sc-long', 'no_screen', 'completed', '2026-03-10T22:00:00.000Z', '2026-03-12T10:00:00.000Z', 129600, 1, '2026-03-12T10:00:00.000Z', '2026-03-12T10:00:00.000Z')`,
    );
    const series = await getEvolutionSeries(t.db, 'sans_ecran_min', '7d', '2026-03-11', bilanOpts('2026-03-12T12:00:00.000Z'));
    const day = series.find((b) => b.startDate <= '2026-03-11' && b.endDate >= '2026-03-11');
    expect(day?.value).toBe(1440);
    t.close();
  });

  test('G00-C — evolutionGramsFromMg 400 mg → 0,4', () => {
    expect(evolutionGramsFromMg(400)).toBe(0.4);
    expect(evolutionGramsFromMg(1200)).toBe(1.2);
  });
});

describe('V1-10G — UX structure', () => {
  test('CategoryHeader une seule ligne (TabWalletTitleBar sans double rang)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CategoryHeader.tsx'), 'utf8');
    expect(src).toMatch(/TabWalletTitleBar title=\{titleLeading\} leading=\{leading\}/);
    expect(src).not.toMatch(/<\/View>\s*\n\s*<TabWalletTitleBar/);
  });

  test('stats.tsx — tuiles KPI pressables', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(src).toMatch(/Pressable[\s\S]*setViewTab\('category'\)/);
    expect(src).toMatch(/setCategoryFilter\(line\.categoryId\)/);
  });
});