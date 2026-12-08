# LIFESTYLE 03 — Stabilisation, succès, personnalisation

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-03-report.md`

## HEAD / PR

| | |
|--|--|
| Branche | `v1/lifestyle-03` (depuis `v1/lifestyle-02` @ `e90963e`) |
| PR | **#89** empilée sur **#88** |
| Release cible | `v0.2.0-lifestyle.3-qa` · versionCode **1109** |

## Livré (par lot)

### LOT 0 — Intégrité
- **0A** : `lifestyle_points_ledger` + `lifestyle_achievement_unlocks` dans `PROGRESSION_DIGEST_TABLES` ; vidage restore/reset inclut ledger + succès.
- **0B** : `reconcileProgressionOnStartup` no-op si `LIFESTYLE_PRODUCT` ; sync points inchangée (post-commit via `lifestylePointsUiSync`).
- **0C** : tests `v1-lifestyle-03` (idempotence sport, journal → succès).
- **0D** : seed internal QA ignoré après reset volontaire (`wasVoluntaryReset`).

### LOT A — Nettoyage RPG UI (partiel)
- Section **XP** masquée en Lifestyle ; copy Bilan sans onglet Héros.
- **Reste** : écrans `character` / royaume encore dans le routeur (redirects L01) ; onboarding RPG legacy si `LIFESTYLE_PRODUCT=0`.

### LOT B — Onboarding Lifestyle
- `app/onboarding/lifestyle.tsx` : profil, 7 habitudes facultatives, thème/feedback + restore backup au 1er lancement.
- Routing boot → `/onboarding/lifestyle` si profil incomplet.

### LOT C — Reset volontaire
- `DataManagementSettingsSection` : export préalable, confirmation `REINITIALISER`, `voluntaryLifestyleDataReset`.

### LOT D — Succès (~40)
- Migration **39**, catalogue v1 **40** entrées, persistence + backup/digest, grille Accueil + Bilan, **sans points**.

### LOT E — Accueil (partiel)
- Chronos/missions conservés ; bouton paramètres thémé.
- **Non livré** : persistance ordre/sections/raccourcis (`lifestyleHomeLayoutService` prêt, UI non câblée).

### LOT F — Habitudes libres (inchangé + existant)
- Formulaire paramètres + pause/archive via écran habitudes (hérité L02).

### LOT G — Bilan (partiel)
- Grille succès sur Bilan ; stats existantes conservées.

### LOT H — Journal enrichi (partiel)
- Agrégat journée (trackers, points, succès, notes) + filtres ; pas de duplication SQLite trackers.

### LOT I — Design (partiel)
- Accueil : suppression couleur hardcodée settings ; 6 thèmes déjà en place.

### LOT J — Validation
- `JEST_LIFESTYLE_PRODUCT=1` + suite `v1-lifestyle-03` en CI sur branche.
- **Non fait** : captures Android VM, upgrade device réel, réintégration suites archivées (`habitCategories`…).

### LOT K — Release
- Workflow `android-internal-qa.yml` : branche `v1/lifestyle-03`, vc **1109**, nom `0.2.0-lifestyle.3-qa`.
- APK/SHA : publiés par CI après push (voir section Release ci-dessous).

## Tests automatisés (agent VM)

| Gate | Résultat |
|------|----------|
| `typecheck` | **OK** |
| `v1-lifestyle-03` (`JEST_LIFESTYLE_PRODUCT=1`) | **6/6 OK** |
| `v1-lifestyle-02` | **7/7 OK** |

## Checklist test manuel

| # | Scénario | Attendu |
|---|----------|---------|
| 1 | Upgrade L02 → L03 | Données + points conservés ; pas d’onboarding si déjà fait |
| 2 | Fresh install / après reset | Onboarding 3 étapes lifestyle |
| 3 | Export puis `REINITIALISER` | Profil effacé ; seed QA ne repopule pas après reset |
| 4 | Action sport + journal | Points + succès « Première séance » / « Première note » |
| 5 | Grille succès Accueil/Bilan | 40 cartes, débloquées sans points |
| 6 | Journal filtres | Activités/points/succès/notes agrégés |
| 7 | Paramètres | Pas de bloc XP ; gestion des données visible |
| 8 | Backup export | Succès « Sauvegarde créée » après export |

## Réserves / partiels explicites

- Personnalisation Accueil (ordre sections) : service seul.
- Nettoyage RPG UI complet (routes kingdom / character).
- Journal : pas toutes les lignes du brief (objectifs/missions/corrections détaillés en liste unique).
- Bilan : pas de refonte graphique au-delà des succès.
- Release : SHA/APK à compléter après run CI vert.

## Fichiers principaux modifiés

- `backupManifest.ts`, `backupService.ts`, `progressionIntegrityService.ts`
- Migration `039_lifestyle_achievements.ts`
- `lifestyleAchievementService.ts`, `lifestyleDataResetService.ts`, `journalDayAggregateService.ts`
- `app/onboarding/lifestyle.tsx`, `app/(tabs)/journal.tsx`, `camp.tsx`, `settings`, `stats`
- `src/tests/v1-lifestyle-03.test.ts`, `.github/workflows/android-internal-qa.yml`