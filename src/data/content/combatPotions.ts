export type CombatPotionId = 'potion_heal' | 'potion_focus' | 'potion_guard';

export interface CombatPotionDef {
  id: CombatPotionId;
  name: string;
  description: string;
  craftGold: number;
  craftShards: number;
  healHp?: number;
  concentrationGain?: number;
  guardTurns?: number;
}

export const COMBAT_POTIONS: CombatPotionDef[] = [
  {
    id: 'potion_heal',
    name: 'Potion de soin',
    description: 'Restaure des PV en combat (consomme un tour).',
    craftGold: 6,
    craftShards: 0,
    healHp: 18,
  },
  {
    id: 'potion_focus',
    name: 'Élixir de concentration',
    description: 'Regagne de la concentration ce tour.',
    craftGold: 5,
    craftShards: 0,
    concentrationGain: 2,
  },
  {
    id: 'potion_guard',
    name: 'Tincture de protection',
    description: 'Garde renforcée ce tour (dégâts ennemis atténués, inclut leur riposte).',
    craftGold: 7,
    craftShards: 1,
    guardTurns: 1,
  },
];

export const COMBAT_POTION_BY_ID: Record<CombatPotionId, CombatPotionDef> = Object.fromEntries(
  COMBAT_POTIONS.map((p) => [p.id, p]),
) as Record<CombatPotionId, CombatPotionDef>;

export function potionCraftKey(potionId: CombatPotionId, nonce: string): string {
  return `forge:potion:${potionId}:${nonce}`;
}