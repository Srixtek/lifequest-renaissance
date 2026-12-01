import * as fs from 'fs';
import * as path from 'path';
import {
  applyPlayerAction,
  buildTurnFxSequence,
  combatStatsFromBonuses,
  createInitialCombat,
} from '../domain/combat/combatEngine';
import { parseCombatLogJson, serializeCombatLogJson } from '../domain/combat/combatLogCodec';

describe('V1-09E — Lot 1 transactions & inventaire', () => {
  test('inventaire — pas de fallback forgeResaleGold', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroInventairePanel.tsx'), 'utf8');
    expect(src).not.toMatch(/forgeResaleGold/);
    expect(src).toMatch(/resaleByCatalog/);
    expect(src).toMatch(/Promise<boolean>/);
    expect(src).toMatch(/Vs équipé/);
    expect(src).toMatch(/sellBusy/);
  });

  test('forge — fiche ouverte si ok métier faux', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/ForgeEquipmentPanel.tsx'), 'utf8');
    expect(src).toMatch(/if \(res\.ok\)/);
    expect(src).toMatch(/useContainerGridColumns/);
  });

  test('adventure — deep links consommés une fois', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/adventure.tsx'), 'utf8');
    expect(src).toMatch(/router\.setParams/);
    expect(src).toMatch(/openForge: undefined/);
  });
});

describe('V1-09E — Lot 2 combat potions', () => {
  test('CombatPanel — sélecteur potions unique', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/potionOpen/);
    expect(src).toMatch(/COMBAT_POTIONS/);
    expect(src).not.toMatch(/onPotionHeal/);
    expect(src).toMatch(/onPotion/);
  });

  test('sprites combat — art structurés', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/CombatFighterArt/);
    expect(src).toMatch(/CombatArenaArt|RegionCombatBackdropArt/);
  });
});

describe('V1-09E — Lot 3 FX séquence', () => {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 0, bastionLevel: 0, rempartsLevel: 0, trainingLevel: 0 },
    'rodeur',
  );

  test('buildTurnFxSequence — héros puis riposte', () => {
    const seq = buildTurnFxSequence('hit', 6);
    expect(seq).toHaveLength(2);
    expect(seq[0]?.kind).toBe('player_strike');
    expect(seq[1]?.kind).toBe('enemy_strike');
  });

  test('applyPlayerAction expose fxSequence', () => {
    let state = createInitialCombat(stats, 'thorn_guardian');
    state = applyPlayerAction(state, 'attack', stats);
    expect(state.fxSequence?.length).toBeGreaterThanOrEqual(1);
    expect(state.lastFx?.kind).toBe(state.fxSequence?.[state.fxSequence.length - 1]?.kind);
  });

  test('codec log_json — lastFx rétro + fxSequence', () => {
    const legacy = serializeCombatLogJson(['ligne']);
    expect(parseCombatLogJson(legacy).lines).toEqual(['ligne']);
    const seq = buildTurnFxSequence('hit', 4);
    const wrapped = serializeCombatLogJson(['tour'], seq[seq.length - 1]!, seq);
    const parsed = parseCombatLogJson(wrapped);
    expect(parsed.fxSequence).toEqual(seq);
    expect(parsed.lastFx).toEqual(seq[seq.length - 1]);
  });

  test('CombatPanel — lecture fxSequence, pas rejeu immédiat', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/CombatPanel.tsx'), 'utf8');
    expect(src).toMatch(/combat\.fxSequence/);
    expect(src).toMatch(/markCombatFxPlayed/);
    expect(src).toMatch(/combat\.turnNumber/);
  });
});

describe('V1-09E — Lot 4 récompenses', () => {
  test('GlobalRewardOverlay — gain net & canaux indépendants', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/GlobalRewardOverlay.tsx'), 'utf8');
    expect(src).toMatch(/Gain net/);
    expect(src).toMatch(/visualFxEnabled/);
    expect(src).toMatch(/soundEnabled/);
  });
});

describe('V1-09E — Lot 5 ergonomie', () => {
  test('camp — sections compactes', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../app/(tabs)/camp.tsx'), 'utf8');
    expect(src).toMatch(/fontSize: 17/);
  });

  test('paper doll — taille accrue', () => {
    const src = fs.readFileSync(path.join(__dirname, '../design-system/hero/HeroPaperDoll.tsx'), 'utf8');
    expect(src).toMatch(/portraitSize/);
    expect(src).toMatch(/onLayout/);
  });
});