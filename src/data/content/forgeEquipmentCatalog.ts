/** Catalogue forge V1-07B — objets permanents craftables, sans revente. */

export type ForgeRarity = 'common' | 'uncommon' | 'rare';
export type ForgeEquipSlot = 'hand' | 'body' | 'trinket';

export interface ForgeEquipmentStats {
  attack?: number;
  hp?: number;
  defense?: number;
  concentration?: number;
}

export interface ForgeEquipmentDef {
  id: string;
  name: string;
  description: string;
  slot: ForgeEquipSlot;
  rarity: ForgeRarity;
  craftGold: number;
  craftShards: number;
  /** Niveau bâtiment forge requis (0–2). */
  minForgeBuilding: number;
  minBastionBuilding: number;
  /** Palier campagne débloqué requis (highest_unlocked). */
  minCampaignStage?: number;
  baseStats: ForgeEquipmentStats;
  /** Coûts or pour améliorations +1, +2, +3. */
  upgradeGold: readonly [number, number, number];
}

export const FORGE_EQUIPMENT_MAX_UPGRADE = 3;

export const FORGE_EQUIPMENT: ForgeEquipmentDef[] = [
  {
    id: 'eq_dague_rustique',
    name: 'Dague rouillée',
    description: 'Première arme forgée — sobre mais fiable.',
    slot: 'hand',
    rarity: 'common',
    craftGold: 8,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { attack: 1 },
    upgradeGold: [5, 8, 12],
  },
  {
    id: 'eq_epee_bastion',
    name: 'Épée du bastion',
    description: 'Lame trempée aux murs du camp.',
    slot: 'hand',
    rarity: 'common',
    craftGold: 12,
    craftShards: 1,
    minForgeBuilding: 0,
    minBastionBuilding: 1,
    baseStats: { attack: 1, hp: 1 },
    upgradeGold: [6, 10, 14],
  },
  {
    id: 'eq_arc_brume',
    name: 'Arc des brumes',
    description: 'Corde silencieuse pour le rôdeur.',
    slot: 'hand',
    rarity: 'uncommon',
    craftGold: 15,
    craftShards: 1,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 15,
    baseStats: { attack: 2 },
    upgradeGold: [10, 18, 25],
  },
  {
    id: 'eq_masse_forge',
    name: 'Masse de la forge',
    description: 'Poids d’enclume — frappe lourde.',
    slot: 'hand',
    rarity: 'uncommon',
    craftGold: 18,
    craftShards: 2,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 25,
    baseStats: { attack: 2, defense: 1 },
    upgradeGold: [12, 20, 28],
  },
  {
    id: 'eq_lance_citadelle',
    name: 'Lance de citadelle',
    description: 'Arme des remparts — allonge et tenue.',
    slot: 'hand',
    rarity: 'rare',
    craftGold: 25,
    craftShards: 3,
    minForgeBuilding: 2,
    minBastionBuilding: 1,
    minCampaignStage: 50,
    baseStats: { attack: 2, hp: 2 },
    upgradeGold: [15, 25, 40],
  },
  {
    id: 'eq_tunique_voyage',
    name: 'Tunique de voyage',
    description: 'Cuir léger pour les premières escarmouches.',
    slot: 'body',
    rarity: 'common',
    craftGold: 8,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { hp: 1 },
    upgradeGold: [5, 8, 12],
  },
  {
    id: 'eq_cuirasse_rempart',
    name: 'Cuirasse des remparts',
    description: 'Plaques rivetées — encaisse mieux.',
    slot: 'body',
    rarity: 'common',
    craftGold: 12,
    craftShards: 1,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { hp: 2, defense: 1 },
    upgradeGold: [6, 10, 14],
  },
  {
    id: 'eq_manteau_brume',
    name: 'Manteau de brume',
    description: 'Tissu huilé — esquive symbolique.',
    slot: 'body',
    rarity: 'uncommon',
    craftGold: 14,
    craftShards: 1,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 20,
    baseStats: { hp: 1, concentration: 1 },
    upgradeGold: [10, 16, 22],
  },
  {
    id: 'eq_plastron_entrainement',
    name: 'Plastron d’entraînement',
    description: 'Renfort des courtes d’armes.',
    slot: 'body',
    rarity: 'uncommon',
    craftGold: 16,
    craftShards: 2,
    minForgeBuilding: 1,
    minBastionBuilding: 1,
    minCampaignStage: 30,
    baseStats: { hp: 3 },
    upgradeGold: [12, 20, 30],
  },
  {
    id: 'eq_gantelet_forge',
    name: 'Gantelet en acier',
    description: 'Poing blindé — rare pièce de forge.',
    slot: 'body',
    rarity: 'rare',
    craftGold: 22,
    craftShards: 2,
    minForgeBuilding: 2,
    minBastionBuilding: 0,
    minCampaignStage: 45,
    baseStats: { hp: 2, defense: 2 },
    upgradeGold: [15, 28, 38],
  },
  {
    id: 'eq_amulette_souffle',
    name: 'Amulette du souffle',
    description: 'Calme la concentration avant le coup.',
    slot: 'trinket',
    rarity: 'common',
    craftGold: 6,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { concentration: 1 },
    upgradeGold: [4, 7, 10],
  },
  {
    id: 'eq_talisman_bastion',
    name: 'Talisman du bastion',
    description: 'Runes gravées sur bois de palissade.',
    slot: 'trinket',
    rarity: 'common',
    craftGold: 10,
    craftShards: 1,
    minForgeBuilding: 0,
    minBastionBuilding: 1,
    baseStats: { hp: 1, concentration: 1 },
    upgradeGold: [6, 9, 14],
  },
  {
    id: 'eq_breloque_or',
    name: 'Breloque d’or mat',
    description: 'Mémoire d’une quête honorée — pas revendable.',
    slot: 'trinket',
    rarity: 'uncommon',
    craftGold: 12,
    craftShards: 2,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 35,
    baseStats: { attack: 1, concentration: 1 },
    upgradeGold: [10, 15, 20],
  },
  {
    id: 'eq_rune_entrainement',
    name: 'Rune d’entraînement',
    description: 'Sceau du maître d’armes.',
    slot: 'trinket',
    rarity: 'uncommon',
    craftGold: 14,
    craftShards: 1,
    minForgeBuilding: 1,
    minBastionBuilding: 1,
    minCampaignStage: 55,
    baseStats: { concentration: 2 },
    upgradeGold: [10, 18, 24],
  },
  {
    id: 'eq_sceau_eloria',
    name: 'Sceau d’Eloria',
    description: 'Relique permanente — somme des protections.',
    slot: 'trinket',
    rarity: 'rare',
    craftGold: 28,
    craftShards: 4,
    minForgeBuilding: 2,
    minBastionBuilding: 2,
    minCampaignStage: 80,
    baseStats: { hp: 2, defense: 1, concentration: 1 },
    upgradeGold: [18, 30, 45],
  },
];

export const FORGE_EQUIPMENT_BY_ID: Record<string, ForgeEquipmentDef> = Object.fromEntries(
  FORGE_EQUIPMENT.map((d) => [d.id, d]),
);

export function isForgeEquipmentId(itemId: string | null): boolean {
  return !!itemId && itemId in FORGE_EQUIPMENT_BY_ID;
}

/** Stats effectives après amélioration (+0 = base, +3 = ×2.5 sur les stats de base). */
export function effectiveForgeStats(def: ForgeEquipmentDef, upgradeLevel: number): ForgeEquipmentStats {
  const mult = 1 + Math.max(0, Math.min(FORGE_EQUIPMENT_MAX_UPGRADE, upgradeLevel)) * 0.5;
  const scale = (n?: number) => (n ? Math.max(0, Math.floor(n * mult)) : 0);
  return {
    attack: scale(def.baseStats.attack) || undefined,
    hp: scale(def.baseStats.hp) || undefined,
    defense: scale(def.baseStats.defense) || undefined,
    concentration: scale(def.baseStats.concentration) || undefined,
  };
}

export function forgeCraftKey(catalogId: string): string {
  return `forge:craft:${catalogId}`;
}

export function forgeUpgradeKey(catalogId: string, level: number): string {
  return `forge:upgrade:${catalogId}:+${level}`;
}

export const FORGE_FILTER_SLOTS = ['all', 'hand', 'body', 'trinket'] as const;
export type ForgeFilterSlot = (typeof FORGE_FILTER_SLOTS)[number];