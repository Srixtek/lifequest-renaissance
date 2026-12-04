#!/usr/bin/env node
/** V1-10H-R4 — empreinte des sources de rendu RPG (pas de SHA git manuel pour valider le visuel). */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Fichiers qui changent le rendu QA (harness + composants prod listés). */
export const VISUAL_RENDER_FINGERPRINT_SOURCES = [
  'src/design-system/art/equipment/EquipmentItemArt.tsx',
  'src/design-system/art/equipment/equipmentFamilyArt.tsx',
  'src/design-system/art/equipment/equipmentCatalogArtMap.ts',
  'src/design-system/art/equipment/CombatPotionArt.tsx',
  'src/design-system/art/BuildingSceneArt.tsx',
  'src/design-system/art/CombatFighterArt.tsx',
  'src/design-system/combatVisualLayout.ts',
  'src/design-system/CombatPanel.tsx',
  'src/design-system/hero/HeroSkillTreeGrid.tsx',
  'src/design-system/hero/HeroInventairePanel.tsx',
  'src/design-system/hero/HeroPersonnagePanel.tsx',
  'src/design-system/hero/HeroPaperDoll.tsx',
  'src/design-system/ForgeEquipmentPanel.tsx',
  'src/design-system/ux/adaptiveGrid.ts',
  'src/design-system/ux/ItemTile.tsx',
  'src/qa/VisualQaHarness.tsx',
  'src/qa/visualFixtures.ts',
];

export function computeVisualRenderFingerprint(rootDir = ROOT) {
  const hash = createHash('sha256');
  const sorted = [...VISUAL_RENDER_FINGERPRINT_SOURCES].sort();
  for (const rel of sorted) {
    const file = path.join(rootDir, rel);
    hash.update(rel);
    hash.update('\0');
    if (!fs.existsSync(file)) {
      throw new Error(`visual-render-fingerprint — fichier manquant: ${rel}`);
    }
    hash.update(fs.readFileSync(file));
    hash.update('\0');
  }
  return hash.digest('hex').slice(0, 16);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const fp = computeVisualRenderFingerprint();
  console.log(fp);
}