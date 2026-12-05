import { migrate } from '../data/db/client';
import { exportBackupPayload } from '../domain/services/backupService';
import {
  confirmUnlockHeroSkill,
  isHeroSkillBudgetOverCommitted,
  syncRetroSkillPoints,
} from '../domain/services/heroSkillService';
import {
  registerProgressionEconomySync,
  requestProgressionEconomySync,
} from '../domain/services/progressionUiSync';
import * as heroSkillsRepo from '../data/db/repositories/heroSkillsRepo';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import * as xpRepo from '../data/db/repositories/xpRepo';
import { useAppStore } from '../state/appStore';
import { nodeSqliteAvailable, openNodeSqliteDb } from './helpers/nodeSqliteDb';
import * as dbClient from '../data/db/client';

const suite = nodeSqliteAvailable() ? describe : describe.skip;

suite('V1-11C checkpoint — compétences & économie & backup', () => {
  test('A — compétences hors budget : 20 reconciles, zéro DELETE', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p', 'T', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
    await xpRepo.insertXp(t.db, {
      id: 'x1',
      sourceEventId: 'e',
      sourceRuleVersion: 'v1',
      xpAmount: 120,
      reason: 'seed',
      idempotencyKey: '11c-skill-xp',
      localDate: '2026-03-10',
      createdAt: '2026-03-10T00:00:00.000Z',
    });
    await xpRepo.refreshCharacterFromLedger(t.db);
    await heroSkillsRepo.insertHeroSkillUnlock(t.db, 'rodeur', 'rod_1', '2026-03-01T00:00:00.000Z');
    await heroSkillsRepo.insertHeroSkillUnlock(t.db, 'rodeur', 'rod_2', '2026-03-02T00:00:00.000Z');
    await heroSkillsRepo.insertHeroSkillUnlock(t.db, 'rodeur', 'rod_3', '2026-03-03T00:00:00.000Z');
    await heroSkillsRepo.insertHeroSkillUnlock(t.db, 'rodeur', 'rod_4', '2026-03-04T00:00:00.000Z');
    const before = await t.db.getAllAsync(`SELECT node_id FROM hero_skill_unlocks WHERE class_id = 'rodeur' ORDER BY node_id`);
    expect(await isHeroSkillBudgetOverCommitted(t.db, 'rodeur')).toBe(true);
    for (let i = 0; i < 20; i++) await syncRetroSkillPoints(t.db, 'rodeur');
    const after = await t.db.getAllAsync(`SELECT node_id FROM hero_skill_unlocks WHERE class_id = 'rodeur' ORDER BY node_id`);
    expect(after).toEqual(before);
    const blocked = await confirmUnlockHeroSkill(t.db, 'rodeur', 'rod_5');
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.code).toBe('budget_legacy');
    t.close();
  });

  test('B — écritures concurrentes : sync sérialisée, solde final cohérent', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    const reads: number[] = [];
    registerProgressionEconomySync(async () => {
      reads.push(await rpgRepo.getGoldBalance(t.db));
    });
    await Promise.all([
      rpgRepo.creditGold(t.db, 3, 'a', '11c-c1', '2026-03-01T00:00:00.000Z'),
      rpgRepo.creditGold(t.db, 5, 'b', '11c-c2', '2026-03-01T00:01:00.000Z'),
    ]);
    await new Promise((r) => setTimeout(r, 20));
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(8);
    expect(reads.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...reads)).toBe(8);
    jest.restoreAllMocks();
    t.close();
  });

  test('B2 — refreshEconomy concurrent : dernière séquence gagne', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    useAppStore.setState({ goldBalance: 0, ready: true });
    await rpgRepo.creditGold(t.db, 10, 'x', '11c-rf', '2026-03-01T00:00:00.000Z');
    await Promise.all([useAppStore.getState().refreshEconomy(), useAppStore.getState().refreshEconomy()]);
    expect(useAppStore.getState().goldBalance).toBe(10);
    jest.restoreAllMocks();
    t.close();
  });

  test('C — export backup utilise la connexion transactionnelle (2 DB)', async () => {
    const a = await openNodeSqliteDb();
    const b = await openNodeSqliteDb();
    await migrate(a.db);
    await migrate(b.db);
    await rpgRepo.creditGold(a.db, 7, 'seed', '11c-a', '2026-06-01T00:00:00.000Z');
    const baseGetAll = a.db.getAllAsync.bind(a.db);
    let sawTx = false;
    a.db.getAllAsync = (async (sql: string, ...params: never[]) => {
      const rows = await baseGetAll(sql, ...params);
      if (sql.includes('wallet_ledger') && sql.includes('SELECT *')) {
        sawTx = true;
        await rpgRepo.creditGold(b.db, 99, 'other-db', '11c-b-mid', '2026-06-01T01:00:00.000Z');
      }
      return rows;
    }) as typeof a.db.getAllAsync;
    const { data } = await exportBackupPayload(a.db);
    expect(sawTx).toBe(true);
    const mid = (data.wallet_ledger ?? []).filter(
      (r: { idempotency_key?: string }) => r.idempotency_key === '11c-b-mid',
    );
    expect(mid.length).toBe(0);
    a.db.getAllAsync = baseGetAll;
    a.close();
    b.close();
  });

  test('C2 — même fichier SQLite, 2e connexion : export point-in-time', async () => {
    registerProgressionEconomySync(() => Promise.resolve());
    const file = `/tmp/lq-11c-backup-${Date.now()}.db`;
    const a = await openNodeSqliteDb(file);
    await rpgRepo.creditGold(a.db, 4, 'seed', '11c-file-a', '2026-06-01T00:00:00.000Z');
    const b = await openNodeSqliteDb(file);
    const { data: before } = await exportBackupPayload(a.db);
    expect(before.wallet_ledger ?? []).toHaveLength(1);
    await rpgRepo.creditGold(b.db, 50, 'mid', '11c-file-mid', '2026-06-01T01:00:00.000Z');
    expect(
      (before.wallet_ledger ?? []).some(
        (r: { idempotency_key?: string }) => r.idempotency_key === '11c-file-mid',
      ),
    ).toBe(false);
    const { data: after } = await exportBackupPayload(a.db);
    expect(after.wallet_ledger ?? []).toHaveLength(2);
    a.close();
    b.close();
  });

  test('B3 — refresh() obsolète ignoré après refreshEconomy() plus récent', async () => {
    const t = await openNodeSqliteDb();
    await migrate(t.db);
    jest.spyOn(dbClient, 'getDb').mockResolvedValue(t.db);
    registerProgressionEconomySync(() => useAppStore.getState().refreshEconomy());
    await rpgRepo.creditGold(t.db, 7, 'a', '11c-seq', '2026-03-01T00:00:00.000Z');
    useAppStore.setState({ ready: true, goldBalance: 0, goals: [], profile: null });
    const slowRefresh = useAppStore.getState().refresh();
    await useAppStore.getState().refreshEconomy();
    await rpgRepo.creditGold(t.db, 3, 'b', '11c-seq2', '2026-03-01T01:00:00.000Z');
    await useAppStore.getState().refreshEconomy();
    await slowRefresh;
    expect(useAppStore.getState().goldBalance).toBe(10);
    jest.restoreAllMocks();
    t.close();
  });
});