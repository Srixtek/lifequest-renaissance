# LIFESTYLE 05 MASTERPIECE — Audit produit (M0)

| | |
|--|--|
| Branche | `v1/lifestyle-05-masterpiece` |
| Base | `v1/lifestyle-04-r4` @ `f55b5e97` |
| ADN | Hors ligne, privé, **étoiles seules** (pas de RPG visible) |

## Étoiles & SQLite (M0)

| Zone | Fichiers | État |
|------|----------|------|
| Ledger idempotent | `lifestyleAchievementStarClaim.ts`, migration `042_*` | **OK** (hérité R3/R4) |
| Preuve distincte | `ledger_positive` exclut `lifestyle-achievement:*` | **OK** (`v1-lifestyle-04-r4.test.ts`) |
| UI claim | `LifestyleAchievementFamiliesPanel` — `Récupérer +N pts` | **OK** + `testID` gate M0 |
| Solde header | `TabWalletTitleBar` — `testID` points | **OK** |
| Abstinence vape/porn | `lifestyleAchievementsCatalog.ts` | **OK** (R4) |

## Reset Paramètres (M0)

| Zone | Fichiers | État |
|------|----------|------|
| Parcours UI | `DataManagementSettingsSection.tsx` | **OK** |
| Invalidation store | `clearAfterVoluntaryReset` + `invalidateStaleEconomyRefresh` | **OK** (R4) |
| Seed QA post-reset | `wasVoluntaryReset` bloque `ensureAndroidInternalQaSeed` | **OK** |
| Gate émulateur | `scripts/android-internal-smoke.sh` goals **6–10** | **Nouveau** — sans `pm clear` pour reset |

## Sauvegardes & campagne (M0)

| Zone | Fichiers | État |
|------|----------|------|
| Export `.lqbackup` | `backupService.ts`, manifest v2 | **OK** |
| Tables campagne | `backupManifest.ts` inclut `kingdom_campaign` | **OK** — conservé pour compat, Lifestyle n’expose pas le RPG |
| Restore internal QA | `EXPO_PUBLIC_LIFESTYLE_QA_RESTORE=1` + `LifestyleQaGateRestoreButton` | **Nouveau** (gate CI uniquement) |
| Persistance URI export | `lifestyleQaGatePersistence.ts` | **Nouveau** |

## Checkpoints M1–M7 (état au démarrage MASTERPIECE)

| Id | Implémentation existante | Gap / action 05 |
|----|------------------------|----------------|
| **M1** DS | 6 thèmes `themePalettes.ts`, `spacing` | `MasterpieceCard` + Reanimated sur Accueil |
| **M2** Accueil | `camp.tsx`, `CampChronoSummaries`, `LifestyleQuickActions`, layout perso | Smoke M0 couvre persistance points ; multi-chronos bout-en-bout = réserve |
| **M3** Trackers | 7 habitudes, objectifs 3 sections R3 | Parcours manuel par catégorie non automatisé |
| **M4** Calendrier / journal | `journal.tsx` + bande 7j | Pas de vue mois dans Journal (mois sur Bilan) |
| **M5** Bilan | Stats SVG, lien succès sans grille | Historique étoiles via `/points/history` — pas test dédié 05 |
| **M6** Paramètres / purge RPG | Lifestyle masque XP/or ; résidus trackers à auditer | Itération continue |
| **M7** E2E | Smoke goals 1–10 ≈ **19 étapes** documentées CI | Upgrade 1114→1115 : release après CI vert |

## Gates bloquants

| Gate | Jest | Émulateur CI |
|------|------|----------------|
| M0 claim + solde | `v1-lifestyle-04-r3/r4`, `v1-lifestyle-05-masterpiece` | Goals 6–7 |
| M0 export / reset / restore / compare | `lifestyleQaGatePersistence` | Goals 8–10 |
| M7 upgrade par-dessus 4-r4 | — | **Manuel** / réserve QA |

## Interdits respectés

- Pas de `pm clear` pour le reset gate (uniquement install initiale).
- Pas de claim validé sans test smoke/Jest.
- Package release : `lifequest.renaissance.internalqa`, vc **≥ 1115**.