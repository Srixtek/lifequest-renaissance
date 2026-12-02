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
import { ELORIA_CAMPAIGN_STAGES, ELORIA_CAMPAIGN_ZONE } from '../data/content/eloriaCampaign';
import { ELORIA_REGIONS } from '../data/content/eloriaCampaign';

export type VisualQaScreenId =
  | 'home'
  | 'character'
  | 'inventory'
  | 'forge'
  | 'combat'
  | 'habits'
  | 'missions'
  | 'chronos'
  | 'skills'
  | 'kingdom'
  | 'campaign'
  | 'bilan';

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
    catalogId: 'eq_cotte_emeraude',
    upgradeLevel: 0,
    craftedAt: '2026-12-01T00:00:00.000Z',
    acquisitionCycleId: 'qa-cycle-2',
    isFavorite: false,
    isProtected: true,
  },
];

const equipmentSlots: EquipmentSlot[] = [
  { slot: 'hand', itemId: 'eq_dague_rustique' },
  { slot: 'body', itemId: 'eq_cotte_emeraude' },
  { slot: 'head', itemId: null },
  { slot: 'trinket', itemId: null },
  { slot: 'feet', itemId: null },
];

const inventory: InventoryItem[] = [
  { id: 'inv1', itemId: 'potion_heal', quantity: 2, acquiredAt: '2026-12-01T00:00:00.000Z' },
  { id: 'inv2', itemId: 'potion_focus', quantity: 1, acquiredAt: '2026-12-01T00:00:00.000Z' },
];

const skillBoard: HeroSkillBoard = {
  classId: 'rodeur',
  level: 4,
  pointsSpent: 2,
  pointsBudget: 8,
  pointsAvailable: 2,
  ultimateUnlocked: false,
  aggregatedEffect: { attackBonus: 1 },
  nodes: [
    {
      id: 'rodeur_precision',
      name: 'Œil de faucon',
      description: 'Précision accrue.',
      kind: 'passive',
      cost: 1,
      state: 'acquired',
      requires: [],
      effect: { attackBonus: 1 },
    },
    {
      id: 'rodeur_volley',
      name: 'Tir précis',
      description: 'Compétence active.',
      kind: 'upgrade',
      cost: 2,
      state: 'available',
      requires: ['rodeur_precision'],
      effect: {},
    },
    {
      id: 'rodeur_ultimate',
      name: 'Barrage',
      description: 'Ultime.',
      kind: 'ultimate',
      cost: 3,
      state: 'locked',
      requires: ['rodeur_volley'],
      effect: {},
    },
  ],
};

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

export function fixtureCombatTurn() {
  const stats = combatStatsFromBonuses(
    { forgeLevel: 2, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 1 },
    classId,
  );
  let combat = createInitialCombat(stats, 'mist_wolf');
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
  const combat = {
    ...base,
    active: false as const,
    heroHp: 42,
    enemyHp: 0,
    outcome: 'victory' as const,
    updatedAt: '2026-12-01T12:30:00.000Z',
    fxSequence: [{ kind: 'outcome_win' as const }],
    log: [...base.log, 'Victoire !'],
  };
  return { combat, stats, classId };
}

export function fixtureHero() {
  const heroStats = buildLiveHeroStats(
    forgedRows.map((f) => ({ catalogId: f.catalogId, upgradeLevel: f.upgradeLevel })),
    { forgeLevel: 2, bastionLevel: 1, rempartsLevel: 0, trainingLevel: 1 },
    classId,
    { attackBonus: 1 },
  );
  return {
    classId,
    pseudo: 'Aventurier·ère QA',
    level: 4,
    inLevelXp: 120,
    goldBalance: 86,
    shards: 3,
    slots: equipmentSlots,
    forged: forgedRows,
    heroStats,
    inv: inventory,
  };
}

export const visualFixtures = {
  forgedRows,
  equipmentSlots,
  inventory,
  skillBoard,
  campaignFixture,
  resaleByCatalog: { eq_dague_rustique: 12, eq_cotte_emeraude: 28 } as Record<string, number>,
};