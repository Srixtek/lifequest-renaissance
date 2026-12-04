---
cursor:
  subagentId: "bc-62bc652f-afef-5468-bb85-1dfbc4e7d3d7"
---

# V1-10I-A — Daily experience final acceptance

**Branche :** `v1/10i-a-daily-acceptance` → base `v1/10h-eloria-visual-identity` (empile [#76](https://github.com/Srixtek/lifequest-renaissance/pull/76))  
**HEAD livraison :** `d81c881` (feature `8e63cd5` + sync metadata)  
**Empreinte rendu :** `0222b2746c258019`

## Tableau I-A01–I-A14

| ID | Statut | Preuve |
|----|--------|--------|
| **I-A01** | **OK** | Harness Vite `VisualQaDailyPanels` + fixtures (`visualDailyFixtures.ts`) · 26 PNG `IA01–IA13` × 360/320 (`qa/visual/captures/IA*.png`) · `npm run qa:visual:ia:capture` |
| **I-A02** | **OK** | `camp.tsx` : 7 habitudes, chronos, missions repliables · titre vape court (`goalTemplates`) · `CategoryHeader` sans `maxWidth: 360` · tests `v1-10iADailyAcceptance` |
| **I-A03** | **OK** | `DailyQuestsBlock` : sections À réclamer / En cours / Disponibles · états chargement/erreur/vide conservés · `dailyQuestsUi.test.tsx` aligné |
| **I-A04** | **OK** | Vape/porn : `AbstinenceChronoPanel` + calendrier fixture IA04/IA09 · suites `vapeTracker` / `pornTracker` / `v1-10a-r*` héritées |
| **I-A05** | **OK** | G00 alcool : `v1-10gDailyExperience.test.ts` · fixture IA05 journal 0,4 g · pas de « Repères santé » dans trackers |
| **I-A06** | **OK** | `sportTracker` / `v1-10fR2` · fixture IA06 marche libre + détail jour |
| **I-A07** | **OK** | `prochesTracker` + `v1-10c` · fixture IA07 appel rapide |
| **I-A08** | **OK** | `v1-10a-r` chrono libre + G00 overlap · fixture IA08 |
| **I-A09** | **OK** | `v1-10a-r` divers 3/jour · fixture IA10 Divers |
| **I-A10** | **OK** | `MonthlyCalendar` sur fixtures + `v1-10a-r2` calendriers trackers |
| **I-A11** | **OK** | `stats.tsx` 7 tuiles pressables · pie chart overview retiré · fixture IA11 |
| **I-A12** | **OK** | `bilanAdvancedService` / `v1-10fR3` · records fixtures IA12/IA13 · pas de pie inutile |
| **I-A13** | **PARTIEL** | Finitions RPG = héritage R4 (#76) · pas de refonte large · `ItemTile` 2 lignes déjà en place |
| **I-A14** | **OK** | `renderSourceFingerprint` étendu (`visual-render-fingerprint.mjs`) · manifest `capture-metadata.json` + `iaManifestRequired` · `qa:visual:current` vert post-commit |

## Gates (HEAD `d81c881`)

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest | **1150 pass / 1 skip** (+13 `v1-10iADailyAcceptance`) |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (matrice 86 PNG héritée) |
| `npm run qa:visual:integrity` | OK |
| `npm run qa:visual:current` | OK (**46** captures `current` : 20 R4 + 26 IA) |
| Vite harness build | OK (`vite.visual.config.ts` via `qa:visual:ia:capture`) |

## Captures

- Dossier : `qa/visual/captures/IA01-classic-360x800.png` … `IA13-narrow-320x640.png`
- Regénération : `npm run qa:visual:ia:capture` (après `npx playwright install chromium` si VM vierge)

## Fichiers principaux

- `src/qa/VisualQaDailyPanels.tsx`, `src/qa/visualDailyFixtures.ts`
- `scripts/visual-ia-capture.mjs`, `scripts/visual-render-fingerprint.mjs`
- `app/(tabs)/camp.tsx`, `app/(tabs)/stats.tsx`, `CategoryHeader`, `DailyQuestsBlock`
- `src/tests/v1-10iADailyAcceptance.test.ts`

## Limites

| ID | Note |
|----|------|
| L-01 | `src/tests/v1-09gVisualQaCapture.test.tsx` : suite ne démarre pas (ESM `standard-navigation` / expo-router en Jest) — préexistant |
| L-02 | Harness trackers en Vite = compositions prod + fixtures (pas `lifequest.db` ni routes Expo complètes) |
| L-03 | I-A13 : pas de nouvelle passe artistique RPG au-delà de R4 |

## Checklist test manuel

- [ ] Accueil : 7 pastilles habitudes, chronos, section Missions repliable
- [ ] Quêtes → Missions : blocs À réclamer / En cours / Disponibles
- [ ] Catégorie Vape : en-tête pleine largeur, retour, portefeuille
- [ ] Bilan : 7 tuiles ouvrent le détail catégorie ; pas de camembert overview
- [ ] `npm run qa:visual:current` vert sur branche livrée