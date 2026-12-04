---
cursor:
  subagentId: "bc-1daf824a-1b0b-5309-b177-3f2bee5cd0be"
---

# V1-10H — ELORIA VISUAL IDENTITY & RPG IMMERSION

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-10h-report.md`

## Synthèse

| Champ | Valeur |
|-------|--------|
| Base | `v1/10g-daily-experience` @ `db476c5` |
| Branche | `v1/10h-eloria-visual-identity` |
| Jest | **1136 pass / 1 skip** (+12 tests `v1-10hEloriaVisualIdentity`) |
| Typecheck | OK |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (86 PNG, hash sync) |

## Tableau H00–H10

| ID | Statut | Preuve / limite |
|----|--------|-----------------|
| H00-A | **OK** | `scripts/sync-capture-metadata-hashes.mjs`, `captureStatus`, `provenance` ; `qa:visual` sans faux hash |
| H00-B | **OK** | Tuile `sans_ecran` → `sumScreenFreeOverlapSecInLogicalWindow` ; tests 720 min + frontière 1440 min/jour |
| H01 | **OK** | `prepare_eloria_sprites.py`, `assets/kingdom/prepared/*`, `KenneySpriteImage` sans scaleXY, planche `v1-10h-prepared-contact-sheet.png` |
| H02 | **OK** | Wolf OGA (`enemy_mist_wolf`), 4 héros composites distincts, ennemis ≠ placeholders 8×8 pleins |
| H03 | **OK** | `HeroPaperDoll` emplacements taille uniforme |
| H04 | **Hérité 10B–10E** | Inventaire / forge déjà structurés ; pas de régression tests |
| H05 | **Hérité 10B/08D** | `KingdomZoneGrid`, scènes bâtiments SVG ; assets préparés bâtiments |
| H06 | **Hérité 08D** | `RegionCombatBackdropArt` (10 régions) |
| H07 | **Hérité 10B + H01** | `CombatPanel` + sprites préparés (ombres, une jauge PV) |
| H08 | **Hérité 10B** | Reanimated / prefs FX existantes |
| H09 | **OK** | Alignement ultime sous branche 4, connecteurs fourche, icônes `GameIcon` par kind |
| H10 | **NON VALIDÉ** (captures RPG dédiées) | Planche sprites OK ; captures Expo 360/393/320 **non rejouées** (SQLite worker web, V-10G-01) |

## Fichiers modifiés (principaux)

| Fichier | Changement |
|---------|------------|
| `scripts/prepare_eloria_sprites.py` | Pipeline H01 |
| `scripts/generate_v1_10h_contact_sheet.py` | Planche contact images |
| `scripts/sync-capture-metadata-hashes.mjs` | H00-A |
| `scripts/qa-visual-verify.mjs` | Refus `captureStatus: mismatch` |
| `assets/kingdom/prepared/*` | Sprites 64px embarqués |
| `src/data/content/kingdomAssets.ts` | Chemins `prepared/` |
| `src/design-system/art/KenneySpriteImage.tsx` | Rendu taille cible |
| `src/domain/services/bilanAdvancedService.ts` | Tuile sans écran overlap |
| `src/design-system/hero/HeroPaperDoll.tsx` | Slots uniformes |
| `src/design-system/hero/HeroSkillTreeGrid.tsx` | Layout + icônes H09 |
| `src/tests/v1-10hEloriaVisualIdentity.test.ts` | Gates mission |
| `docs/art-assets-v1-10h.md` | Registre licences |
| `qa/visual/capture-metadata.json` | Hash sync @ HEAD |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest complet | 1136 / 1 skip |
| Android export | OK |
| `npm run qa:visual` | OK |

## Captures & planches

| Artefact | Chemin | Statut |
|----------|--------|--------|
| Planche sprites préparés | `assets/art-direction/v1-10h-prepared-contact-sheet.png` | **Authentique** |
| Captures Expo (86) | `qa/visual/captures/` | **Historiques** (hash OK, pas recapture SHA mission) |
| Captures RPG H10 (classes, combat loup, boss…) | — | **NON VALIDÉ** |

## Checklist test manuel (français)

- [ ] Personnage : cinq emplacements même taille, portrait remplit le centre, toucher vide ouvre équipement.
- [ ] Inventaire : grille régulière, fiche au toucher, pas de boutons vente sous chaque vignette.
- [ ] Forge : onglets équip/potions, défilement jusqu’au dernier craft, portefeuille visible.
- [ ] Royaume : 4 tuiles illustrées, niveaux bâtiment visibles.
- [ ] Campagne : fonds régionaux distincts, étapes verrouillées / franchies lisibles.
- [ ] Combat : loup = créature (pas épée), PV non dupliqués, actions sans scroll excessif.
- [ ] Compétences : fourche 4–5, ultime sous branche gauche, icônes par type.
- [ ] Bilan : tuile Sans écran = somme overlap (tester 2 sessions 6h même jour → 720 min).
- [ ] FX : attaque/victoire respectent réduction des mouvements.

## Limites

- Recapture Playwright bloquée (worker SQLite Expo Web).
- Pas d’APK, pas merge `main`.
- Équilibrage / mécaniques inchangés.