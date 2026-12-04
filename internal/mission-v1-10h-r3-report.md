---
cursor:
  subagentId: "bc-22e0a0af-9ebf-53fd-a010-73563797954f"
---

# V1-10H-R3 — Equipment & Real RPG Rendering

**Branche :** `v1/10h-eloria-visual-identity`  
**PR :** #76  
**SHA livraison :** `62076244f19a9e9e52628e7d38c0760194b213f7`

## Tableau lots R3-A → R3-G

| Lot | Statut | Résumé |
|-----|--------|--------|
| **R3-A** | Fait | `enemy_sprite_09` régénéré (tuile 17 micro) · extraction zip Kenney auto dans `prepare_eloria_sprites.py` · CombatPanel PV scène = jauge + `current/max` (plus de label chiffre seul) |
| **R3-B** | Fait | `equipmentCatalogArtMap.ts` — 31 IDs → variant + famille explicites · `EquipmentItemArt` inchangé API |
| **R3-C** | Fait | Forge harness `ForgeEquipmentFixturePanel` + scène `BuildingUpgradeCard` · fixtures inventaire corrigées (`eq_cuirasse_rempart`) · paper doll R2 conservé |
| **R3-D** | Fait | Vite `visual-vite/main.tsx` + `vite.visual.config.ts` — composants prod `VisualQaHarness` sans SQLite (`requireProdDb=false`) |
| **R3-E** | Fait | 10 captures H3-01…H3-10 (360/393) via `scripts/visual-r3-capture.mjs` · planche `v1-10h-r3-compositions.png` (composants `BuildingSceneArt` + `RegionCombatBackdropArt`) |
| **R3-F** | Fait | `qa:visual:current` exit 1 si zéro capture `current` · 10 PNG au HEAD dans metadata |
| **R3-G** | Fait | Gates + ce rapport |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest | 1143 pass / 1 skip |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (historiques + H3) |
| `npm run qa:visual:integrity` | OK (SC01/SC05 historical) |
| `npm run qa:visual:current` | OK (10 current) |

## Mapping équipement (31)

Fichier : `src/design-system/art/equipment/equipmentCatalogArtMap.ts` — une entrée par `eq_*` du catalogue forge (arme/armure/charme/casque/botte, variant 0–7).

## Sprite 09

- Source : Kenney Micro tuile `0017` (`prepare_eloria_sprites.py`)
- Manifest : `enemy_sprite_09` · sémantique chauve-souris
- Fichier : `assets/kingdom/prepared/enemy_sprite_09.png`

## Captures R3 (current)

| ID | Écran | Fichier |
|----|-------|---------|
| H3-01 | kingdom | `qa/visual/captures/H3-01-classic-360x800.png` |
| H3-02 | character | `H3-02-classic-360x800.png` |
| H3-03 | inventory | `H3-03-classic-360x800.png` |
| H3-04 | forge | `H3-04-classic-360x800.png` |
| H3-05 | skills | `H3-05-classic-360x800.png` |
| H3-06 | combat loup | `H3-06-classic-360x800.png` |
| H3-07 | combat boss | `H3-07-classic-360x800.png` |
| H3-08 | combat victoire | `H3-08-classic-360x800.png` |
| H3-09 | equipment 31 | `H3-09-classic-360x800.png` |
| H3-10 | planches compos | `H3-10-classic-393x852.png` |

Planche : `assets/art-direction/v1-10h-r3-compositions.png`

## Scripts

- `npm run preview:rpg:vite` / `preview:rpg:vite:build`
- `npm run qa:visual:r3:capture`
- `npm run sprites:prepare` (extrait zips si besoin)

## Limites

- Compositions R2 ImageDraw (`generate_v1_10h_r2_plates.py`) conservées mais R3 prouve le rendu via composants React (H3-10).
- Écrans habits/missions prod DB non recapturés (hors périmètre RPG 10).

## Checklist test manuel

- [ ] `npm run preview:rpg:vite` → kingdom, forge, combat sans erreur console
- [ ] Combat : barres PV `42/80` style sous sprites
- [ ] Inventaire / forge : 31 icônes distinctes par famille
- [ ] `npm run qa:visual:current` vert avec 10 H3
- [ ] `npm run qa:visual:current` rouge si H3 retirés du manifest