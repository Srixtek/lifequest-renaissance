import * as fs from 'fs';
import * as path from 'path';
import {
  applyPlayerAction,
  buildCombatFxSequence,
  combatStatsFromBonuses,
  createInitialCombat,
} from '../domain/combat/combatEngine';
import { parseCombatLogJson, serializeCombatLogJson } from '../domain/combat/combatLogCodec';
import { markCombatFxPlayed, resetCombatFxPlaybackForTests } from '../design-system/combatFxPlayback';
import * as rpgRepo from '../data/db/repositories/rpgRepo';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;

describeIf('V1-09F — Lot A fiabilité or & potions', () => {
  let t: TestDb;

  beforeEach(async () => {
    t = await openNodeSqliteDb();
  });

  test('creditGold — absorption dette structurée', async () => {
    await rpgRepo.addGold(t.db, 6, 'seed', '09f-seed', '2026-12-01T00:00:00.000Z');
    await t.db.runAsync(
      `INSERT INTO gold_compensation_debt (id, reference_key, amount_owed, reason, created_at)
       VALUES ('gcd09f', 'ev:09f', 4, 'test', '2026-12-01T00:00:00.000Z')`,
    );
    const r = await rpgRepo.creditGold(t.db, 10, 'gain', '09f-gain', '2026-12-01T00:01:00.000Z');
    expect(r.status).toBe('inserted');
    if (r.status === 'inserted') {
      expect(r.gross).toBe(10);
      expect(r.debtSettled).toBe(4);
      expect(r.netCredited).toBe(6);
    }
    expect(await rpgRepo.getGoldBalance(t.db)).toBe(12);
  });

  test('CombatPanel — stock inventaire potions', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/potionStocks/);
    expect(src).toMatch(/inv\./);
  });

  test('kingdomUiLock — forge + royaume', () => {
    const src = fs.readFileSync(path.join(__dirname, '../state/kingdomUiLock.ts'), 'utf8');
    expect(src).toMatch(/tryAcquire/);
    expect(fs.readFileSync(path.join(__dirname, '../design-system/ForgeEquipmentPanel.tsx'), 'utf8')).toMatch(
      /kingdomUiLock/,
    );
  });

  test('Forge — retry UI charge critique', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ForgeEquipmentPanel.tsx'), 'utf8');
    expect(src).toMatch(/UXErrorState/);
    expect(src).not.toMatch(/load\(\)\.catch\(\(\) => undefined\)/);
  });
});

describe('V1-09F — Lot B FX combat', () => {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
    'rodeur',
  );

  beforeEach(() => resetCombatFxPlaybackForTests());

  test('buildCombatFxSequence — skill et victoire', () => {
    const seq = buildCombatFxSequence({
      action: 'skill',
      pendingFx: 'hit',
      enemyDmg: 3,
      outcome: 'victory',
    });
    expect(seq.map((p) => p.kind)).toEqual(['player_skill', 'enemy_strike', 'outcome_win']);
  });

  test('potion heal — pulse soin', () => {
    let state = createInitialCombat(stats, 'thorn_guardian');
    state = { ...state, heroHp: Math.max(1, state.heroHp - 20) };
    state = applyPlayerAction(state, 'potion_heal', stats);
    expect(state.fxSequence?.some((p) => p.kind === 'player_heal')).toBe(true);
  });

  test('markCombatFxPlayed — pas de double lecture', () => {
    const key = '2026-12-01T00:00:00.000Z|3';
    expect(markCombatFxPlayed(key)).toBe(true);
    expect(markCombatFxPlayed(key)).toBe(false);
  });

  test('CombatPanel — playback module hors useRef seul', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/markCombatFxPlayed/);
    expect(src).not.toMatch(/fxPlaybackKey/);
    expect(src).toMatch(/heroLunge/);
  });

  test('codec — nouveaux kinds FX', () => {
    const seq = buildCombatFxSequence({ action: 'ultimate', pendingFx: 'hit', enemyDmg: 0 });
    const wrapped = serializeCombatLogJson(['t'], seq[seq.length - 1], seq);
    const parsed = parseCombatLogJson(wrapped);
    expect(parsed.fxSequence?.[0]?.kind).toBe('player_ultimate');
  });
});

describe('V1-09F — Lot C récompenses', () => {
  test('GlobalRewardOverlay — canaux indépendants + motion', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/GlobalRewardOverlay.tsx'), 'utf8');
    expect(src).toMatch(/vibrationEnabled/);
    expect(src).toMatch(/useReduceMotion/);
    expect(src).toMatch(/debtAbsorbed/);
  });

  test('milestone micro-FX sur palier confirmé', () => {
    const bridge = fs.readFileSync(path.join(__dirname, '../domain/services/rewardNotificationBridge.ts'), 'utf8');
    expect(bridge).toMatch(/playMilestoneConfirmFx/);
  });
});

describe('V1-09F — Lot D ergonomie', () => {
  test('grille — colonnes jusqu’à 2', () => {
    const { inventoryGridColumns } = require('../design-system/ux/adaptiveGrid');
    expect(inventoryGridColumns(220, 1)).toBe(2);
  });

  test('paper doll — taille accrue', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/portraitSize/);
    expect(src).toMatch(/onLayout/);
  });
});

describe('V1-09F — Lot F backup log_json FX', () => {
  test('round-trip fxSequence étendue', () => {
    const seq = buildCombatFxSequence({
      action: 'potion_heal',
      pendingFx: null,
      enemyDmg: 2,
      healAmount: 5,
    });
    const raw = serializeCombatLogJson(['Tour test'], seq[seq.length - 1], seq);
    const parsed = parseCombatLogJson(raw);
    expect(parsed.lines).toEqual(['Tour test']);
    expect(parsed.fxSequence?.some((p) => p.kind === 'player_heal')).toBe(true);
  });
});

describe('V1-09F — Lot E preview harness', () => {
  test('route visual-preview isolée', () => {
    expect(fs.existsSync(path.join(__dirname, '../../app/tools/visual-preview.tsx'))).toBe(true);
    const src = fs.readFileSync(path.join(__dirname, '../../app/tools/visual-preview.tsx'), 'utf8');
    expect(src).toMatch(/EXPO_PUBLIC_VISUAL_QA|__DEV__/);
    expect(src).toMatch(/HARNESS_ENABLED|__DEV__/);
  });
});