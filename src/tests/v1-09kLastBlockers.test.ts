import * as fs from 'fs';
import * as path from 'path';
import { migrate } from '../data/db/client';
import { exportBackupPayload, importBackupPayload } from '../domain/services/backupService';
import {
  applyPlayerAction,
  buildCombatFxSequence,
  combatStatsFromBonuses,
  createInitialCombat,
} from '../domain/combat/combatEngine';
import { compensateLedgerKeys } from '../domain/services/economyCompensationService';
import { getSharedGoldEarnedToday, SHARED_DAILY_GOLD_CAP, utcDayStart } from '../domain/services/goldDailyCap';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import {
  claimVapeRewards,
  startVapeMainSession,
  voidVapeSession,
} from '../domain/services/vapeTrackerService';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const suite = nodeSqliteAvailable() ? describe : describe.skip;
const POLICY_AT = '2026-03-01T00:00:00.000Z';
const DAY = '2026-12-01T12:00:00.000Z';
const at = (iso: string) => new Date(iso);
const MIN = 60_000;
const HOUR = 60 * MIN;

suite('V1-09K — économie dette / plafond / annulation', () => {
  let t: TestDb;

  beforeEach(async () => {
    __setPolicyActivatedAtForTests(POLICY_AT);
    t = await openNodeSqliteDb();
    await t.db.runAsync(
      `INSERT OR REPLACE INTO profiles (id, pseudo, class_id, tone, day_start_hour, timezone, created_at, onboarding_done)
       VALUES ('p09k', 'Test', 'rodeur', 'fantasy', 4, 'Europe/Paris', '2026-01-01T00:00:00.000Z', 1)`,
    );
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('creditGold dette — solde exclut repay ledger, plafond inclut brut', async () => {
    await rpgRepo.creditGold(t.db, 1, 'seed', '09k-seed', DAY);
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09k', 'void:x', 5, 'test', ?)`,
      DAY,
    );
    const ins = await rpgRepo.creditGold(t.db, 4, 'palier', 'vape:09k-pal', DAY);
    expect(ins.status).toBe('inserted');
    if (ins.status !== 'inserted') return;
    expect(ins.debtSettled).toBe(4);
    expect(ins.netCredited).toBe(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(1);
    const earned = await getSharedGoldEarnedToday(t.db, utcDayStart(at(DAY)));
    expect(earned).toBe(4);
    const owed = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE id = 'gcd09k'`,
    );
    expect(Number(owed?.amount_owed)).toBe(1);
  });

  test('annulation ledger — dette remboursée rétablie', async () => {
    const key = 'vape:09k:step';
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09k2', 'void:y', 3, 'test', ?)`,
      DAY,
    );
    const ins = await rpgRepo.creditGold(t.db, 2, 'palier', key, DAY);
    expect(ins.status).toBe('inserted');
    await t.db.withExclusiveTransactionAsync(async (tx) => {
      await compensateLedgerKeys(tx, [key], 'Annulation test', at(DAY));
    });
    const owed = await t.db.getFirstAsync<{ amount_owed: number }>(
      `SELECT amount_owed FROM gold_compensation_debt WHERE id = 'gcd09k2'`,
    );
    expect(Number(owed?.amount_owed)).toBe(3);
  });

  test('vape claim sous dette puis void — compensation complète', async () => {
    const t0 = at('2026-12-01T08:00:00.000Z');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09k3', 'vape:z', 10, 'test', ?)`,
      t0.toISOString(),
    );
    const start = await startVapeMainSession(t.db, t0);
    expect(start.ok).toBe(true);
    if (!start.ok) return;
    const claimAt = new Date(t0.getTime() + 35 * MIN);
    const sid = start.ok && 'session' in start ? start.session.id : '';
    const claim = await claimVapeRewards(t.db, { confirmed: true, sessionId: sid, now: claimAt });
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    const earnedAfter = await getSharedGoldEarnedToday(t.db, utcDayStart(claimAt));
    expect(earnedAfter).toBeGreaterThan(0);
    const claimsBefore = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM vape_main_claims WHERE session_id = ?`,
      sid,
    );
    expect(Number(claimsBefore?.c)).toBeGreaterThan(0);
    const voidAt = new Date(claimAt.getTime() + MIN);
    const balBeforeVoid = await rpgRepo.getGoldBalance(t.db);
    const v = await voidVapeSession(t.db, sid, voidAt);
    expect(v.ok).toBe(true);
    const claimsAfter = await t.db.getFirstAsync<{ c: number }>(
      `SELECT COUNT(*) AS c FROM vape_main_claims WHERE session_id = ?`,
      sid,
    );
    expect(Number(claimsAfter?.c)).toBe(0);
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(balBeforeVoid);
    expect(
      Number(
        (await t.db.getFirstAsync<{ amount_owed: number }>(
          `SELECT amount_owed FROM gold_compensation_debt WHERE id = 'gcd09k3'`,
        ))?.amount_owed,
      ),
    ).toBe(10);
  });

  test('backup rempli migration 034 + fk_check', async () => {
    await migrate(t.db);
    await rpgRepo.creditGold(t.db, 12, 'seed', '09k-backup', DAY);
    const { manifest, data } = await exportBackupPayload(t.db, '0.2.0-preview.18-qa');
    expect(data.gold_compensation_debt?.length).toBeGreaterThanOrEqual(0);
    const t2 = await openNodeSqliteDb();
    await importBackupPayload(t2.db, manifest as { format: string }, data);
    const fk = await t2.db.getAllAsync(`PRAGMA foreign_key_check`);
    expect(fk).toEqual([]);
    t2.close();
  });
});

describe('V1-09K — FX combat & panneau', () => {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
    'rodeur',
  );

  test('buildCombatFxSequence — dégâts joueur sur frappe', () => {
    const seq = buildCombatFxSequence({
      action: 'attack',
      pendingFx: 'hit',
      enemyDmg: 4,
      playerDamage: 7,
    });
    const strike = seq.find((p) => p.kind === 'player_strike');
    expect(strike?.damage).toBe(7);
  });

  test('applyPlayerAction — fxSequence contient dégâts réels', () => {
    let state = createInitialCombat(stats, 'thorn_guardian');
    state = applyPlayerAction(state, 'attack', stats);
    const strike = state.fxSequence?.find((p) => p.kind === 'player_strike');
    expect(strike?.damage).toBeGreaterThan(0);
  });

  test('CombatPanel — float ennemi / héros distincts', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/setFloatSide\('enemy'\)/);
    expect(src).toMatch(/setFloatSide\('hero'\)/);
    expect(src).toMatch(/floatEnemy/);
    expect(src).toMatch(/floatHero/);
  });
});

describe('V1-09K — ergonomie & perf source', () => {
  test('camp — reloadCampOnFocus préservé (09J)', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(src).toMatch(/reloadCampOnFocus/);
    expect(src).not.toMatch(/reloadWhatToDo/);
    expect(src).toMatch(/Chronos & priorités/);
  });

  test('CampChronoSummaries — pas d\'interval sans chrono actif', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CampChronoSummaries.tsx'), 'utf8');
    expect(src).toMatch(/liveRows\.length === 0/);
    expect(src).toMatch(/setTickLive\(false\)/);
  });

  test('HeroPersonnagePanel — libellés FR', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPersonnagePanel.tsx'), 'utf8');
    expect(src).toMatch(/Caractéristiques/);
    expect(src).toMatch(/Inventaire d'équipement/);
    expect(src).not.toMatch(/Appui long/);
  });

  test('micro-FX forge et compétence', () => {
    const forge = fs.readFileSync(path.join(__dirname, '../design-system/ForgeEquipmentPanel.tsx'), 'utf8');
    expect(forge).toMatch(/playMilestoneConfirmFx/);
    const hero = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/character.tsx'), 'utf8');
    expect(hero).toMatch(/playMilestoneConfirmFx/);
  });
});

describe('V1-09K — gates mission', () => {
  test('plafond journalier inchangé', () => {
    expect(SHARED_DAILY_GOLD_CAP).toBe(50);
  });
});