/**
 * Registre des assets visuels Eloria (procédural SVG / Kenney) — V1-08B.
 * Référencer ici toute illustration ou pack sous licence documenté dans docs/graphic-assets-licenses.md.
 */
export const ELORIA_ASSET_REGISTRY = {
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
    portrait: 'design-system/art/HeroPortraitArt.tsx',
    equipment: 'design-system/art/equipment/*',
    paperDoll: 'design-system/hero/HeroPaperDoll.tsx',
    skillTree: 'data/content/heroSkillTree.ts',
    potions: 'data/content/combatPotions.ts',
  },
  buildings: {
    levels: 'BastionSceneArt ForgeMark / CampMark / ArenaMark — 3 paliers visuels par bâtiment',
  },
  campaign: {
    regions: 'eloriaHundredTrials.ELORIA_REGIONS (10 régions)',
    trophies: 'items.ts REGIONAL sovereign trophies + citadel sigil',
  },
} as const;