---
cursor:
  subagentId: "bc-4a850db0-e9f2-5399-9683-f8817b8e89cc"
---

# V1-10H-R1 — Graphical assets quality control

**Branche :** `v1/10h-eloria-visual-identity`  
**PR :** #76  
**SHA livraison :** `08e50decbc452e1cd5bf53c3348f144f0ca5eb42`

## Synthèse

Pipeline sprites réécrit : sélection **explicite** (indices tuile Kenney Micro), suppression `pick_wolf_frame`, upscale nearest avec alignement pieds, manifest `v1-10h-r1`, quatre planches contact générées et **examinées visuellement**. Mapping `kingdomAssets` étendu aux `{prefix}_foe_01…09`. SC01/SC05 : métadonnées honnêtes (`scroll-marker-missing`, `historical`).

## SHA sources & planches

| Fichier | SHA-256 |
|---------|---------|
| `kenney_microroguelike.zip` | `a25daf55f4005e21a7d5e09c5f21eb95e5fb03ee4b0fcb3ab408faca1d68d012` |
| `kenney_roguelike_characters.zip` | `def6c164bb58b4bef7b865c1100c1ad257508bca8bb916cbba092bc72039992d` |
| `v1-10h-r1-heroes.png` | `c136fa5898add66871f05fbdf260a1d450302378f65736fe20e9d1e9066584df` |
| `v1-10h-r1-enemies.png` | `d625333f43ad3e52455e4b683a522433a778b86dceb7691cf11625194585b23e` |
| `v1-10h-r1-buildings.png` | `b9ea2fd3f0993d248db389a4c83fa588b94160b6d0e5a235a93e6a887fc00d10` |
| `v1-10h-r1-equipment.png` | `58e76deb7d9b604708c1c66339b7f34a6c68722fab2467d47bfde1123c0191f2` |

**0x72 Dungeon Tileset II :** téléchargement itch non disponible sur VM (403/404) — documenté comme cible ; micro CC0 16×16 utilisé à la place.

## Examen visuel planches (validé R1)

| Planche | Verdict | Notes |
|---------|---------|-------|
| Héros | OK | 4 silhouettes distinctes (cheveux/tenue) |
| Ennemis | OK | Créatures (loup quadrupède, boss oculaire ≠ loup, pas d’armes) |
| Bâtiments | OK | Tour, enclume, portail — pas de personnages |
| Équipement | OK | Potions, armes, bouclier, trophée (micro + préparés) |

## Familles graphiques (10+)

loup, crustacé, végétal, gobelin, spectre, squelette, démon, araignée, vermine, serpent, boss.

## Mapping métier

- `enemySprite('dune_foe_03')` → slot 3 (`enemy_sprite_03`).
- `*_sovereign` / boss → `enemy_boss_sprite`.
- Forêt : mapping explicite inchangé (IDs métier).

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest full | 1136 pass / 1 skip |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (historical SC01/SC05 autorisés) |

## Non validés

| ID | Description |
|----|-------------|
| R1-0x72 | Archive itch 0x72 non obtenue automatiquement |
| R1-SC | SC01/SC05 PNG non recapturés (Playwright/SQLite web) — statut historical conservé |
| R1-HERO | Héros toujours Kenney compose (hors scope refonte UI) |

## Fichiers touchés

`scripts/prepare_eloria_sprites.py`, `scripts/generate_v1_10h_r1_contact_sheets.py`, `assets/kingdom/prepared/*`, `assets/art-direction/v1-10h-r1-*.png`, `sprite-manifest.json`, `kingdomAssets.ts`, `docs/art-assets-v1-10h.md`, `qa/visual/capture-metadata.json`, tests `v1-10hEloriaVisualIdentity.test.ts`, `qa-visual-verify.mjs`, `sync-capture-metadata-hashes.mjs`, `package.json`.

## Checklist test manuel

- [ ] Combat forêt : loup identifiable, boss ≠ loup
- [ ] Bastion : tour / murs / campement (pas silhouette humaine)
- [ ] Forge bas : enclume visible sur écran forge
- [ ] Quatre classes héros : portraits distincts
- [ ] Palier région 2 (`dune_foe_05`) : sprite démon, pas pioche