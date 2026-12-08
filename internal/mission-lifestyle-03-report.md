# LIFESTYLE 03 — Stabilisation, succès, personnalisation

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-03-report.md`

## HEAD / PR

| | |
|--|--|
| Branche | `v1/lifestyle-03` (depuis `v1/lifestyle-02` @ `e90963e`) |
| HEAD | `73ed369` (CI vert · correctif tests mig. 39 après `da89f20`) |
| PR | [**#89**](https://github.com/Srixtek/lifequest-renaissance/pull/89) empilée sur **#88** |
| CI | [Run #29](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48082620140) — **vert** (build + smoke + publish) |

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
- Tag **`v0.2.0-lifestyle.3-qa`** · versionCode **1109** · prerelease **false** · package `lifequest.renaissance.internalqa`.
- [Release](https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-lifestyle.3-qa) · [APK direct](https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.3-qa/lifequest-internalqa-v0.2.0-lifestyle.3-qa.apk).
- **SHA-256** (curl release, 8 déc. 2026, heure Paris) : `0ac7eb2f9c0e1b9b96bc90c6e2203029d300ba83f317ee6248deb67c84077271` · taille **111 121 137** octets (~106 MiB).

### Correctif CI (run #28 @ `da89f20`)
- Échec Jest : attentes migration figées à **38** après mig. **39** → commit `73ed369` (6 suites).

## Tests automatisés

| Gate | Résultat |
|------|----------|
| `typecheck` (CI #29) | **OK** |
| Jest défaut (CI #29) | **1009 tests OK** |
| `v1-lifestyle-03` (`JEST_LIFESTYLE_PRODUCT=1`) | **6/6 OK** |
| Build APK + smoke émulateur | **OK** (GOAL-1…4 PASS) |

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
- Upgrade device réel L02 → L03 non exécuté sur VM agent (smoke émulateur CI uniquement).

## Fichiers principaux modifiés

- `backupManifest.ts`, `backupService.ts`, `progressionIntegrityService.ts`
- Migration `039_lifestyle_achievements.ts`
- `lifestyleAchievementService.ts`, `lifestyleDataResetService.ts`, `journalDayAggregateService.ts`
- `app/onboarding/lifestyle.tsx`, `app/(tabs)/journal.tsx`, `camp.tsx`, `settings`, `stats`
- `src/tests/v1-lifestyle-03.test.ts`, `.github/workflows/android-internal-qa.yml`