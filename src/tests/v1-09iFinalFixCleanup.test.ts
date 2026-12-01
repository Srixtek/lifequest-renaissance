import * as fs from 'fs';
import * as path from 'path';
import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;

describe('V1-09I — garde-fous source & UX', () => {
  test('CombatPanel — pas de fallback snapshotSeq / lastFx', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).not.toMatch(/snapshotSeq/);
    expect(src).not.toMatch(/combat\.lastFx/);
    expect(src).toMatch(/isFreshTurn/);
    expect(src).not.toMatch(/outcomeReloadSeq/);
  });

  test('combat écran — onFxKeysPlayed stabilisé', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/combat.tsx'), 'utf8');
    expect(src).toMatch(/useCallback\(\(keys/);
    expect(src).toMatch(/useMemo\(/);
  });

  test('porn claim — creditGold structuré (gross/debt)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/pornTrackerService.ts'), 'utf8');
    const block = src.slice(src.indexOf('export async function claimPornRewards'));
    expect(block).toMatch(/creditGold/);
    expect(block).toMatch(/grossGold/);
    expect(block).toMatch(/debtAbsorbed/);
  });

  test('kingdomAssets — carte ennemi explicite', () => {
    const src = fs.readFileSync(path.join(__dirname, '../data/content/kingdomAssets.ts'), 'utf8');
    expect(src).toMatch(/ENEMY_SPRITE_BY_ID/);
    expect(src).toMatch(/forest_mossling/);
    expect(src).not.toMatch(/hashEnemyId/);
  });

  test('character — retour onglet personnage après équipement', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/character.tsx'), 'utf8');
    expect(src).toMatch(/setTab\('personnage'\)/);
    expect(src).toMatch(/slotLabel\(slot\)/);
  });
});

describeIf('V1-09I — dette structurée + backup 034', () => {
  let t: TestDb;
  const NOW = new Date('2026-12-01T10:00:00.000Z');

  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('creditGold — dette absorbée (régression économie chrono)', async () => {
    await rpgRepo.creditGold(t.db, 4, 'seed', '09i-seed', NOW.toISOString());
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09i', 'porn:x', 3, 'test', '2026-12-01T10:00:00.000Z')`,
    );
    const ins = await rpgRepo.creditGold(t.db, 6, 'palier porn', '09i-step', NOW.toISOString());
    expect(ins.status).toBe('inserted');
    if (ins.status === 'inserted') {
      expect(ins.debtSettled).toBe(3);
      expect(ins.netCredited).toBe(3);
    }
  });

  test('migration 034 + import filled — fk_check', async () => {
    await migrate(t.db);
    const ver = await t.db.getFirstAsync<{ version: number }>(`SELECT MAX(version) AS version FROM schema_migrations`);
    expect(Number(ver?.version)).toBeGreaterThanOrEqual(34);
    await rpgRepo.creditGold(t.db, 50, 'seed', '09i-exp', NOW.toISOString());
    const goldBefore = await rpgRepo.getGoldBalance(t.db);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.17-qa');
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    expect(await rpgRepo.getGoldBalance(t2.db)).toBe(goldBefore);
    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    t2.close();
  });
});