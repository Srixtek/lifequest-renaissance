/** Catalogue forge V1-07B — objets permanents craftables, sans revente. */

export type ForgeRarity = 'common' | 'uncommon' | 'rare';
export type ForgeEquipSlot = 'hand' | 'body' | 'trinket' | 'head' | 'feet';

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
  /** Or à la revente (0 = non revendable). Si omis, dérivé de la rareté. */
  resaleGold?: number;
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
    resaleGold: 0,
  },
  {
    id: 'eq_capuche_voyage',
    name: 'Capuche de voyage',
    description: 'Toile épaisse — abrite du vent des landes.',
    slot: 'head',
    rarity: 'common',
    craftGold: 6,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { defense: 1 },
    upgradeGold: [4, 7, 10],
  },
  {
    id: 'eq_bandeau_sage',
    name: 'Bandeau du veilleur',
    description: 'Bande de lin — focalise l\'attention.',
    slot: 'head',
    rarity: 'common',
    craftGold: 7,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { concentration: 1 },
    upgradeGold: [5, 8, 11],
  },
  {
    id: 'eq_chaperon_rodeur',
    name: 'Chaperon des sentiers',
    description: 'Capuche à pointe — ombre discrète.',
    slot: 'head',
    rarity: 'common',
    craftGold: 8,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { concentration: 1, defense: 1 },
    upgradeGold: [5, 9, 12],
  },
  {
    id: 'eq_heaume_bastion',
    name: 'Heaume du bastion',
    description: 'Casque riveté des remparts.',
    slot: 'head',
    rarity: 'common',
    craftGold: 10,
    craftShards: 1,
    minForgeBuilding: 0,
    minBastionBuilding: 1,
    baseStats: { hp: 1, defense: 1 },
    upgradeGold: [6, 10, 14],
  },
  {
    id: 'eq_casque_forge',
    name: 'Casque de forge',
    description: 'Visière noircie par les braises.',
    slot: 'head',
    rarity: 'uncommon',
    craftGold: 14,
    craftShards: 1,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 18,
    baseStats: { defense: 2 },
    upgradeGold: [10, 16, 22],
  },
  {
    id: 'eq_couronne_brume',
    name: 'Couronne de brume',
    description: 'Filigrane d\'argent — mémoire des brumes.',
    slot: 'head',
    rarity: 'uncommon',
    craftGold: 16,
    craftShards: 2,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 28,
    baseStats: { concentration: 2 },
    upgradeGold: [12, 18, 24],
  },
  {
    id: 'eq_visor_citadelle',
    name: 'Visière de citadelle',
    description: 'Lame de métal forgé pour le siège.',
    slot: 'head',
    rarity: 'rare',
    craftGold: 22,
    craftShards: 3,
    minForgeBuilding: 2,
    minBastionBuilding: 1,
    minCampaignStage: 55,
    baseStats: { hp: 2, defense: 2 },
    upgradeGold: [15, 28, 38],
    resaleGold: 0,
  },
  {
    id: 'eq_diademe_eloria',
    name: 'Diadème d\'Eloria',
    description: 'Gemme sombre — sceau des cents épreuves.',
    slot: 'head',
    rarity: 'rare',
    craftGold: 26,
    craftShards: 4,
    minForgeBuilding: 2,
    minBastionBuilding: 2,
    minCampaignStage: 85,
    baseStats: { concentration: 2, defense: 1 },
    upgradeGold: [18, 30, 42],
    resaleGold: 0,
  },
  {
    id: 'eq_bottes_voyage',
    name: 'Bottes de voyage',
    description: 'Cuir souple — longues marches.',
    slot: 'feet',
    rarity: 'common',
    craftGold: 6,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { hp: 1 },
    upgradeGold: [4, 7, 10],
  },
  {
    id: 'eq_souliers_brume',
    name: 'Souliers des brumes',
    description: 'Semelle feutrée — pas silencieux.',
    slot: 'feet',
    rarity: 'common',
    craftGold: 7,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { attack: 1 },
    upgradeGold: [5, 8, 11],
  },
  {
    id: 'eq_greves_rempart',
    name: 'Grèves des remparts',
    description: 'Tibia renforcé pour la garde.',
    slot: 'feet',
    rarity: 'common',
    craftGold: 10,
    craftShards: 1,
    minForgeBuilding: 0,
    minBastionBuilding: 1,
    baseStats: { defense: 1 },
    upgradeGold: [6, 10, 14],
  },
  {
    id: 'eq_mocassins_rodeur',
    name: 'Mocassins du rôdeur',
    description: 'Cuivre et cuir — foulée légère.',
    slot: 'feet',
    rarity: 'common',
    craftGold: 8,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { attack: 1, concentration: 1 },
    upgradeGold: [5, 9, 12],
  },
  {
    id: 'eq_sandales_sage',
    name: 'Sandales du sage',
    description: 'Lanières tressées — ancrage calme.',
    slot: 'feet',
    rarity: 'common',
    craftGold: 7,
    craftShards: 0,
    minForgeBuilding: 0,
    minBastionBuilding: 0,
    baseStats: { concentration: 1 },
    upgradeGold: [5, 8, 11],
  },
  {
    id: 'eq_bottes_forge',
    name: 'Bottes de forge',
    description: 'Plaques lourdes — tenue au choc.',
    slot: 'feet',
    rarity: 'uncommon',
    craftGold: 14,
    craftShards: 1,
    minForgeBuilding: 1,
    minBastionBuilding: 0,
    minCampaignStage: 22,
    baseStats: { hp: 2, defense: 1 },
    upgradeGold: [10, 16, 22],
  },
  {
    id: 'eq_sabots_citadelle',
    name: 'Solerets de citadelle',
    description: 'Fers martelés pour l\'assaut.',
    slot: 'feet',
    rarity: 'uncommon',
    craftGold: 16,
    craftShards: 2,
    minForgeBuilding: 1,
    minBastionBuilding: 1,
    minCampaignStage: 35,
    baseStats: { attack: 1, hp: 2 },
    upgradeGold: [12, 18, 26],
  },
  {
    id: 'eq_ecailles_eloria',
    name: 'Écailles d\'Eloria',
    description: 'Jambières runiques — marche des vainqueurs.',
    slot: 'feet',
    rarity: 'rare',
    craftGold: 24,
    craftShards: 3,
    minForgeBuilding: 2,
    minBastionBuilding: 1,
    minCampaignStage: 75,
    baseStats: { hp: 2, attack: 1, defense: 1 },
    upgradeGold: [16, 28, 40],
    resaleGold: 0,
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

/** Clé ledger par cycle d'acquisition (permet re-forge après revente). */
export function forgeCraftKey(acquisitionCycleId: string): string {
  return `forge:craft:${acquisitionCycleId}`;
}

export function forgeCraftKeyLegacy(catalogId: string): string {
  return `forge:craft:${catalogId}`;
}

export function forgeUpgradeKey(acquisitionCycleId: string, level: number): string {
  return `forge:upgrade:${acquisitionCycleId}:+${level}`;
}

export function forgeUpgradeKeyLegacy(catalogId: string, level: number): string {
  return `forge:upgrade:${catalogId}:+${level}`;
}

export function forgeSellKey(acquisitionCycleId: string): string {
  return `forge:sell:${acquisitionCycleId}`;
}

/** Estimation statique (UI hors DB) — privilégier forgeResaleGoldForRow côté service. */
export function forgeResaleGold(def: ForgeEquipmentDef, upgradeLevel = 0): number {
  if (def.resaleGold != null) return def.resaleGold;
  if (def.rarity === 'rare') return 0;
  let invested = def.craftGold;
  for (let i = 0; i < Math.min(upgradeLevel, def.upgradeGold.length); i += 1) {
    invested += def.upgradeGold[i] ?? 0;
  }
  return Math.max(1, Math.floor(invested * 0.5));
}

export const FORGE_RARITY_LABELS: Record<ForgeRarity, string> = {
  common: 'Commun',
  uncommon: 'Peu commun',
  rare: 'Rare',
};

export const EQUIP_SLOT_LABELS: Record<ForgeEquipSlot, string> = {
  hand: 'Arme',
  body: 'Armure',
  trinket: 'Charme',
  head: 'Tête',
  feet: 'Pieds',
};

export const FORGE_FILTER_SLOTS = ['all', 'hand', 'body', 'trinket', 'head', 'feet'] as const;
export type ForgeFilterSlot = (typeof FORGE_FILTER_SLOTS)[number];