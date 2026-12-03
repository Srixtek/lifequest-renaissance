# Art assets V1-10H — Eloria (identité visuelle RPG)

## Pipeline de préparation (H01)

| Étape | Script / composant |
|-------|-------------------|
| Découpe + upscale nearest-neighbor | `scripts/prepare_eloria_sprites.py` |
| Manifest (bbox, licence, source) | `assets/kingdom/prepared/sprite-manifest.json` |
| Rendu in-app (sans scale flou) | `src/design-system/art/KenneySpriteImage.tsx` |
| Planche contact (images réelles) | `scripts/generate_v1_10h_contact_sheet.py` → `assets/art-direction/v1-10h-prepared-contact-sheet.png` |

Les originaux 16×16 Kenney restent dans `assets/kingdom/kenney/` (non écrasés).  
Les bitmaps embarqués en jeu pointent vers `assets/kingdom/prepared/` via `kingdomAssets.ts`.

## Sources autorisées (fichiers retenus)

| Asset | Auteur | Licence | URL | Fichier préparé |
|-------|--------|---------|-----|-----------------|
| Héros (4 classes) | Kenney | CC0 | [Roguelike Character pack (OGA)](https://opengameart.org/content/roguelike-character-pack) | `hero_*.png` |
| Ennemis campagne | Kenney | CC0 | idem | `enemy_sprite_*.png`, `enemy_thorn_guardian.png` |
| Loup des brumes | OpenGameArt | CC0 | [Pixel wolf](https://opengameart.org/content/pixel-wolf) | `enemy_mist_wolf.png` |
| Boss régionaux | OpenGameArt | CC0 | idem (frame agrandie) | `enemy_boss_sprite.png` |
| Terrain / bâtiments | Kenney | CC0 | [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon) | `terrain_*`, `building_*`, `forge_*`, etc. |

Archives sources reproductibles (non embarquées runtime) :  
`assets/kingdom/source/kenney_microroguelike.zip`, `kenney_roguelike_characters.zip`, `pixel_wolf.png`.

## Mapping métier

| Domaine | Fichier |
|---------|---------|
| Sprites héros / ennemis | `src/data/content/kingdomAssets.ts` |
| Combat | `CombatFighterArt.tsx`, `CombatArenaArt.tsx` |
| Portrait / paper doll | `HeroPortraitArt.tsx`, `HeroPaperDoll.tsx` |
| Équipement (31 SVG) | `EquipmentItemArt` + `forgeEquipmentCatalog` |
| Icônes UI | `gameIconRegistry.ts`, `GameIcon.tsx` |

## Captures & preuves (H10)

| Statut | Détail |
|--------|--------|
| Planche sprites | `assets/art-direction/v1-10h-prepared-contact-sheet.png` |
| Captures Expo 360/393 | **NON VALIDÉ** — recapture Playwright (`qa:visual:capture`) bloquée worker SQLite web (hérité V-10G-01) |
| Metadata | `npm run qa:visual:sync-hashes` → `qa/visual/capture-metadata.json` (`captureStatus`, `provenance`) |

Hérité 10G : 86 PNG existants hash-synchronisés ; statut `historical` tant qu’aucun run Playwright au SHA courant.

## Licences embarquées

Conserver : `assets/kingdom/LICENSE-*.txt`, `docs/graphic-assets-licenses.md`, registres Lucide / game-icons existants.