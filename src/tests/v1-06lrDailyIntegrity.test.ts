import * as fs from 'fs';
import * as path from 'path';
import { confirmDiversActivity, getDiversDashboard } from '../domain/services/diversTrackerService';
import { compensateAndReleaseEvidence } from '../domain/services/economyCompensationService';
import { creditQuestBonus, creditRealActionBase } from '../domain/services/realActionRewardService';
import { QUEST_BONUS_MULTIPLIER, REAL_ACTION_BASE_GOLD } from '../domain/services/realActionRewardPolicy';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import {
  claimAlcoholAbstinenceRewards,
  startAlcoholAbstinenceSession,
  voidAlcoholAbstinenceSession,
} from '../domain/services/alcoholAbstinenceService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';
const DAY = '2026-03-11';
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const at = (iso: string) => new Date(iso);
const o = (iso: string) => ({ now: at(iso), timeZone: TZ, dayStartHour: 4 });

suite('V1-06L-R — intégrité quotidienne', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('overlay global monté au-dessus des tabs', () => {
    const layout = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/_layout.tsx'), 'utf8');
    expect(layout).toMatch(/GlobalRewardOverlay/);
    const vape = fs.readFileSync(path.join(__dirname, '../design-system/VapeTracker.tsx'), 'utf8');
    expect(vape).toMatch(/notifyChronoGoldClaim/);
    expect(vape).not.toMatch(/RewardFeedback/);
  });

  test('Divers — 2e explicitNew : seconde récompense payée (V1-10F)', async () => {
    const act = (await getDiversDashboard(t.db, o(`${DAY}T08:00:00.000Z`))).suggestions[0]!.activityId;
    const c1 = await confirmDiversActivity(t.db, act, 'lr-a', o(`${DAY}T09:00:00.000Z`));
    const c2 = await confirmDiversActivity(t.db, act, 'lr-b', { ...o(`${DAY}T09:10:00.000Z`), explicitNew: true });
    expect(c1.ok && c2.ok).toBe(true);
    if (!c1.ok || !c2.ok) throw new Error('confirm');
    expect(c2.realAction?.baseGold ?? 0).toBeGreaterThan(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe((c1.realAction?.baseGold ?? 0) + (c2.realAction?.baseGold ?? 0));
    const rows = await t.db.getAllAsync<{ base_gold: number }>(
      `SELECT base_gold FROM real_action_base_rewards WHERE source = 'divers' ORDER BY occurred_at`,
    );
    expect(rows.length).toBe(2);
    expect(rows[1]!.base_gold).toBeGreaterThan(0);
  });

  test('hebdo legacy — compensation sans bonus payé → 0 or inversé', async () => {
    const inst = 'wqi_lr';
    const ev = 'sport_session:lr1';
    await t.db.runAsync(
      `INSERT INTO quest_evidence_allocations (id, evidence_key, evidence_group, instance_id, source, claimed_at, weekly_bonus_share)
       VALUES ('qa1', ?, 'g1', ?, 'sport', ?, NULL)`,
      ev,
      inst,
      `${DAY}T09:00:00.000Z`,
    );
    const rev = await compensateAndReleaseEvidence(t.db, ev, 'test', at(`${DAY}T10:00:00.000Z`));
    expect(rev.reversedGold).toBe(0);
    expect(rev.debtGold).toBe(0);
  });

  test('quête jour ×2 : bonus = base × multiplicateur', async () => {
    const ev = 'divers:act:lr-bonus';
    const baseGold = REAL_ACTION_BASE_GOLD.divers_activity;
    await creditRealActionBase(
      t.db,
      {
        evidenceKey: ev,
        evidenceGroup: ev,
        source: 'divers',
        actionKind: 'divers_activity',
        occurredAt: `${DAY}T09:00:00.000Z`,
      },
      at(`${DAY}T09:00:00.000Z`),
    );
    const before = await rpgRepo.getGoldBalance(t.db);
    const bonus = await creditQuestBonus(t.db, {
      instanceId: 'dly_inst_lr',
      evidenceKey: ev,
      questTitle: 'Test',
      now: at(`${DAY}T10:00:00.000Z`),
    });
    expect(bonus).toBe(baseGold * QUEST_BONUS_MULTIPLIER);
    expect(await rpgRepo.getGoldBalance(t.db) - before).toBe(bonus);
  });

  test('alcool abstinence — void après palier claim : compensation or', async () => {
    await startAlcoholAbstinenceSession(t.db, at(`${DAY}T00:00:00.000Z`));
    const dash = await t.db.getFirstAsync<{ id: string }>(
      `SELECT id FROM alcohol_abstinence_sessions WHERE status = 'active' LIMIT 1`,
    );
    const sid = dash!.id;
    const claim = await claimAlcoholAbstinenceRewards(t.db, {
      confirmed: true,
      sessionId: sid,
      now: at(`${DAY}T07:00:00.000Z`),
    });
    expect(claim.ok).toBe(true);
    if (!claim.ok || claim.grantedGold <= 0) return;
    const before = await rpgRepo.getGoldBalance(t.db);
    const v = await voidAlcoholAbstinenceSession(t.db, sid, at(`${DAY}T09:00:00.000Z`));
    expect(v.ok).toBe(true);
    const after = await rpgRepo.getGoldBalance(t.db);
    expect(after).toBeLessThanOrEqual(before - claim.grantedGold);
  });
});