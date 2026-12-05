import * as dbClient from '../data/db/client';
import { migrate } from '../data/db/client';
import * as fs from 'fs';
import * as path from 'path';
import { confirmGoalDay } from '../domain/services/trackingService';
import { confirmUnlockHeroSkill } from '../domain/services/heroSkillService';
import {
  loadEconomySnapshot,
  measureProgressionDrift,
  reconcileProgressionOnStartup,
} from '../domain/services/progressionIntegrityService';
import {
  buildProgressionFingerprint,
  progressionFingerprintsEqual,
} from '../domain/services/progressionSnapshotService';
import { exportBackupPayload } from '../domain/services/backupService';
import { notifyChronoGoldClaim } from '../domain/services/rewardNotificationBridge';
import { registerProgressionEconomySync } from '../domain/services/progressionUiSync';
import { useAppStore } from '../state/appStore';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as xpRepo from '../data/db/repositories/xpRepo';
import { startChallengeSession, completeSportChallenge } from '../domain/services/challengeService';
import { claimVapeRewards, startVapeMainSession } from '../domain/services/vapeTrackerService';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const TZ = 'Europe/Paris';

async function seedProfile(db: import('../data/db/client').Db) {
  await db.runAsync(
    `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
     VALUES ('p11b', 'Hero 11B', 'rodeur', 'fantasy', 4, ?, '2026-01-01T00:00:00.000Z', 1)`,
    TZ,
  );
}

suite('V1-11B — intégrité progression', () => {
  beforeEach(() => {
    registerProgressionEconomySync(() => Promise.resolve());
  });

  test('S01 — drift XP ledger vs character_progress corrigé au boot', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    await xpRepo.insertXp(t.db, {
      id: 'xp1',
      sourceEventId: 'e1',
      sourceRuleVersion: 'v1',
      xpAmount: 40,
      reason: 'test',
      idempotencyKey: '11b-xp-1',
      localDate: '2026-03-10',
      createdAt: '2026-03-10T12:00:00.000Z',
    });
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 0, level = 1 WHERE id = 1`);
    const driftBefore = await measureProgressionDrift(t.db);
    expect(driftBefore.xpDrift).toBe(40);
    const r = await reconcileProgressionOnStartup(t.db);
    expect(r.xpSynced).toBe(true);
    expect((await rpgRepo.getCharacter(t.db)).totalXp).toBe(40);
    t.close();
  });

  test('S02 — stale UI : refreshEconomy aligne le store sur le ledger (repro avant fix)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    await rpgRepo.creditGold(t.db, 33, 'seed', '11b-gold-ui', '2026-03-11T00:00:00.000Z');
    useAppStore.setState({ goldBalance: 0, ready: true });
    jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    await useAppStore.getState().refreshEconomy();
    expect(useAppStore.getState().goldBalance).toBe(33);
    jest.restoreAllMocks();
    t.close();
  });

  test('S03 — notifyChronoGoldClaim déclenche refreshEconomy', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    let synced: Promise<void> | undefined;
    registerProgressionEconomySync(() => {
      synced = useAppStore.getState().refreshEconomy();
    });
    await rpgRepo.creditGold(t.db, 5, 'chrono', '11b-notify', '2026-03-11T01:00:00.000Z');
    useAppStore.setState({ goldBalance: 0, ready: true });
    notifyChronoGoldClaim('💨', 'Test', 5);
    await synced;
    expect(useAppStore.getState().goldBalance).toBe(5);
    jest.restoreAllMocks();
    t.close();
  });

  test('S04 — confirmGoalDay met à jour XP via loadEconomySnapshot', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const goalId = 'g11b';
    await t.db.runAsync(
      `INSERT INTO goal_definitions (id, title, kind, unit, weight, status, template_id, sensitive, follow_without_xp, created_at)
       VALUES (?, 'Test', 'habit', NULL, 1, 'active', NULL, 0, 0, '2026-01-01T00:00:00.000Z')`,
      goalId,
    );
    await t.db.runAsync(
      `INSERT INTO goal_versions (id, goal_id, version, tier, target_value, schedule_kind, weekly_target_count, notes, effective_from, effective_to)
       VALUES ('gv11b', ?, 1, 'normal', 1, 'daily', NULL, NULL, '2020-01-01', NULL)`,
      goalId,
    );
    await confirmGoalDay(t.db, goalId, '2026-03-11', 'success', null, null);
    const snap = await loadEconomySnapshot(t.db);
    expect(snap.character.totalXp).toBeGreaterThan(0);
    t.close();
  });

  test('S05 — double reconcileProgressionOnStartup idempotent XP', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    await t.db.runAsync(`UPDATE character_progress SET total_xp = 9999, level = 99 WHERE id = 1`);
    await reconcileProgressionOnStartup(t.db);
    const xp1 = (await rpgRepo.getCharacter(t.db)).totalXp;
    await reconcileProgressionOnStartup(t.db);
    expect((await rpgRepo.getCharacter(t.db)).totalXp).toBe(xp1);
    t.close();
  });

  test('S06 — skills : acquis valides préservés', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    await xpRepo.insertXp(t.db, {
      id: 'xp-skill',
      sourceEventId: 'e-s',
      sourceRuleVersion: 'v1',
      xpAmount: 500,
      reason: 'seed',
      idempotencyKey: '11b-skill-xp',
      localDate: '2026-03-10',
      createdAt: '2026-03-10T12:00:00.000Z',
    });
    await xpRepo.refreshCharacterFromLedger(t.db);
    await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_1');
    await reconcileProgressionOnStartup(t.db);
    const row = await t.db.getFirstAsync(`SELECT node_id FROM hero_skill_unlocks WHERE node_id = 'rod_1'`);
    expect(row).toBeTruthy();
    t.close();
  });

  test('S07 — shard drift aligné sur wallet_ledger', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    await rpgRepo.addShards(t.db, 4, 'seed', '11b-sh-1');
    await t.db.runAsync(`UPDATE character_progress SET shards = 0 WHERE id = 1`);
    await reconcileProgressionOnStartup(t.db);
    expect((await rpgRepo.getCharacter(t.db)).shards).toBe(4);
    t.close();
  });

  test('S08 — reconcile ne crédite pas 200 or spontanément', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const before = await rpgRepo.getGoldBalance(t.db);
    await reconcileProgressionOnStartup(t.db);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(before);
    t.close();
  });

  test('S09 — kingdom_buildings non vidés par reconcile', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    const countBefore = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM kingdom_buildings`))?.c ?? 0,
    );
    await reconcileProgressionOnStartup(t.db);
    const countAfter = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM kingdom_buildings`))?.c ?? 0,
    );
    expect(countAfter).toBe(countBefore);
    t.close();
  });

  test('S10 — vape palier crédite or une fois (idempotence)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const start = await startVapeMainSession(t.db, new Date('2026-03-11T08:00:00.000Z'));
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    const now = new Date('2026-03-11T09:30:00.000Z');
    const r1 = await claimVapeRewards(t.db, { sessionId: start.session.id, confirmed: true, now });
    expect(r1.ok).toBe(true);
    const bal = await rpgRepo.getGoldBalance(t.db);
    const r2 = await claimVapeRewards(t.db, { sessionId: start.session.id, confirmed: true, now });
    expect(r2.ok).toBe(false);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(bal);
    t.close();
  });

  test('S11 — chrono sport persistant (session + récompense)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    const start = await startChallengeSession(t.db, 'sport', 600, {
      sportActivityId: 'walking',
      startedUtc: '2026-03-11T09:00:00.000Z',
    });
    if (!start.ok) throw new Error('start');
    const done = await completeSportChallenge(t.db, start.session.id, 12, {
      endedUtc: '2026-03-11T09:12:00.000Z',
    });
    expect(done.ok).toBe(true);
    const row = await t.db.getFirstAsync(`SELECT id FROM sport_sessions WHERE source_challenge_id = ?`, start.session.id);
    expect(row).toBeTruthy();
    t.close();
  });

  test('S12 — empreinte 11A-R2 stable après reconcile + export', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await seedProfile(t.db);
    await rpgRepo.creditGold(t.db, 11, 'seed', '11b-fp', '2026-06-01T00:00:00.000Z');
    const before = await buildProgressionFingerprint(t.db);
    await reconcileProgressionOnStartup(t.db);
    const after = await buildProgressionFingerprint(t.db);
    expect(progressionFingerprintsEqual(before, after)).toBe(true);
    const { manifest } = await exportBackupPayload(t.db, '0.2.0-preview.19-qa');
    expect(manifest.version).toBe(2);
    t.close();
  });

  test('S13 — measureProgressionDrift expose or ledger', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 9, 'seed', '11b-drift', '2026-03-01T00:00:00.000Z');
    const d = await measureProgressionDrift(t.db);
    expect(d.goldLedger).toBe(9);
    t.close();
  });

  test('S14 — refresh ne double pas les lignes wallet (structure store)', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 1, 'a', '11b-w1', '2026-03-01T00:00:00.000Z');
    const count = Number(
      (await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c ?? 0,
    );
    jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    useAppStore.setState({ ready: true, goldBalance: 0 });
    await useAppStore.getState().refresh();
    await useAppStore.getState().refresh();
    expect(
      Number((await t.db.getFirstAsync<{ c: number }>(`SELECT COUNT(*) AS c FROM wallet_ledger`))?.c ?? 0),
    ).toBe(count);
    jest.restoreAllMocks();
    t.close();
  });
});

describe('V1-11B — cartographie & câblage (scénarios 15–20)', () => {
  test('S15 — service progressionIntegrity exporte reconcile + drift', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../domain/services/progressionIntegrityService.ts'),
      'utf8',
    );
    expect(src).toMatch(/reconcileProgressionOnStartup/);
    expect(src).toMatch(/measureProgressionDrift/);
    expect(src).toMatch(/loadEconomySnapshot/);
  });

  test('S16 — appStore bootstrap appelle reconcile avant refresh', () => {
    const src = fs.readFileSync(path.join(__dirname, '../state/appStore.ts'), 'utf8');
    expect(src).toMatch(/reconcileProgressionOnStartup/);
    expect(src).toMatch(/refreshEconomy/);
  });

  test('S17 — récompenses chrono synchronisent le portefeuille UI', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../domain/services/rewardNotificationBridge.ts'),
      'utf8',
    );
    expect(src).toMatch(/requestProgressionEconomySync/);
    expect(src).toMatch(/progressionUiSync/);
  });

  test('S18 — skills syncRetroSkillPoints non destructif (11C checkpoint A)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/heroSkillService.ts'), 'utf8');
    expect(src).toMatch(/syncRetroSkillPoints/);
    expect(src).toMatch(/isHeroSkillBudgetOverCommitted/);
    expect(src).not.toMatch(/DELETE FROM hero_skill_unlocks/);
  });

  test('S19 — ledgers XP/or : creditGold + insertXp + refreshCharacter', () => {
    const rpg = fs.readFileSync(path.join(__dirname, '../data/db/repositories/rpgRepo.ts'), 'utf8');
    const xp = fs.readFileSync(path.join(__dirname, '../data/db/repositories/xpRepo.ts'), 'utf8');
    expect(rpg).toMatch(/wallet_ledger/);
    expect(xp).toMatch(/xp_ledger/);
    expect(xp).toMatch(/refreshCharacterFromLedger/);
  });

  test('S20 — sept trackers : services dédiés présents', () => {
    const names = [
      'sportTrackerService.ts',
      'vapeTrackerService.ts',
      'pornTrackerService.ts',
      'alcoholTrackerService.ts',
      'diversTrackerService.ts',
      'prochesTrackerService.ts',
      'challengeService.ts',
    ];
    for (const n of names) {
      expect(fs.existsSync(path.join(__dirname, '../domain/services', n))).toBe(true);
    }
  });
});