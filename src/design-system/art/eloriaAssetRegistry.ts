/**
 * Registre des assets visuels Eloria — Kenney CC0, Lucide ISC, game-icons CC BY 3.0, SVG maison.
 * Licences : docs/art-assets-v1-08d.md, docs/graphic-assets-licenses.md
 */
export const ELORIA_ASSET_REGISTRY = {
  iconsV10b: {
    registry: 'design-system/gameIconRegistry.ts',
    component: 'design-system/GameIcon.tsx',
    lucide: 'lucide-react-native',
    gameIcons: 'assets/game-icons/',
    kenney: 'data/content/kingdomAssets.ts',
  },
  kingdom: {
    bastionScene: 'design-system/art/BastionSceneArt.tsx',
    kingdomLayout: 'design-system/kingdomSceneLayout.ts',
    regionPath: 'design-system/art/CampaignRegionPathArt.tsx',
  },
  combat: {
    arena: 'design-system/art/CombatArenaArt.tsx',
    regionBackdrop: 'design-system/art/RegionCombatBackdropArt.tsx',
    fighters: 'design-system/art/CombatFighterArt.tsx',
  },
  hero: {
    portrait: 'design-system/art/HeroPortraitArt.tsx → kingdomAssets.heroSprite',
    equipment: 'design-system/art/equipment/*',
    paperDoll: 'design-system/hero/HeroPaperDoll.tsx',
    skillTree: 'data/content/heroSkillTree.ts',
    potions: 'data/content/combatPotions.ts + Kenney potion_icon',
  },
  audio: {
    sfx: 'assets/sfx (Kenney CC0) + eloriaFeedback.ts',
    prefs: 'FeedbackPrefsSection + settings keys fx_*',
  },
  kenneyBitmaps: 'assets/kingdom/kenney/*',
  buildings: {
    levels: 'BastionSceneArt ForgeMark / CampMark / ArenaMark — 3 paliers visuels par bâtiment',
  },
  campaign: {
    regions: 'eloriaHundredTrials.ELORIA_REGIONS (10 régions)',
    trophies: 'items.ts REGIONAL sovereign trophies + citadel sigil',
  },
} as const;