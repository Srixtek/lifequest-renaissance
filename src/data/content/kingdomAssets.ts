import type { ClassId } from '../../domain/models/types';
import type { ImageSourcePropType } from 'react-native';
import type { EnemyId } from './kingdom';

/**
 * Sprites Eloria — versions préparées V1-10H (nearest-neighbor, voir scripts/prepare_eloria_sprites.py).
 * Originaux 16×16 conservés sous `assets/kingdom/kenney/`.
 */
export const KENNEY = {
  terrainGrass: require('../../../assets/kingdom/prepared/terrain_grass.png'),
  terrainPath: require('../../../assets/kingdom/prepared/terrain_path.png'),
  terrainTree: require('../../../assets/kingdom/prepared/terrain_tree.png'),
  buildingCamp: require('../../../assets/kingdom/prepared/building_camp.png'),
  buildingWall: require('../../../assets/kingdom/prepared/building_wall.png'),
  buildingTowerRestored: require('../../../assets/kingdom/prepared/building_tower_restored.png'),
  buildingTowerRuins: require('../../../assets/kingdom/prepared/building_tower_ruins.png'),
  buildingGate: require('../../../assets/kingdom/prepared/building_gate.png'),
  forgeAnvil: require('../../../assets/kingdom/prepared/forge_anvil.png'),
  arenaFloor: require('../../../assets/kingdom/prepared/arena_floor.png'),
  combatBackdrop: require('../../../assets/kingdom/prepared/combat_backdrop.png'),
  heroRanger: require('../../../assets/kingdom/prepared/hero_ranger.png'),
  heroGuardian: require('../../../assets/kingdom/prepared/hero_guardian.png'),
  heroSage: require('../../../assets/kingdom/prepared/hero_sage.png'),
  heroArtisan: require('../../../assets/kingdom/prepared/hero_artisan.png'),
  enemyThorn: require('../../../assets/kingdom/prepared/enemy_thorn_guardian.png'),
  enemyWolf: require('../../../assets/kingdom/prepared/enemy_mist_wolf.png'),
  enemySprite01: require('../../../assets/kingdom/prepared/enemy_sprite_01.png'),
  enemySprite02: require('../../../assets/kingdom/prepared/enemy_sprite_02.png'),
  enemySprite03: require('../../../assets/kingdom/prepared/enemy_sprite_03.png'),
  enemySprite04: require('../../../assets/kingdom/prepared/enemy_sprite_04.png'),
  enemySprite05: require('../../../assets/kingdom/prepared/enemy_sprite_05.png'),
  enemySprite06: require('../../../assets/kingdom/prepared/enemy_sprite_06.png'),
  enemySprite07: require('../../../assets/kingdom/prepared/enemy_sprite_07.png'),
  enemySprite08: require('../../../assets/kingdom/prepared/enemy_sprite_08.png'),
  enemySprite09: require('../../../assets/kingdom/prepared/enemy_sprite_09.png'),
  enemyBossSprite: require('../../../assets/kingdom/prepared/enemy_boss_sprite.png'),
  potionIcon: require('../../../assets/kingdom/prepared/potion_icon.png'),
  trophyIcon: require('../../../assets/kingdom/prepared/trophy_icon.png'),
  forgeFlameIcon: require('../../../assets/kingdom/prepared/forge_flame_icon.png'),
} as const;

/** Slots créatures (9 paliers ordinaires + boss) — indices micro Kenney documentés dans sprite-manifest.json. */
const CAMPAIGN_FOE_SPRITES: readonly ImageSourcePropType[] = [
  KENNEY.enemySprite01,
  KENNEY.enemySprite02,
  KENNEY.enemySprite03,
  KENNEY.enemySprite04,
  KENNEY.enemySprite05,
  KENNEY.enemySprite06,
  KENNEY.enemySprite07,
  KENNEY.enemySprite08,
  KENNEY.enemySprite09,
] as const;

/** Créatures campagne — forêt (région 1) + aliases arène. */
const ENEMY_SPRITE_BY_ID: Record<string, ImageSourcePropType> = {
  mist_wolf: KENNEY.enemyWolf,
  thorn_guardian: KENNEY.enemyThorn,
  forest_mossling: KENNEY.enemySprite01,
  forest_thornscout: KENNEY.enemySprite02,
  forest_mistwisp: KENNEY.enemySprite03,
  forest_barkguard: KENNEY.enemySprite04,
  forest_howler: KENNEY.enemySprite05,
  forest_rootbinder: KENNEY.enemySprite06,
  forest_gloomstalker: KENNEY.enemySprite07,
  forest_fogwarden: KENNEY.enemySprite08,
  forest_ancientbramble: KENNEY.enemySprite09,
  forest_mist_sovereign: KENNEY.enemyBossSprite,
};

export function heroSprite(classId: ClassId): ImageSourcePropType {
  switch (classId) {
    case 'rodeur':
      return KENNEY.heroRanger;
    case 'gardien':
      return KENNEY.heroGuardian;
    case 'sage':
      return KENNEY.heroSage;
    case 'artisan':
      return KENNEY.heroArtisan;
    default:
      return KENNEY.heroRanger;
  }
}

function spriteForRegionalFoe(enemyId: string): ImageSourcePropType | null {
  const m = /^[a-z]+_foe_(\d{2})$/.exec(enemyId);
  if (!m) return null;
  const step = Number(m[1]);
  if (step < 1 || step > CAMPAIGN_FOE_SPRITES.length) return null;
  return CAMPAIGN_FOE_SPRITES[step - 1]!;
}

/** 100 paliers : forêt explicite + régions 2–10 par slot palier (foe_01…09) ; boss = sprite boss. */
export function enemySprite(enemyId: EnemyId): ImageSourcePropType {
  const mapped = ENEMY_SPRITE_BY_ID[enemyId];
  if (mapped) return mapped;
  const regional = spriteForRegionalFoe(enemyId);
  if (regional) return regional;
  if (enemyId.includes('sovereign') || enemyId.includes('boss') || enemyId.endsWith('_10')) {
    return KENNEY.enemyBossSprite;
  }
  if (enemyId === 'mist_wolf') return KENNEY.enemyWolf;
  return KENNEY.enemyThorn;
}

export const QUEST_EMBLEM: Record<string, ImageSourcePropType> = {
  first_confirm: KENNEY.buildingCamp,
  breathe_once: KENNEY.heroSage,
  time_tamed: KENNEY.terrainPath,
  explore_grove: KENNEY.terrainTree,
};

export const SCREEN_ASSET_MAP = {
  kingdom: {
    bastion: 'BastionSceneArt (+ Kenney terrain icons secondaires)',
    combat: 'CombatArenaArt / RegionCombatBackdropArt',
    fighters: 'CombatFighterArt → KENNEY hero_*/enemy_*',
  },
  hero: {
    portrait: 'HeroPortraitArt → heroSprite (108dp)',
    paperDoll: 'HeroPaperDoll + EquipmentItemArt SVG',
  },
  forge: {
    potions: 'Kenney potion_icon + alchimie forge',
    equipment: 'EquipmentItemArt SVG (31 pièces)',
  },
  settings: {
    themes: 'ThemeAppearanceSection (6 palettes)',
    feedback: 'FeedbackPrefsSection',
  },
} as const;