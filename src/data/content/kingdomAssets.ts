import type { ClassId } from '../../domain/models/types';
import type { ImageSourcePropType } from 'react-native';
import type { EnemyId } from './kingdom';

/** Kenney CC0 sprites embarqués — voir docs/art-assets-v1-08d.md */
export const KENNEY = {
  terrainGrass: require('../../../assets/kingdom/kenney/terrain_grass.png'),
  terrainPath: require('../../../assets/kingdom/kenney/terrain_path.png'),
  terrainTree: require('../../../assets/kingdom/kenney/terrain_tree.png'),
  buildingCamp: require('../../../assets/kingdom/kenney/building_camp.png'),
  buildingWall: require('../../../assets/kingdom/kenney/building_wall.png'),
  buildingTowerRestored: require('../../../assets/kingdom/kenney/building_tower_restored.png'),
  buildingTowerRuins: require('../../../assets/kingdom/kenney/building_tower_ruins.png'),
  buildingGate: require('../../../assets/kingdom/kenney/building_gate.png'),
  forgeAnvil: require('../../../assets/kingdom/kenney/forge_anvil.png'),
  arenaFloor: require('../../../assets/kingdom/kenney/arena_floor.png'),
  combatBackdrop: require('../../../assets/kingdom/kenney/combat_backdrop.png'),
  heroRanger: require('../../../assets/kingdom/kenney/hero_ranger.png'),
  heroGuardian: require('../../../assets/kingdom/kenney/hero_guardian.png'),
  heroSage: require('../../../assets/kingdom/kenney/hero_sage.png'),
  heroArtisan: require('../../../assets/kingdom/kenney/hero_artisan.png'),
  enemyThorn: require('../../../assets/kingdom/kenney/enemy_thorn_guardian.png'),
  enemyWolf: require('../../../assets/kingdom/kenney/enemy_mist_wolf.png'),
  enemySprite01: require('../../../assets/kingdom/kenney/enemy_sprite_01.png'),
  enemySprite02: require('../../../assets/kingdom/kenney/enemy_sprite_02.png'),
  enemySprite03: require('../../../assets/kingdom/kenney/enemy_sprite_03.png'),
  enemySprite04: require('../../../assets/kingdom/kenney/enemy_sprite_04.png'),
  enemySprite05: require('../../../assets/kingdom/kenney/enemy_sprite_05.png'),
  enemySprite06: require('../../../assets/kingdom/kenney/enemy_sprite_06.png'),
  enemySprite07: require('../../../assets/kingdom/kenney/enemy_sprite_07.png'),
  enemySprite08: require('../../../assets/kingdom/kenney/enemy_sprite_08.png'),
  enemyBossSprite: require('../../../assets/kingdom/kenney/enemy_boss_sprite.png'),
  potionIcon: require('../../../assets/kingdom/kenney/potion_icon.png'),
  trophyIcon: require('../../../assets/kingdom/kenney/trophy_icon.png'),
  forgeFlameIcon: require('../../../assets/kingdom/kenney/forge_flame_icon.png'),
} as const;

/** Créatures campagne — sprites Kenney (silhouettes, pas d’armes comme ennemis). */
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
  forest_ancientbramble: KENNEY.enemySprite01,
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

export function enemySprite(enemyId: EnemyId): ImageSourcePropType {
  const mapped = ENEMY_SPRITE_BY_ID[enemyId];
  if (mapped) return mapped;
  if (enemyId.includes('sovereign') || enemyId.includes('boss') || enemyId.endsWith('_10')) {
    return KENNEY.enemyBossSprite;
  }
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