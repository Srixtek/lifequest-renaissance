import type { ClassId } from '../../domain/models/types';

export type SkillNodeKind = 'passive' | 'upgrade' | 'specialization' | 'ultimate';

export const SKILL_KIND_LABEL_FR: Record<SkillNodeKind, string> = {
  passive: 'passif',
  upgrade: 'amélioration',
  specialization: 'spécialisation',
  ultimate: 'ultime',
};

export function skillKindLabelFr(kind: SkillNodeKind): string {
  return SKILL_KIND_LABEL_FR[kind];
}

export interface SkillNodeEffect {
  attackBonus?: number;
  hpBonus?: number;
  defenseBonus?: number;
  concentrationBonus?: number;
  skillDamageBonus?: number;
  penetrationBonus?: number;
  skillHealBonus?: number;
  ultimateUnlock?: boolean;
}

export interface HeroSkillNode {
  id: string;
  name: string;
  description: string;
  kind: SkillNodeKind;
  cost: number;
  requires: string[];
  effect: SkillNodeEffect;
}

export const SKILL_POINTS_EVERY_LEVELS = 2;

export function heroSkillPointsBudget(level: number): number {
  if (level < 2) return 0;
  return Math.floor((level - 1) / SKILL_POINTS_EVERY_LEVELS);
}

/** Niveau héros auquel le prochain point de compétence est gagné (null si aucun palier connu). */
export function heroSkillNextPointAtLevel(level: number): number | null {
  const current = heroSkillPointsBudget(level);
  for (let l = level + 1; l <= 99; l++) {
    if (heroSkillPointsBudget(l) > current) return l;
  }
  return null;
}

const RODEUR: HeroSkillNode[] = [
  { id: 'rod_1', name: 'Œil affûté', description: '+1 dégât de base.', kind: 'passive', cost: 1, requires: [], effect: { attackBonus: 1 } },
  { id: 'rod_2', name: 'Tir perçant', description: 'Compétence ignore partiellement la défense.', kind: 'upgrade', cost: 1, requires: ['rod_1'], effect: { penetrationBonus: 1, skillDamageBonus: 1 } },
  { id: 'rod_3', name: 'Pas sans bruit', description: '+1 concentration au départ.', kind: 'passive', cost: 1, requires: ['rod_2'], effect: { concentrationBonus: 1 } },
  { id: 'rod_4', name: 'Flèches multiples', description: 'Prépare Pluie de flèches.', kind: 'specialization', cost: 1, requires: ['rod_3'], effect: { skillDamageBonus: 2 } },
  { id: 'rod_5', name: 'Traqueur', description: '+1 dégât et +2 PV max.', kind: 'specialization', cost: 1, requires: ['rod_3'], effect: { attackBonus: 1, hpBonus: 2 } },
  { id: 'rod_6', name: 'Pluie de flèches', description: 'Ultime : salve sur 3 tours.', kind: 'ultimate', cost: 1, requires: ['rod_4'], effect: { ultimateUnlock: true } },
];

const GARDIEN: HeroSkillNode[] = [
  { id: 'gar_1', name: 'Bouclier intérieur', description: '+1 défense équivalente.', kind: 'passive', cost: 1, requires: [], effect: { defenseBonus: 1 } },
  { id: 'gar_2', name: 'Contre-assaut', description: 'Compétence Rempart plus efficace.', kind: 'upgrade', cost: 1, requires: ['gar_1'], effect: { defenseBonus: 1, skillDamageBonus: 1 } },
  { id: 'gar_3', name: 'Endurance', description: '+3 PV max.', kind: 'passive', cost: 1, requires: ['gar_2'], effect: { hpBonus: 3 } },
  { id: 'gar_4', name: 'Mur de fer', description: 'Prépare Rempart invincible.', kind: 'specialization', cost: 1, requires: ['gar_3'], effect: { defenseBonus: 2 } },
  { id: 'gar_5', name: 'Vigilance', description: '+1 concentration au départ.', kind: 'specialization', cost: 1, requires: ['gar_3'], effect: { concentrationBonus: 1 } },
  { id: 'gar_6', name: 'Rempart invincible', description: 'Ultime : quasi invulnérable un tour.', kind: 'ultimate', cost: 1, requires: ['gar_4'], effect: { ultimateUnlock: true } },
];

const SAGE: HeroSkillNode[] = [
  { id: 'sag_1', name: 'Souffle aligné', description: '+1 concentration au départ.', kind: 'passive', cost: 1, requires: [], effect: { concentrationBonus: 1 } },
  { id: 'sag_2', name: 'Herbes curatives', description: 'Soins de compétence +2 PV.', kind: 'upgrade', cost: 1, requires: ['sag_1'], effect: { skillHealBonus: 2 } },
  { id: 'sag_3', name: 'Clarté', description: '+2 PV max.', kind: 'passive', cost: 1, requires: ['sag_2'], effect: { hpBonus: 2 } },
  { id: 'sag_4', name: 'Lien astral', description: 'Prépare Renaissance astrale.', kind: 'specialization', cost: 1, requires: ['sag_3'], effect: { skillHealBonus: 3 } },
  { id: 'sag_5', name: 'Présence', description: '+1 dégât sur compétence.', kind: 'specialization', cost: 1, requires: ['sag_3'], effect: { skillDamageBonus: 1 } },
  { id: 'sag_6', name: 'Renaissance astrale', description: 'Ultime : grand soin + concentration.', kind: 'ultimate', cost: 1, requires: ['sag_4'], effect: { ultimateUnlock: true } },
];

const ARTISAN: HeroSkillNode[] = [
  { id: 'art_1', name: 'Marteau léger', description: '+1 dégât (forge compte double).', kind: 'passive', cost: 1, requires: [], effect: { attackBonus: 1 } },
  { id: 'art_2', name: 'Bris d’armure', description: 'Compétence affaiblit la défense ennemie.', kind: 'upgrade', cost: 1, requires: ['art_1'], effect: { penetrationBonus: 2, skillDamageBonus: 1 } },
  { id: 'art_3', name: 'Rivets', description: '+2 PV max.', kind: 'passive', cost: 1, requires: ['art_2'], effect: { hpBonus: 2 } },
  { id: 'art_4', name: 'Enclume rage', description: 'Prépare Fureur du forgeron.', kind: 'specialization', cost: 1, requires: ['art_3'], effect: { skillDamageBonus: 2 } },
  { id: 'art_5', name: 'Outils affûtés', description: '+1 forge effective.', kind: 'specialization', cost: 1, requires: ['art_3'], effect: { attackBonus: 1 } },
  { id: 'art_6', name: 'Fureur du forgeron', description: 'Ultime : frappe dévastatrice.', kind: 'ultimate', cost: 1, requires: ['art_4'], effect: { ultimateUnlock: true } },
];

export const HERO_SKILL_TREES: Record<ClassId, HeroSkillNode[]> = {
  rodeur: RODEUR,
  gardien: GARDIEN,
  sage: SAGE,
  artisan: ARTISAN,
};

export function skillNode(classId: ClassId, nodeId: string): HeroSkillNode | undefined {
  return HERO_SKILL_TREES[classId]?.find((n) => n.id === nodeId);
}

export const ULTIMATE_LABEL: Record<ClassId, string> = {
  rodeur: 'Pluie de flèches',
  gardien: 'Rempart invincible',
  sage: 'Renaissance astrale',
  artisan: 'Fureur du forgeron',
};

export const ULTIMATE_GAUGE_MAX = 100;
export const ULTIMATE_GAUGE_COST = 100;
export const COMBAT_POTION_LIMIT = 3;