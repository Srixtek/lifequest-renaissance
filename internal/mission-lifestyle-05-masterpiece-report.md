# LIFESTYLE 05 MASTERPIECE — Rapport checkpoints

> **Qualification** : **QA avec réserves** — M0 Jest vert ; smoke GOAL 1–9 vert @ `5aa812a` ; GOAL 10 corrigé routing @ `a2a38a1` (CI en cours). **Pas de release 1115** tant que M1–M6 incomplets.

| | |
|--|--|
| Branche | `v1/lifestyle-05-masterpiece` |
| HEAD | `a2a38a1` — deep link onboarding restore + defer redirect gate |
| PR | [**#95**](https://github.com/Srixtek/lifequest-renaissance/pull/95) |
| Audit M0 | `internal/masterpiece-product-audit.md` |

## Chaîne Android — diagnostic Gradle vs R4 (durable)

| | R4 vert | L05 échec `5da9b9a` | Fix `1930bea` |
|--|---------|---------------------|---------------|
| Run GHA | [48292836305](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48292836305) @ `45b870a` | [48400721205](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48400721205) | [48401614945](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48401614945) |
| Workflow / Java | `ubuntu-24.04`, Temurin **17**, Gradle 9.4.1, cache Gradle vide au boot | **Identique** | **Identique** |
| `prepare-rn-gradle-ci.sh` | Warmup curl foojay **1.0.0** → Gradle **résout** le plugin | Warmup curl OK ; Gradle **ne résout pas** 1.0.0 ni 0.9.0 (3 retries identiques) | Sur `GITHUB_ACTIONS`, **suppression** ligne plugin optionnel dans `@react-native/gradle-plugin/settings.gradle.kts` |
| Dépendances / lock | Même branche base R4 → pas de bump Gradle/RN entre R4 build et L05 | — | — |
| Artefacts | `assembleRelease` ~26m, vc overlay **1114** | Échec avant APK | En cours |

**Pourquoi foojay est optionnel ici :** le plugin `foojay-resolver-convention` provisionne des JDK via Foojay ; le job utilise déjà `actions/setup-java@v4` (Temurin 17). Le composite RN l’inclut par défaut ; le retirer en CI ne change ni les repos `android/` générés ni le graphe npm.

**Pourquoi R4 passait :** flake **Gradle Plugin Portal** (même symptôme documenté `mission-v1-10i-b-r2-report.md` / preview.18) — pas une divergence de config projet. Les retries pin 0.9.0 sans strip ne constituent pas un diagnostic ; le strip GHA évite 3 échecs identiques.

Store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-lifestyle-05-gradle-android-chain.md`

### CI @ `f648a64` ([48402894410](https://github.com/Srixtek/lifequest-renaissance/actions/runs/48402894410))

| Job | Résultat |
|-----|----------|
| build-internal-apk | **SUCCESS** — strip foojay GHA validé (~18 min APK) |
| emulator-smoke | **FAIL** goal 3 — libellé « Divers » absent d’un seul dump UI |

**Cause smoke :** hub `MasterpieceHabitsHub` = **liste verticale** (7 cartes) ; « Divers » est en bas, hors écran sur l’émulateur API 30. Les libellés n’ont pas changé (`habitCategories.ts`). `tap-tab habits` échouait aussi car `TAB_LABELS` ne mappait pas « Habitudes » (deep link de repli).

**Correctif :** `testID` `habit-hub-root` / `habit-hub-<cat>` ; `assert-habit-hub` (scroll + repères) ; onglets Lifestyle dans uiautomator. Goals M0 6–10 inchangés.

**Audit artefacts `495203d` (job 148692485122) :** `failure-ui.xml` @ **320×640** — `habit-hub-vape`…`habit-hub-porn` présents, **`habit-hub-divers` hors dump** (sous le scroll, produit OK). Swipes 1080p invalides en CI. Store : `mission-lifestyle-05-smoke-goal3-audit-48407862164.md` + `media/.../smoke-48407862164-*`.

**Correctif :** scroll résolution-relative + `habit-hub-scroll` ; cumul markers ; **`assert-habit-trackers`** (7× `habit-tracker-{id}`) sans réduire l’exigence hub.

## Matrice : nouveau MASTERPIECE vs hérité R4

| Ckpt | % | Nouveau MASTERPIECE | Hérité R4 | Gate |
|------|---|---------------------|----------|------|
| **M0** | 90% | `v1-lifestyle-05-m0-gate.test.ts` (claim +10 exact, idempotent, export fichier, empreinte KO, snapshot restore, QA isolé) ; smoke delta=10 + 2e claim + export bloquant + restore « conforme » | Ledger étoiles R3/R4 | **Bloquant** : smoke CI goals 6–10 |
| **M1** | 45% | Kit DS `masterpiece/*` (Screen, SectionHeader+Lucide, MetricTile+SVG grad, HabitsHub, Sparkline, tokens) ; tab bar renforcée ; planches HTML 6×3 | 6 palettes thèmes existantes | Captures device à compléter |
| **M2** | 58% | MasterpieceCard points ; **SectionHeader Lucide** sections Accueil Lifestyle (chronos sans double titre) | Accueil layout, chronos, quick actions | Multi-chronos E2E |
| **M3** | 50% | Hub Habitudes liste cartes Reanimated | 7 trackers logique métier | Pages tracker shell commun |
| **M4** | 50% | Section notes Journal MASTERPIECE | Semaine 7j, agrégats | Vue mois journal |
| **M5** | 55% | Historique points : tuiles SVG + sparkline | Bilan charts existants | Bilan wrapper DS |
| **M6** | 45% | QA restore isolé (hors BackupSettings) | Reset Paramètres | Purge RPG résiduelle |
| **M7** | 15% | Smoke 19 étapes ; **publish 1115 désactivé** sur branche 05 | — | Release après M1–M6 |

## M0 gate renforcé (détail)

| # | Assertion | Jest | Smoke |
|---|-----------|------|-------|
| 1 | Montant exact +10 `first_journal` | ✅ | delta=10 |
| 2 | 2e claim idempotent | ✅ | solde inchangé |
| 3 | Export échec UI = fail | empreinte KO ✅ | wait export obligatoire |
| 4 | Fichier .lqbackup + import valide | ✅ fs + import | — |
| 5 | Restore compare snapshot multi-champs | ✅ | message « conforme » + points |
| 6 | QA restore isolé | ✅ pas dans BackupSettings | bouton gate QA seul |
| 7 | Import standard | `importBackupPayload` ✅ | restauration fichier utilisateur : Jest (hors internalqa flag off) |

## Release

**Non publiée** sur `v1/lifestyle-05-masterpiece` (workflow publish exclu). Cible future : `v0.2.0-lifestyle.5-masterpiece-qa` vc **1115**.

## Captures

Store : `media/lifestyle-05-masterpiece-captures/theme-plates-reference.html` + artefacts smoke `12`–`17` post-CI.

## Checklist manuel

1. Attendre CI smoke M0.
2. Valider hub Habitudes + Objectifs refondus visuellement.
3. Ne pas installer release 1115 avant rapport M1–M6 > ~70% chaque.