# Art assets V1-08D — Eloria

## Licences embarquées (distribution GitHub)

| Pack | Licence | Dossier | Source |
|------|---------|---------|--------|
| Kenney **Tiny Dungeon** | CC0 1.0 | `assets/kingdom/kenney/` (terrain, bâtiments, héros base) | [kenney.nl/assets/tiny-dungeon](https://kenney.nl/assets/tiny-dungeon) |
| Kenney **Micro Roguelike** | CC0 1.0 | `assets/kingdom/kenney/enemy_*`, variantes campagne | [kenney.nl/assets/micro-roguelike](https://kenney.nl/assets/micro-roguelike) |
| Kenney **Interface Sounds** | CC0 1.0 | `assets/sfx/*.ogg` | [kenney.nl/assets/interface-sounds](https://kenney.nl/assets/interface-sounds) |
| SVG procédural maison | Projet | `src/design-system/art/*`, équipement | `docs/graphic-assets-licenses.md` |

Textes de licence : `assets/kingdom/LICENSE-*.txt`, `assets/sfx/LICENSE-KENNEY-INTERFACE.txt`.

## Mapping écran → asset

| Écran / zone | Composant | Ressource |
|--------------|-----------|-----------|
| Bastion | `BastionSceneArt` | SVG original + icônes Kenney secondaires |
| Combat combattants | `CombatFighterArt` | `kingdomAssets.heroSprite` / `enemySprite` |
| Portrait héros (108dp) | `HeroPortraitArt` | Kenney `hero_*` |
| Arène | `CombatArenaArt` | SVG |
| Campagne fond | `RegionCombatBackdropArt` | SVG par région (lazy au combat actif) |
| Forge potions | `ForgeEquipmentPanel` | texte + `potion_icon` Kenney |
| Trophées galerie | `TrophyRoomPanel` | items + silhouette verrouillé |
| Équipement (31) | `EquipmentItemArt` | SVG catalogue `forgeEquipmentCatalog` |
| Quêtes emblèmes | `QuestBoardCard` | `QUEST_EMBLEM` Kenney |

Registre technique : `src/data/content/kingdomAssets.ts` (`SCREEN_ASSET_MAP`).

## Planche direction

- PNG repo : `assets/art-direction/v1-08d-contact-sheet.png`
- Copie Project store : `media/v1-08d-captures/v1-08d-contact-sheet.webp`
- Génération : `python3 scripts/generate_v1_08d_contact_sheet.py`

## Budget taille (cible)

| Zone | ~taille |
|------|---------|
| `assets/kingdom/kenney/` | ≤ 200 KB |
| `assets/sfx/` | ≤ 150 KB |
| SVG inline (bundlé JS) | dominant pour bastion/arène |

Total bitmaps embarqués V1-08D : voir rapport mission (somme `du -sh assets/kingdom assets/sfx`).

## Placeholders / hors scope

- Illustrations itch payantes non achetées : non incluses.
- 10 paysages régionaux plein écran : fonds SVG `RegionCombatBackdropArt` (pas bitmaps lourds).
- 24 icônes compétences : glyphes arbre `heroSkillTree` + couleur classe (pas pack tiers).