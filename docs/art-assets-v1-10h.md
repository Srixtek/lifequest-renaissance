# Art assets V1-10H / R1 — Eloria (identité visuelle RPG)

## Pipeline de préparation (H01 + R1 QC)

| Étape | Script / composant |
|-------|-------------------|
| Découpe explicite + upscale nearest (pieds) | `scripts/prepare_eloria_sprites.py` |
| Manifest (bbox, SHA, licence, sémantique) | `assets/kingdom/prepared/sprite-manifest.json` |
| Rendu in-app (sans scale flou) | `src/design-system/art/KenneySpriteImage.tsx` |
| Planches contact R1 (4 familles) | `scripts/generate_v1_10h_r1_contact_sheets.py` |

Bitmaps embarqués : `assets/kingdom/prepared/` via `src/data/content/kingdomAssets.ts`.

## Sources (fichiers + SHA-256 archives)

| Archive | Licence | URL | Rôle |
|---------|---------|-----|------|
| `kenney_roguelike_characters.zip` | CC0 | [OGA Roguelike Characters](https://opengameart.org/content/roguelike-character-pack) | 4 héros (compose couches) |
| `kenney_microroguelike.zip` | CC0 | [Kenney Micro Roguelike](https://kenney.nl/assets/micro-roguelike) | Créatures, bâtiments, icônes |
| *(cible)* `0x72_DungeonTilesetII_v1.7.zip` | CC0 | [0x72 Dungeon II](https://0x72.itch.io/dungeontileset-ii) | Non téléchargé automatiquement sur VM ; micro 16×16 retenu |

Checksums des archives embarquées : voir `sprite-manifest.json` → `sourceChecksums`.

## Familles graphiques (R1)

| Famille | Asset préparé | Origine tuile |
|---------|---------------|---------------|
| Loup | `enemy_mist_wolf.png` | micro `tile_0019` |
| Boss | `enemy_boss_sprite.png` | micro `tile_0013` (80px) |
| Végétal | `enemy_sprite_01.png` | `tile_0026` |
| Gobelin | `enemy_sprite_02.png` | `tile_0011` |
| Spectre | `enemy_sprite_03.png` | `tile_0022` |
| Squelette | `enemy_sprite_04.png` | `tile_0010` |
| Démon | `enemy_sprite_05.png` | `tile_0025` |
| Araignée | `enemy_sprite_06.png` | `tile_0021` |
| Vermine | `enemy_sprite_07.png` | `tile_0020` |
| Serpent | `enemy_sprite_08.png` | `tile_0018` |
| Crustacé (arène) | `enemy_thorn_guardian.png` | `tile_0012` |

## Planches contact (examen visuel obligatoire)

| Fichier |
|---------|
| `assets/art-direction/v1-10h-r1-heroes.png` |
| `assets/art-direction/v1-10h-r1-enemies.png` |
| `assets/art-direction/v1-10h-r1-buildings.png` |
| `assets/art-direction/v1-10h-r1-equipment.png` |

## Mapping métier (100 paliers)

- Forêt : `ENEMY_SPRITE_BY_ID` (IDs legacy V1-05A).
- Régions 2–10 : `{prefix}_foe_01…09` → slots `enemy_sprite_01…08` (même famille visuelle, pas de fallback épée).
- Boss / `*_sovereign` → `enemy_boss_sprite.png` (distinct du loup).
- Arène : `mist_wolf`, `thorn_guardian`.

## Captures & preuves

| Statut | Détail |
|--------|--------|
| SC01 / SC05 | PNG **historiques** ; assertions `scroll-marker-missing` + `captureStatus: historical` (pas de faux vert) |
| Sync hash | `npm run qa:visual:sync-hashes` → `capturedAt`, `captureGitSha`, `verifiedAt` |

## Licences embarquées

Conserver : `assets/kingdom/LICENSE-*.txt`, `docs/graphic-assets-licenses.md`, registres Lucide / game-icons existants.