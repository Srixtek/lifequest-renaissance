import * as fs from 'fs';
import * as path from 'path';
import { confirmDiversActivity, getDiversDashboard } from '../domain/services/diversTrackerService';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const POLICY_AT = '2026-03-01T00:00:00.000Z';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

const TZ = 'Europe/Paris';
const DAY = '2026-03-11';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ now: at(iso), timeZone: TZ, dayStartHour: 4 });

suite('V1-06L — expérience quotidienne', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('§2 overlay global au-dessus des tabs', () => {
    const layout = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/GlobalRewardOverlay/);
    const overlay = fs.readFileSync(path.join(__dirname, '../design-system/GlobalRewardOverlay.tsx'), 'utf8');
    expect(overlay).toMatch(/zIndex:\s*9999/);
    expect(overlay).toMatch(/maxWidth:\s*360/);
  });

  test('§3 Divers — explicitNew crée une 2e confirmation le même jour', async () => {
    const act = (await getDiversDashboard(t.db, o(`${DAY}T08:00:00.000Z`))).suggestions[0]!.activityId;
    const c1 = await confirmDiversActivity(t.db, act, 'req-a', o(`${DAY}T09:00:00.000Z`));
    const c2 = await confirmDiversActivity(t.db, act, 'req-b', { ...o(`${DAY}T09:10:00.000Z`), explicitNew: true });
    expect(c1.ok && c2.ok).toBe(true);
    if (!c1.ok || !c2.ok) throw new Error('confirm');
    expect(c2.duplicate).toBe(false);
    expect(c2.completion.id).not.toBe(c1.completion.id);
    const rows = await t.db.getFirstAsync<{ n: number }>(
      `SELECT COUNT(*) AS n FROM divers_completions WHERE activity_id = ? AND status = 'active'`,
      act,
    );
    expect(Number(rows?.n)).toBe(2);
  });

  test('§3 économie — 2e confirmation récompensée jusqu’à 3/jour (V1-10F)', async () => {
    const act = (await getDiversDashboard(t.db, o(`${DAY}T08:00:00.000Z`))).suggestions[0]!.activityId;
    const c1 = await confirmDiversActivity(t.db, act, 'g1', o(`${DAY}T09:00:00.000Z`));
    const c2 = await confirmDiversActivity(t.db, act, 'g2', { ...o(`${DAY}T09:05:00.000Z`), explicitNew: true });
    if (!c1.ok || !c2.ok) throw new Error('confirm');
    expect(c1.realAction?.baseGold).toBeGreaterThan(0);
    expect(c2.realAction?.baseGold ?? 0).toBeGreaterThan(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe((c1.realAction?.baseGold ?? 0) + (c2.realAction?.baseGold ?? 0));
  });

  test('§4 Divers UI — pas Suggestion 1/2, carte choisir activité', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/DiversTracker.tsx'), 'utf8');
    expect(src).not.toMatch(/Suggestion 1/);
    expect(src).toMatch(/Choisir une activité/);
    expect(src).toMatch(/Refaire/);
  });

  test('§7 CategoryHeader — pleine largeur (V1-10I-A)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CategoryHeader.tsx'), 'utf8');
    expect(src).not.toMatch(/maxWidth:\s*360/);
  });

  test('§6 Personnel — intro courte', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/PersonnelCategoryIntro.tsx'), 'utf8');
    expect(src).not.toMatch(/masturbation/i);
    expect(src).toMatch(/Sans pornographie/);
  });

  test('§8 bilan marche — helpers distance', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/bilanAnalyticsService.ts'), 'utf8');
    expect(src).toMatch(/sumWalkDistanceMDeduped/);
    expect(src).toMatch(/Record marche/);
  });

  test('§9 records grille responsive', () => {
    const stats = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/stats.tsx'), 'utf8');
    expect(stats).toMatch(/BilanRecordGrid/);
    const grid = fs.readFileSync(path.join(__dirname, '../design-system/BilanRecordGrid.tsx'), 'utf8');
    expect(grid).toMatch(/flexWrap/);
  });

  test('§5 vape — masque vape_sessions sous le tracker', () => {
    const goals = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/goals.tsx'), 'utf8');
    expect(goals).toMatch(/vape_sessions/);
    expect(goals).toMatch(/categoryTrackGoals/);
  });
});