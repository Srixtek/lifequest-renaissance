import {
  effectiveForgeStats,
  FORGE_EQUIPMENT_BY_ID,
  type ForgeEquipmentStats,
} from '../../data/content/forgeEquipmentCatalog';
import type { KingdomCombatBonuses } from '../../data/content/kingdomBuildings';
import { HERO_BASE_DAMAGE } from '../../data/content/kingdom';
import type { CombatDerivedStats } from './combatEngine';
import type { ClassId } from '../models/types';

export interface EquippedForgePiece {
  catalogId: string;
  upgradeLevel: number;
}

export interface EquipmentCombatTotals extends ForgeEquipmentStats {}

export function sumEquipmentStats(pieces: EquippedForgePiece[]): EquipmentCombatTotals {
  const out: EquipmentCombatTotals = {};
  for (const p of pieces) {
    const def = FORGE_EQUIPMENT_BY_ID[p.catalogId];
    if (!def) continue;
    const s = effectiveForgeStats(def, p.upgradeLevel);
    if (s.attack) out.attack = (out.attack ?? 0) + s.attack;
    if (s.hp) out.hp = (out.hp ?? 0) + s.hp;
    if (s.defense) out.defense = (out.defense ?? 0) + s.defense;
    if (s.concentration) out.concentration = (out.concentration ?? 0) + s.concentration;
  }
  return out;
}

/**
 * Agrège bâtiments + équipement pour le snapshot de combat (démarrage uniquement).
 * forgeLevel = bâtiment forge uniquement (compétence artisan, pas l’arme forgée).
 */
export function resolveHeroCombatStats(
  bonuses: KingdomCombatBonuses,
  equipment: EquipmentCombatTotals,
  classId: ClassId,
  skillModifiers?: import('../../data/content/heroSkillTree').SkillNodeEffect,
): CombatDerivedStats {
  return {
    baseDamage: HERO_BASE_DAMAGE,
    forgeLevel: bonuses.forgeLevel,
    rempartsLevel: bonuses.rempartsLevel,
    equipmentAttack: equipment.attack ?? 0,
    equipmentHp: equipment.hp ?? 0,
    equipmentDefense: equipment.defense ?? 0,
    equipmentConcentration: equipment.concentration ?? 0,
    bastionHpBonus: bonuses.bastionLevel * 2,
    trainingLevel: bonuses.trainingLevel,
    classId,
    skillModifiers,
  };
}

export function serializeCombatStats(stats: CombatDerivedStats): string {
  return JSON.stringify(stats);
}

export function parseCombatStats(json: string | null | undefined): CombatDerivedStats | null {
  if (!json) return null;
  try {
    const o = JSON.parse(json) as CombatDerivedStats;
    if (typeof o.baseDamage !== 'number' || typeof o.forgeLevel !== 'number') return null;
    return o;
  } catch {
    return null;
  }
}