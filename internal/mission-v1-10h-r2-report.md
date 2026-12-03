---
cursor:
  subagentId: "bc-d8172b7b-0c48-5750-b11e-60e1fb5ac4eb"
---

# V1-10H-R2 — RPG Visual Integration

**Branche :** `v1/10h-eloria-visual-identity`  
**PR :** #76  
**SHA livraison :** `0468163349ec1512390e8e47056b9b2565305713`

## Tableau lots R2-A → R2-G

| Lot | Statut | Résumé |
|-----|--------|--------|
| **R2-A** | Fait | `BuildingSceneArt` (4 bâtiments × 3 niveaux, SVG + Kenney) → `KingdomZoneGrid` (grille 2×2, badge 0/2–2/2, progression) + `BuildingUpgradeCard` (illustration hero, flash après upgrade) |
| **R2-B** | Fait | `RegionCombatBackdropArt` + `regionBackdropScenes.tsx` — 10 régions composées (relief, sol, décor) |
| **R2-C** | Fait | `CombatFighterArt` ombre + variantes boss SVG ; taille combattants (`combatVisualLayout` jusqu’à 96 dp) ; `kingdomAssets` 9e slot `enemy_sprite_09` + `foe_09` |
| **R2-D** | Fait | `HeroPortraitArt` accents classe (arc, bouclier, bâton, outil) ; `HeroPaperDoll` icônes emplacements vides |
| **R2-E** | Partiel | `EquipmentItemArt` inchangé côté SVG détaillé (déjà 31 variantes) ; forge hérite scène via `BuildingUpgradeCard` |
| **R2-F** | Fait | `skillTreeGridMetrics` + connecteur ultime aligné sous nœud 4 ; icônes sémantiques (plus château/campagne génériques) |
| **R2-G** | Partiel | Planches `v1-10h-r2-buildings.png` + `v1-10h-r2-regions.png` ; pas de recapture Playwright SQLite (harness bloqué) |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest full | 1137 pass / 1 skip |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK |
| `npm run qa:visual:integrity` | OK (4× SC01/SC05 historical) |
| `npm run qa:visual:current` | OK (aucune capture non-historique) |

## Fichiers modifiés / créés

- `src/design-system/art/BuildingSceneArt.tsx`
- `src/design-system/art/regionBackdropScenes.tsx`
- `src/design-system/art/RegionCombatBackdropArt.tsx`
- `src/design-system/art/CombatFighterArt.tsx`
- `src/design-system/art/HeroPortraitArt.tsx`
- `src/design-system/KingdomZoneGrid.tsx`
- `src/design-system/kingdom/BuildingUpgradeCard.tsx`
- `src/design-system/hero/HeroSkillTreeGrid.tsx`
- `src/design-system/hero/skillTreeGridMetrics.ts`
- `src/design-system/hero/HeroPaperDoll.tsx`
- `src/design-system/combatVisualLayout.ts`
- `src/data/content/kingdomAssets.ts`
- `scripts/prepare_eloria_sprites.py`
- `scripts/generate_v1_10h_r2_plates.py`
- `scripts/qa-visual-integrity.mjs`, `scripts/qa-visual-current.mjs`
- `package.json` (scripts QA R2)
- `assets/kingdom/prepared/enemy_sprite_09.png`
- `assets/art-direction/v1-10h-r2-buildings.png`, `v1-10h-r2-regions.png`
- Tests : `v1-10hEloriaVisualIdentity.test.ts`, `eloriaVisualGeometry.test.ts`

## Captures / planches

- Planches compositions (non simulacre full-app) :  
  - `/agent/repos/lifequest-renaissance/assets/art-direction/v1-10h-r2-buildings.png`  
  - `/agent/repos/lifequest-renaissance/assets/art-direction/v1-10h-r2-regions.png`
- Captures QA historiques inchangées (`qa/visual/captures/*`) — pipeline SQLite web non rejoué.

## Limites honnêtes

- Équipements : silhouettes SVG paramétriques conservées ; pas de réalignement pixel-perfect sur planche R1 equipment.
- Preview RN/Vite isolé non livré ; dépendance `prepare_eloria_sprites` complète indisponible sur VM (chars extract manquant) — `enemy_sprite_09` généré depuis zip micro.
- Campagne carte : miniature bastion sur bandeau campagne, pas de fond régional dédié sur cette carte.
- SC01/SC05 : toujours `historical` ; `qa:visual:current` sans PNG « current » au HEAD.

## Checklist test manuel

- [ ] Royaume : 4 cartes avec illustration + niveau x/2 + barre
- [ ] Bastion/forge/remparts/training : grande scène + upgrade → flash bref
- [ ] Combat forêt / dunes : décor ≠ simple dégradé
- [ ] Loup + boss : ombre au sol, halo boss variant
- [ ] Héros : 4 classes avec accent visible au portrait
- [ ] Arbre compétences : ultime sous branche gauche (nœud 4)
- [ ] `dune_foe_09` : sprite distinct du slot 8