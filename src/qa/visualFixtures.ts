/**
 * Fixtures QA V1-09G — jamais importées par la navigation prod ; données statiques uniquement.
 * Étiquettes A–J pour captures et tests.
 */
import {
  applyPlayerAction,
  combatStatsFromBonuses,
  createInitialCombat,
} from '../domain/combat/combatEngine';
import type { ClassId } from '../domain/models/types';
import type { ForgedEquipmentRow } from '../data/db/repositories/forgeEquipmentRepo';
import type { EquipmentSlot, InventoryItem } from '../domain/models/types';
import type { HeroSkillBoard } from '../domain/services/heroSkillService';
import type { getKingdomView } from '../domain/services/kingdomService';
import { buildLiveHeroStats } from '../design-system/hero/heroScreenModel';
import { buildSkillBoard } from '../domain/services/heroSkillService';
import { ELORIA_CAMPAIGN_STAGES, ELORIA_CAMPAIGN_ZONE } from '../data/content/eloriaCampaign';
import { ELORIA_REGIONS } from '../data/content/eloriaCampaign';
import {
  effectiveForgeStats,
  FORGE_EQUIPMENT,
  type ForgeFilterSlot,
} from '../data/content/forgeEquipmentCatalog';
import type { ForgeRecipeView } from '../domain/services/forgeEquipmentService';
import type { EnemyId } from '../data/content/kingdom';

export type VisualQaScreenId =
  | 'home'
  | 'character'
  | 'inventory'
  | 'forge'
  | 'equipment-grid'
  | 'rpg-plates'
  | 'combat'
  | 'combat-boss'
  | 'habits'
  | 'missions'
  | 'chronos'
  | 'skills'
  | 'kingdom'
  | 'campaign'
  | 'bilan'
  | 'bilan-sport'
  | 'bilan-alcool'
  | 'daily-vape'
  | 'daily-alcool'
  | 'daily-sport'
  | 'daily-proches'
  | 'daily-sans-ecran'
  | 'daily-porn'
  | 'daily-divers';

export const VISUAL_QA_VIEWPORTS = [
  { id: 'narrow', width: 320, height: 640, fontScale: 1 },
  { id: 'classic', width: 360, height: 800, fontScale: 1 },
  { id: 'tall', width: 393, height: 852, fontScale: 1.05 },
  { id: 'wide', width: 412, height: 915, fontScale: 1.1 },
] as const;

export const VISUAL_QA_SCREEN_ORDER: { id: VisualQaScreenId; label: string; fixture: string }[] = [
  { id: 'home', label: 'Accueil', fixture: 'A' },
  { id: 'inventory', label: 'Inventaire', fixture: 'B' },
  { id: 'character', label: 'Personnage', fixture: 'C' },
  { id: 'forge', label: 'Forge', fixture: 'D' },
  { id: 'combat', label: 'Combat', fixture: 'E' },
  { id: 'habits', label: 'Habitudes', fixture: 'F' },
  { id: 'missions', label: 'Missions', fixture: 'G' },
  { id: 'chronos', label: 'Chronos', fixture: 'H' },
  { id: 'skills', label: 'Compétences', fixture: 'I' },
  { id: 'kingdom', label: 'Royaume', fixture: 'J1' },
  { id: 'campaign', label: 'Campagne', fixture: 'J2' },
  { id: 'bilan', label: 'Bilan', fixture: 'J3' },
];

type CampaignView = NonNullable<Awaited<ReturnType<typeof getKingdomView>>['campaign']>;

export const VISUAL_QA_CLASS_IDS: ClassId[] = ['rodeur', 'gardien', 'sage', 'artisan'];

const classId: ClassId = 'rodeur';

const forgedRows: ForgedEquipmentRow[] = [
  {
    catalogId: 'eq_dague_rustique',
    upgradeLevel: 1,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-1',
    isFavorite: true,
    isProtected: false,
  },
  {
    catalogId: 'eq_cuirasse_rempart',
    upgradeLevel: 0,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-2',
    isFavorite: false,
    isProtected: true,
  },
  {
    catalogId: 'eq_arc_brume',
    upgradeLevel: 2,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-3',
    isFavorite: false,
    isProtected: false,
  },
  {
    catalogId: 'eq_amulette_souffle',
    upgradeLevel: 0,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-4',
    isFavorite: true,
    isProtected: false,
  },
  {
    catalogId: 'eq_bottes_voyage',
    upgradeLevel: 1,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-5',
    isFavorite: false,
    isProtected: false,
  },
  {
    catalogId: 'eq_heaume_bastion',
    upgradeLevel: 0,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-6',
    isFavorite: false,
    isProtected: false,
  },
];

const equipmentSlots: EquipmentSlot[] = [
  { slot: 'hand', itemId: 'eq_dague_rustique' },
  { slot: 'body', itemId: 'eq_cuirasse_rempart' },
  { slot: 'head', itemId: null },
  { slot: 'trinket', itemId: null },
  { slot: 'feet', itemId: null },
];

const inventory: InventoryItem[] = [
  { id: 'inv1', itemId: 'potion_heal', quantity: 2, acquiredAt: '2026-12-01T00:00:00.000Z' },
  { id: 'inv2', itemId: 'potion_focus', quantity: 1, acquiredAt: '2026-12-01T00:00:00.000Z' },
];

/** Arbre canonique : six nœuds depuis heroSkillTree / buildSkillBoard. */
const skillBoard: HeroSkillBoard = buildSkillBoard('rodeur', 6, ['rod_1', 'rod_2']);

export function fixtureSkillBoard(forClass: ClassId = 'rodeur'): HeroSkillBoard {
  const unlocked =
    forClass === 'rodeur'
      ? ['rod_1', 'rod_2']
      : forClass === 'gardien'
        ? ['gar_1', 'gar_2']
        : forClass === 'sage'
          ? ['sag_1', 'sag_2']
          : ['art_1', 'art_2'];
  return buildSkillBoard(forClass, 6, unlocked);
}

const campaignFixture: CampaignView = {
  zoneName: 'Forêt brumeuse',
  legacyZoneName: ELORIA_CAMPAIGN_ZONE,
  regions: ELORIA_REGIONS.slice(0, 2).map((r) => ({
    id: r.id,
    name: r.name,
    stageStart: r.stageNumberStart,
    stageEnd: r.stageNumberStart + 9,
    unlocked: true,
    cleared: false,
  })),
  stages: ELORIA_CAMPAIGN_STAGES.slice(0, 4).map((s, i) => ({
    stageId: s.id,
    number: s.number,
    name: s.name,
    description: s.description,
    enemyId: s.enemyId,
    difficulty: s.difficulty,
    status: i === 0 ? 'cleared' : i === 1 ? 'unlocked' : 'locked',
    stats: { wins: i === 0 ? 1 : 0, defeats: 0 },
    firstWinGold: s.firstWinGold,
    isBoss: s.number % 10 === 0,
  })),
  highestUnlocked: 2,
  clearedStageCount: 1,
  hasCampaignTrophy: true,
  activeStageId: null,
  canResumeCampaign: false,
};

export function fixtureCombatTurn(enemy: EnemyId = 'mist_wolf') {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 2, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 1 },
    classId,
  );
  let combat = createInitialCombat(stats, enemy);
  combat = applyPlayerAction(combat, 'attack', stats);
  const panelCombat = {
    ...combat,
    active: true,
    updatedAt: '2026-12-01T12:00:00.000Z',
  };
  return { combat: panelCombat, stats, classId };
}

export function fixtureCombatOutcome() {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 1, bastionLevel: 2, rempartsLevel: 1, trainingLevel: 0 },
    classId,
  );
  const base = createInitialCombat(stats, 'thorn_guardian');
  const heroHp = Math.max(18, Math.round(base.heroHpMax * 0.58));
  const combat = {
    ...base,
    active: false as const,
    heroHp,
    heroHpMax: base.heroHpMax,
    enemyHp: 0,
    enemyHpMax: base.enemyHpMax,
    outcome: 'victory' as const,
    updatedAt: '2026-12-01T12:30:00.000Z',
    fxSequence: [{ kind: 'outcome_win' as const }],
    log: [...base.log, 'Épineux tombe. Victoire !', 'Palier de campagne marqué — progression enregistrée.'],
  };
  return { combat, stats, classId };
}

export function fixtureHero(forClass: ClassId = classId) {
  const board = fixtureSkillBoard(forClass);
  const heroStats = buildLiveHeroStats(
    forgedRows.map((f) => ({ catalogId: f.catalogId, upgradeLevel: f.upgradeLevel })),
    { forgeLevel: 2, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 1 },
    forClass,
    board.aggregatedEffect,
  );
  return {
    classId: forClass,
    pseudo: 'Aventurier·ère QA',
    level: 6,
    inLevelXp: 42,
    goldBalance: 86,
    shards: 3,
    slots: equipmentSlots,
    forged: forgedRows,
    heroStats,
    inv: inventory,
  };
}

export function fixtureForgeDashboard(filter: ForgeFilterSlot = 'all') {
  const owned = new Map(forgedRows.map((f) => [f.catalogId, f]));
  const recipes: ForgeRecipeView[] = FORGE_EQUIPMENT.filter((d) => filter === 'all' || d.slot === filter).map(
    (def) => {
      const row = owned.get(def.id);
      const upgradeLevel = row?.upgradeLevel ?? 0;
      const eff = effectiveForgeStats(def, upgradeLevel);
      const statsParts: string[] = [];
      if (eff.attack) statsParts.push(`+${eff.attack} attaque`);
      if (eff.hp) statsParts.push(`+${eff.hp} PV`);
      if (eff.defense) statsParts.push(`+${eff.defense} défense`);
      if (eff.concentration) statsParts.push(`+${eff.concentration} concentration`);
      const prereq: string[] = [];
      if (def.minForgeBuilding > 0) prereq.push(`Forge niv. ${def.minForgeBuilding}`);
      if (def.minBastionBuilding > 0) prereq.push(`Bastion niv. ${def.minBastionBuilding}`);
      if (def.minCampaignStage) prereq.push(`Campagne palier ${def.minCampaignStage}`);
      return {
        catalogId: def.id,
        name: def.name,
        slot: def.slot,
        rarity: def.rarity,
        craftGold: def.craftGold,
        craftShards: def.craftShards,
        minForgeBuilding: def.minForgeBuilding,
        minBastionBuilding: def.minBastionBuilding,
        owned: !!row,
        upgradeLevel,
        canCraft: true,
        canUpgrade: !!row && upgradeLevel < 3,
        nextUpgradeCost: row && upgradeLevel < 3 ? def.upgradeGold[upgradeLevel] ?? null : null,
        statsPreview: statsParts.join(' · ') || '—',
        prerequisiteText: prereq.length ? prereq.join(' · ') : 'Aucun',
        acquisitionCycleId: row?.acquisitionCycleId,
      };
    },
  );
  return {
    gold: 240,
    shards: 5,
    forgeLv: 2,
    bastionLv: 1,
    recipes,
  };
}

export const visualFixtures = {
  forgedRows,
  equipmentSlots,
  inventory,
  skillBoard,
  campaignFixture,
  resaleByCatalog: { eq_dague_rustique: 12, eq_cuirasse_rempart: 28 } as Record<string, number>,
};