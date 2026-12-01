import * as fs from 'fs';
import * as path from 'path';
import {
  applyPlayerAction,
  buildCombatFxSequence,
  combatStatsFromBonuses,
  createInitialCombat,
} from '../domain/combat/combatEngine';
import {
  mergeFxPlayedKeys,
  parseCombatLogJson,
  serializeCombatLogJson,
} from '../domain/combat/combatLogCodec';
import {
  combatFxOutcomeKey,
  combatFxTurnKey,
  markCombatFxPlayed,
  resetCombatFxPlaybackForTests,
  seedCombatFxPlayedKeys,
} from '../domain/combat/combatFxPlayback';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { __setPolicyActivatedAtForTests } from '../domain/services/realActionPolicyActivation';
import { creditRealActionBase } from '../domain/services/realActionRewardService';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;

describe('V1-09G — Lot C FX persistés', () => {
  beforeEach(() => resetCombatFxPlaybackForTests());

  test('fxPlayedKeys — round-trip log_json', () => {
    const keys = mergeFxPlayedKeys([], combatFxTurnKey('2026-12-01T10:00:00.000Z', 2));
    const raw = serializeCombatLogJson(['tour'], { kind: 'player_strike' }, [{ kind: 'player_strike' }], keys);
    const parsed = parseCombatLogJson(raw);
    expect(parsed.fxPlayedKeys).toEqual(keys);
  });

  test('seed — pas de rejeu après chargement simulé', () => {
    const key = combatFxTurnKey('2026-12-01T11:00:00.000Z', 4);
    seedCombatFxPlayedKeys([key]);
    expect(markCombatFxPlayed(key)).toBe(false);
  });

  test('tour complet — strike, riposte, issue', () => {
    const seq = buildCombatFxSequence({
      action: 'attack',
      pendingFx: 'hit',
      enemyDmg: 5,
      outcome: 'victory',
    });
    expect(seq.map((p) => p.kind)).toEqual(['player_strike', 'enemy_strike', 'outcome_win']);
  });

  test('outcome key distinct du tour', () => {
    const at = '2026-12-01T12:00:00.000Z';
    expect(combatFxOutcomeKey(at, 'victory')).not.toBe(combatFxTurnKey(at, 9));
  });
});

describeIf('V1-09G — Lot B économie chrono', () => {
  let t: TestDb;
  beforeEach(async () => {
    __setPolicyActivatedAtForTests('2026-01-01T00:00:00.000Z');
    t = await openNodeSqliteDb();
  });
  afterEach(() => {
    t.close();
    __setPolicyActivatedAtForTests('2099-01-01T00:00:00.000Z');
  });

  test('vape palier — creditGold avec dette visible au ledger', async () => {
    await rpgRepo.addGold(t.db, 4, 'seed', '09g-seed', '2026-12-01T08:00:00.000Z');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09g', 'vape:x', 3, 'test', '2026-12-01T08:00:00.000Z')`,
    );
    const ins = await rpgRepo.creditGold(t.db, 6, 'palier', '09g-step', '2026-12-01T09:00:00.000Z');
    expect(ins.status).toBe('inserted');
    if (ins.status === 'inserted') {
      expect(ins.debtSettled).toBe(3);
      expect(ins.netCredited).toBe(3);
    }
  });

  test('mission sport — base + bonus distincts', async () => {
    const day = '2026-12-01T10:00:00.000Z';
    const ev = 'sport:walk:09g';
    const fb = await creditRealActionBase(
      t.db,
      { evidenceKey: ev, evidenceGroup: ev, source: 'sport', actionKind: 'sport_achieved', occurredAt: day },
      new Date(day),
    );
    expect(fb?.baseGold).toBeGreaterThanOrEqual(0);
    const ledgers = await t.db.getAllAsync<{ amount: number }>(
      `SELECT amount FROM wallet_ledger WHERE idempotency_key LIKE ?`,
      `%${ev}%`,
    );
    expect(ledgers.length).toBeGreaterThan(0);
  });
});

describe('V1-09G — Lot A/E harness & gates', () => {
  test('harness sans import db client', () => {
    const src = fs.readFileSync(path.join(__dirname, '../qa/VisualQaHarness.tsx'), 'utf8');
    expect(src).not.toMatch(/getDb|expo-sqlite/);
    expect(fs.existsSync(path.join(__dirname, '../qa/visualFixtures.ts'))).toBe(true);
  });

  test('combat écran — retry chargement', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/combat.tsx'), 'utf8');
    expect(src).toMatch(/loadError/);
    expect(src).toMatch(/Réessayer/);
    expect(src).not.toMatch(/getKingdomView\(await getDb\(\)\)/);
  });

  test('GlobalRewardOverlay — son lié à id notification', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/GlobalRewardOverlay.tsx'), 'utf8');
    expect(src).toMatch(/lastSoundId/);
    expect(src).not.toMatch(/soundEnabled, vibrationEnabled, motionReduced\]\);/);
  });

  test('CombatFighterArt — visualFx prefs', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/art/CombatFighterArt.tsx'), 'utf8');
    expect(src).toMatch(/visualFxEnabled/);
  });

  test('notifyChronoGoldClaim — breakdown dette', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/rewardNotificationBridge.ts'), 'utf8');
    expect(src).toMatch(/debtAbsorbed/);
    expect(src).toMatch(/baseBreakdown/);
  });
});

describe('V1-09G — moteur combat fraîcheur FX', () => {
  test('applyPlayerAction produit fxSequence non vide', () => {
    const stats = combatStatsFromBonuses(
      { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
      'rodeur',
    );
    let s = createInitialCombat(stats, 'thorn_guardian');
    s = applyPlayerAction(s, 'attack', stats);
    expect(s.fxSequence?.length).toBeGreaterThan(0);
  });
});