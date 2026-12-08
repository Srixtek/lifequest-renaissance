# LIFESTYLE 04-R — Rapport

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-04-r-report.md`

## HEAD / PR / CI

| | |
|--|--|
| Branche | `v1/lifestyle-04-r` (base = tête de `v1/lifestyle-04` @ `66e2155`) |
| HEAD | `85d715b367efa69a05258233b36abcdc44728bf3` |
| PR | [**#91**](https://github.com/Srixtek/lifequest-renaissance/pull/91) empilée sur **#90** |
| CI | [Run #48166282698](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48166282698) — **vert** (build + emulator smoke + release) |

## Release GitHub

| Champ | Valeur |
|-------|--------|
| Release | [`v0.2.0-lifestyle.4-r-qa`](https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-lifestyle.4-r-qa) |
| prerelease | **false** |
| Package | `lifequest.renaissance.internalqa` |
| versionCode | **1111** |
| versionName | `0.2.0-lifestyle.4-r-qa` |
| APK direct | [lifequest-internalqa-v0.2.0-lifestyle.4-r-qa.apk](https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.4-r-qa/lifequest-internalqa-v0.2.0-lifestyle.4-r-qa.apk) |
| Taille | ~107 Mo (111 211 077 octets côté release) |
| SHA-256 | `a59a8c7b94be23056499ed7c9bc84d6a1a082a4863b98b92b0af89315b0794fc` |

Vérification agent : `curl` + `sha256sum` sur l’APK publié → **identique**.

## Correction CI (commit `3704e99`)

Échec **Unit tests** : régressions de specs fichiers après refonte UX.

- `v1-06iDBilan.test.ts` : libellé onglet **Aperçu** (ex. « Vue d'ensemble »).
- `v1-09cUxPolish.test.tsx` : `CampChronoSummaries` — actions accueil (`Récupérer points`, `claimVapeRewards`) au lieu du deep link `habitCategory`.

Commits correctifs : `c985c38`, `85d715b`.

## Corrections produit (résumé)

- Accueil : chronos avec démarrer / terminer / récupérer paliers / annuler.
- Objectifs : `LifestyleMissionsOverview` (filtres + raccourcis).
- Bilan : 3 lignes de filtres compactes.
- Journal : navigation date, recherche, missions/routines/corrections.
- Routines : preuves métier (`routineStepProofService`).
- Reset : transaction sur connexion `tx` ; seed QA sans écraser profil joueur.

## Tests

```bash
npm run typecheck
npm test -- --ci
JEST_LIFESTYLE_PRODUCT=1 npm test -- --ci --testPathPatterns=v1-lifestyle-04-r
JEST_LIFESTYLE_PRODUCT=1 npm test -- --ci --testPathPatterns=v1-lifestyle-04
```

Local (agent) : **110** suites, **995** tests ; Lifestyle 04-R **6/6** ; 04 **13/13**.

## Smoke Android (run CI)

Artefacts : `android-internal-smoke-48166282698` — goals smoke **PASS** (`goals.txt`).

Captures copiées vers  
`/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/lifestyle-04-r-captures/`  
(`01-launch.png` … `10-after-force-close.png`, dont `04-chronos`, `06-objectives`, `07-journal`, `08-bilan`, `09-accueil`).

## Checklist test manuel

1. Installer par-dessus `lifestyle.4-qa` (vc 1110) → données conservées.
2. Accueil : actions chrono inline + paliers.
3. Objectifs / Journal / Bilan : nouveaux filtres et navigation.
4. Routine `habit_link` : refus sans preuve.
5. Reset + profil réel (internal QA) : seed ne remplace pas le pseudo.

## Réserves

- Audit individuel des **62** succès non refait dans ce lot.
- Perf / six thèmes : non audités systématiquement.
- Cartes missions : blocs L03 réutilisés (ergonomie améliorée, pas refonte interne complète).
- Upgrade physique L04→L04-R : à confirmer sur ton appareil avec l’APK ci-dessus.