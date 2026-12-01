import * as fs from 'fs';
import * as path from 'path';
import {
  combatFxOutcomeKey,
  combatFxTurnKey,
  markCombatFxPlayed,
  resetCombatFxPlaybackForTests,
  seedCombatFxPlayedKeys,
} from '../domain/combat/combatFxPlayback';
import { parseCombatLogJson } from '../domain/combat/combatLogCodec';
import {
  getKingdomView,
  performCombatAction,
  persistCombatFxPlayedKeys,
  startCombat,
} from '../domain/services/kingdomService';
import { THORN_GUARDIAN_ID } from '../data/content/kingdom';
import { nodeSqliteAvailable, openNodeSqliteDb, type TestDb } from './helpers/nodeSqliteDb';

const describeIf = nodeSqliteAvailable() ? describe : describe.skip;

describeIf('V1-09H — FX éphemère & persistance', () => {
  let t: TestDb;
  beforeEach(async () => {
    resetCombatFxPlaybackForTests();
    t = await openNodeSqliteDb();
  });
  afterEach(() => t.close());

  test('attaque — fxPlayedKeys inchangés avant lecture UI', async () => {
    await startCombat(t.db, THORN_GUARDIAN_ID);
    let view = await getKingdomView(t.db);
    const beforeKeys = [...(view.combat.fxPlayedKeys ?? [])];
    const r = await performCombatAction(t.db, 'attack', view.combat.turnNumber, view.combat.updatedAt);
    expect(r.ok).toBe(true);
    expect(r.fxPlayback?.fxSequence?.length).toBeGreaterThan(0);
    expect(r.fxPlayback?.updatedAt).toBeTruthy();
    view = await getKingdomView(t.db);
    expect(view.combat.fxPlayedKeys ?? []).toEqual(beforeKeys);
    const turnKey = combatFxTurnKey(view.combat.updatedAt, view.combat.turnNumber);
    expect(markCombatFxPlayed(turnKey)).toBe(true);
  });

  test('attaque → persist → seed reload — pas de second FX', async () => {
    await startCombat(t.db, THORN_GUARDIAN_ID);
    let view = await getKingdomView(t.db);
    const r = await performCombatAction(t.db, 'attack', view.combat.turnNumber, view.combat.updatedAt);
    expect(r.ok).toBe(true);
    view = await getKingdomView(t.db);
    const turnKey = combatFxTurnKey(view.combat.updatedAt, view.combat.turnNumber);
    expect(markCombatFxPlayed(turnKey)).toBe(true);
    await persistCombatFxPlayedKeys(t.db, [turnKey]);
    resetCombatFxPlaybackForTests();
    view = await getKingdomView(t.db);
    seedCombatFxPlayedKeys(view.combat.fxPlayedKeys);
    expect(markCombatFxPlayed(turnKey)).toBe(false);
  });

  test('log_json — clés persistées après persistCombatFxPlayedKeys', async () => {
    await startCombat(t.db, THORN_GUARDIAN_ID);
    const view = await getKingdomView(t.db);
    const at = view.combat.updatedAt;
    const turnKey = combatFxTurnKey(at, view.combat.turnNumber);
    const outcomeKey = combatFxOutcomeKey(at, 'victory');
    await persistCombatFxPlayedKeys(t.db, [turnKey, outcomeKey]);
    const row = await t.db.getFirstAsync<{ log_json: string }>('SELECT log_json FROM kingdom_combat WHERE id = 1');
    const parsed = parseCombatLogJson(String(row?.log_json ?? '[]'));
    expect(parsed.fxPlayedKeys).toContain(turnKey);
    expect(parsed.fxPlayedKeys).toContain(outcomeKey);
  });

  test('performCombatAction ne pré-enregistre plus les clés (régression 09G)', async () => {
    await startCombat(t.db, THORN_GUARDIAN_ID);
    let view = await getKingdomView(t.db);
    await performCombatAction(t.db, 'attack', view.combat.turnNumber, view.combat.updatedAt);
    view = await getKingdomView(t.db);
    const turnKey = combatFxTurnKey(view.combat.updatedAt, view.combat.turnNumber);
    expect(view.combat.fxPlayedKeys ?? []).not.toContain(turnKey);
  });
});

describe('V1-09H — CombatPanel & flux combat', () => {
  test('CombatPanel — lecture éphemère + persistance clés', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/freshFxPlayback/);
    expect(src).toMatch(/onFxKeysPlayed/);
    expect(src).toMatch(/isFreshTurn/);
    expect(src).not.toMatch(/snapshotSeq/);
    expect(src).not.toMatch(/combat\.lastFx/);
  });

  test('combat écran — fxPlayback + persistCombatFxPlayedKeys', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/kingdom/combat.tsx'), 'utf8');
    expect(src).toMatch(/freshFxPlayback/);
    expect(src).toMatch(/persistCombatFxPlayedKeys/);
    expect(src).toMatch(/fxPlayback/);
  });

  test('kingdomService — pas de mergeFxPlayedKeys dans performCombatAction', () => {
    const src = fs.readFileSync(path.join(__dirname, '../domain/services/kingdomService.ts'), 'utf8');
    const fn = src.slice(src.indexOf('export async function performCombatAction'));
    expect(fn).not.toMatch(/mergeFxPlayedKeys\(\s*stored\.fxPlayedKeys/);
    expect(src).toMatch(/export async function persistCombatFxPlayedKeys/);
  });
});