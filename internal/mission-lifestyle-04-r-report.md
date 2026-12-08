# LIFESTYLE 04-R — Rapport

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-04-r-report.md`

## HEAD / PR

| | |
|--|--|
| Branche | `v1/lifestyle-04-r` (base = tête de `v1/lifestyle-04` @ `66e2155`) |
| PR | Empilée sur [**#90**](https://github.com/Srixtek/lifequest-renaissance/pull/90) |
| Release cible | `v0.2.0-lifestyle.4-r-qa` · vc **1111** · package `lifequest.renaissance.internalqa` |

## Corrections livrées

### Intégrité / reset / QA
- Reset volontaire : `runResetTransaction` exécuté sur la connexion `tx` de `withExclusiveTransactionAsync`.
- Garde d’écriture `assertLifestyleWritesAllowed` (routines).
- Seed internal QA : ne remplace plus un profil joueur réel ni n’injecte les 7 habitudes si la base contient déjà des objectifs hors jeu QA.

### Accueil
- `CampChronoSummaries` : démarrer, terminer, récupérer les paliers (points) et annuler depuis l’accueil — sans redirection obligatoire vers Quêtes.

### Objectifs
- Nouvel écran `LifestyleMissionsOverview` (onglet Objectifs) : filtres quotidien/hebdo/personnel/autres, raccourcis catégories, blocs missions existants.

### Bilan
- Filtres compacts : onglets Aperçu / Calendrier / Statistiques, périodes 7j·30j·1an·Total (mois civil), symboles catégories sur une ligne.

### Journal
- Navigation jour préc./suiv., recherche, filtres missions/routines/corrections, agrégation étendue (`journalDayAggregateService`).

### Routines
- Preuves métier pour `habit_link`, `quantity`, `chrono`, `personal_goal` (`routineStepProofService`) avant validation d’étape.

## Tests

```bash
npm run typecheck
JEST_LIFESTYLE_PRODUCT=1 npm test -- --ci --testPathPatterns=v1-lifestyle-04-r
JEST_LIFESTYLE_PRODUCT=1 npm test -- --ci --testPathPatterns=v1-lifestyle-04
```

Résultat local (VM agent) : **04-R 6/6**, **04 13/13**, typecheck OK.

Workflow CI : `.github/workflows/android-internal-qa.yml` mis à jour pour `v1/lifestyle-04-r`, vc 1111, smoke emulator + release GitHub.

## Checklist test manuel (post-install APK)

1. Upgrade depuis lifestyle.4-qa (vc 1110) → 4-r (1111) sans perte de données.
2. Accueil : démarrer/terminer/récupérer paliers vape/alcool/porn depuis les cartes chronos.
3. Objectifs : filtres et missions du jour.
4. Bilan : 3 lignes de filtres + graphiques par catégorie.
5. Journal : changer de jour, chercher une entrée, activer filtres routines/missions.
6. Routine avec étape `habit_link` : refus si habitude non validée.
7. Reset `REINITIALISER` : données vidées, seed QA ne réécrit pas un faux profil QA sur profil perso existant (internal QA only).

## Captures Android

Dossier cible store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/lifestyle-04-r-captures/`

La VM build n’a pas d’Android SDK : captures à récupérer depuis l’artefact **android-internal-smoke** du workflow après push (ou installation APK release).

## Réserves honnêtes

- 62 succès : pas de re-audit individuel complet dans ce lot (règles 0A de L04 inchangées).
- Perf SQLite / six thèmes : non audités systématiquement.
- Écran Objectifs : cartes missions héritent encore des blocs L03/L04 (ergonomie améliorée, pas refonte totale des composants internes).
- Upgrade réel L04→L04-R sur device : à valider avec l’APK publié et SHA ci-dessous après CI verte.

## Release (post-CI)

À compléter après job `publish-internal-qa-release` :

| Champ | Valeur |
|-------|--------|
| Tag | `v0.2.0-lifestyle.4-r-qa` |
| APK | `lifequest-internalqa-v0.2.0-lifestyle.4-r-qa.apk` |
| SHA-256 | _(workflow)_ |