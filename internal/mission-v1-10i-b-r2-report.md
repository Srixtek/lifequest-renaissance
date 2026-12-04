---
cursor:
  subagentId: "bc-7a94f9f9-2c9a-5879-a7a0-01be010cb11b"
---

# V1-10I-B-R2 — Android acceptance fix

**SHA livraison initiale :** `a6b08fac3fbb9eb65299a780d7e8ec36f8d9a33c` · **PR :** https://github.com/Srixtek/lifequest-renaissance/pull/79 · **Branche :** `v1/10i-b-final-acceptance`

## Gates locaux (pré-push)

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npm test -- --ci` | **1190 pass / 1 skip / 0 fail** |

## Runs GitHub Actions — Android Internal QA

### Run #1 (push `a6b08fa`)

**URL :** https://github.com/Srixtek/lifequest-renaissance/actions/runs/47338875651

| Couche | Résultat | Détail |
|--------|----------|--------|
| **Build** | **OK** | typecheck, Jest CI, overlay `lifequest.renaissance.internalqa`, `build:apk` ~24 min, `aapt` package OK |
| **Assertions Android** | **NON EXÉCUTÉES** | Émulateur jamais booté |
| **Artefacts smoke** | Aucun | Dossier `android-internal-artifacts/` absent (smoke non lancé) |

**Erreur exacte (infra émulateur, pas assertion app) :**

```text
ERROR | Software CPU emulation (-accel off) is not supported. A hardware CPU accelerator is required (or set ANDROID_I_WANT_MY_TCG=yes to force TCG software emulation).
##[error]Timeout waiting for emulator to boot.
```

Correctif appliqué post-run : `ANDROID_I_WANT_MY_TCG=yes` + package `emulator` dans Setup Android SDK (push suivant).

### Run #2 (push `9e1c47a`)

**URL :** https://github.com/Srixtek/lifequest-renaissance/actions/runs/47344939681

| Couche | Résultat | Détail |
|--------|----------|--------|
| **Build** | **ÉCHEC (flaky)** | `assembleRelease` — plugin Gradle `foojay-resolver-convention` 1.0.0 non résolu (3 tentatives) |
| **Assertions Android** | **NON EXÉCUTÉES** | Étapes smoke sautées |

**Erreur exacte (build CI, pas code métier) :**

```text
Plugin [id: 'org.gradle.toolchains.foojay-resolver-convention', version: '1.0.0'] was not found
Gradle assembleRelease failed after 3 attempt(s)
```

**HEAD branche :** `9e1c47a4a937c2b4bdaa2666064bbc2fc09268cf`

### Run #3 (push `241084d`)

**URL :** https://github.com/Srixtek/lifequest-renaissance/actions/runs/47345474143

| Couche | Résultat | Détail |
|--------|----------|--------|
| **Build** | **OK** | typecheck, jest, overlay, `build:apk`, `aapt` |
| **Assertions Android** | **NON TERMINÉES** | Job **cancelled** (timeout 90 min) ; smoke bloqué sur premier `wait` UI (« Chronos ») ~67 min |
| **Artefacts** | Partiel | `android-internal-smoke-47345474143` — **144 octets** (pas de captures complètes) |

**Note subscription CI :** notification « success » sur `241084d` = check `emulator-smoke` **cancelled**, pas smoke vert.

## Lots brief R2

| Lot | Statut | Notes |
|-----|--------|-------|
| **1** Push trigger GHA | **OK** | Run déclenché par push |
| **2** Build Android | **OK (run #1)** | APK release debug signing, package internalqa |
| **3** Test Android réel | **BLOQUÉ** | Run #1 émulateur ; #2 build flaky ; #3 build OK mais smoke timeout / wait UI |
| **4** Corrections métier | **OK** | géométrie bilan + `ensureFrozenWeeklyShares` + S11 |
| **5** Livraison | **PARTIEL** | Code + rapport ; acceptance émulateur à valider sur re-run manuel |

## Build vs assertions (run #1)

- **Build vert** ≠ **acceptance Android** : toutes les étapes jusqu’à « Verify APK package » ont réussi ; l’échec est **uniquement** sur `ReactiveCircus/android-emulator-runner` (boot).
- Les scénarios smoke (`offline`, 7 habitudes, chronos, bilan, royaume/héros, wallet, force-close) n’ont **pas** été exercés sur ce run.

## Fichiers touchés (mission)

`/agent/repos/lifequest-renaissance/.github/workflows/android-internal-qa.yml`, `/agent/repos/lifequest-renaissance/scripts/android-internal-smoke.sh`, `/agent/repos/lifequest-renaissance/scripts/android-internal-uiautomator.py`, `/agent/repos/lifequest-renaissance/src/design-system/bilanChartGeometry.ts`, `/agent/repos/lifequest-renaissance/src/design-system/BilanCharts.tsx`, `/agent/repos/lifequest-renaissance/src/domain/services/economyCompensationService.ts`, `/agent/repos/lifequest-renaissance/src/data/db/dbIdentity.ts`, `/agent/repos/lifequest-renaissance/src/data/db/client.ts`, `/agent/repos/lifequest-renaissance/src/qa/androidInternalQaSeed.ts`, `/agent/repos/lifequest-renaissance/src/state/appStore.ts`, `/agent/repos/lifequest-renaissance/src/tests/v1-10iBFinalAcceptance.test.ts`, `/agent/repos/lifequest-renaissance/internal/mission-v1-10i-b-r2-report.md`

## Checklist test manuel

1. Vérifier run GHA #2 après push fix TCG (même workflow, branche `v1/10i-b-final-acceptance`).
2. Si vert : artefact `android-internal-smoke-<run_id>` avec 10 PNG + `assertions.txt` + `logcat.txt`.
3. Local : `npm run typecheck` + `npm test -- --ci`.