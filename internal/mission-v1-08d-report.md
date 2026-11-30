# Mission V1-08D — The Art of Eloria

**Base :** `v1/08c-hero-awakening` @ `7395e385f20c1d5977767ff81e77718ef61c8d1a`  
**Branche :** `v1/08d-art-of-eloria`  
**Migration :** **034** (`potion_guard_turns` sur `kingdom_combat`)

## Synthèse

| Lot | Livrable |
|-----|----------|
| A | +14 sprites Kenney CC0 (ennemis campagne, bâtiments, icônes) ; planche contact PNG/WebP |
| B–D | Combat/portrait basculés sur bitmaps Kenney ; bastion/arène SVG conservés ; mapping campagne `enemySprite` |
| E | Sons Kenney CC0 (`expo-audio`), vibrations, prefs réglages, FX combat respect `visualFx` + reduce motion |
| F | Craft potion éclats→or + rollback ; `potion_guard_turns` persisté ; `hero_skill_unlocks` dans WIPE_ORDER ; revente/sim campagne testés |
| G | typecheck, 788 tests, expo export Android, backup 031/033/034 |

## LOT F — correctifs

| # | Correction |
|---|------------|
| 17 | `potionService` : vérif/prélèvement éclats avant or, clé nonce stable, rollback or |
| 18 | Colonne `potion_guard_turns` + save/load `kingdomRepo` |
| 19 | `hero_skill_unlocks` dans ordre wipe ; backup/restore testé |
| 20 | Revente message sans id technique (test 08D) |
| 21 | `campaignEndFeasibilitySummary()` + doc simulation |

## Assets & licences

Voir `docs/art-assets-v1-08d.md`. **~0.17 MB** bitmaps (`kingdom` + `sfx` + planche).

## Écran → ressource

`SCREEN_ASSET_MAP` dans `src/data/content/kingdomAssets.ts`.

## Planche Lot G

- Repo : `assets/art-direction/v1-08d-contact-sheet.png`
- Store : `media/v1-08d-captures/v1-08d-contact-sheet.webp`

## Quality gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npm test -- --runInBand` | **788 passed**, 1 skipped |
| `npx expo export --platform android` | OK (`dist/`) |

## Checklist manuelle

1. Réglages → sons/vibrations/FX : toggles persistent après redémarrage.
2. Forge → brasser `potion_guard` sans éclats : message éclats, or intact.
3. Combat campagne : sprites Kenney visibles héros/ennemi.
4. Fiche héros : portrait 108dp sprite classe.
5. Sauvegarde export puis restore (dev) : compétences débloquées conservées.
6. Combat : flash/vibration (si activés) sur dégâts.

## Limites (honnêteté)

- Paysages région full-illustration : SVG `RegionCombatBackdropArt`, pas 10 bitmaps dédiés.
- 31 équipements : SVG procédural (unchanged) — silhouettes distinctes par catalogue.
- 24 icônes compétences : nœuds texte + couleurs, pas pack icon tiers.
- Aucun achat itch ; Kenney/OpenGameArt uniquement.

## HEAD / PR

**Commit :** `fe9579a4df739df52d961e575ee51b42cebb83b4` (local = origin)