---
cursor:
  subagentId: "bc-b0d30a07-aab3-58e7-9256-a8e88cc0b474"
---

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-10i-b-r3-report.md`

# V1-10I-B-R3 — Android test infrastructure

**PR :** https://github.com/Srixtek/lifequest-renaissance/pull/79 · **Branche :** `v1/10i-b-final-acceptance`

## Livraison infra (lots 1–7)

| Lot | Contenu | Statut code |
|-----|---------|-------------|
| **1 KVM** | udev `99-kvm4all`, accel-check fail-fast, retrait `ANDROID_I_WANT_MY_TCG` | OK |
| **2 Jobs séparés** | `build-internal-apk` + `emulator-smoke`, artefact APK, `setup-gradle` | OK (smoke SDK corrigé post-run) |
| **3 Timeouts ADB** | `adb` timeout, `time.monotonic`, dump frais, `wait-any` | OK |
| **4 Diagnostic pré-UI** | boot boundé, package, activity, foreground, captures | OK (non exécuté en CI run #5) |
| **5 trap EXIT** | captures / logcat / foreground / pid bornés | OK (non exécuté) |
| **6 Goals 1–4** | `goals.txt` + logs `GOAL-n` dans smoke | OK (non exécuté) |
| **7 Livraison** | Ce rapport + push unique `8732940` | **PARTIEL** |

## Run GHA #5 (tentative R3)

| Champ | Valeur |
|-------|--------|
| **SHA** | `87329402cf65c4c3fd60cb671a1af857804c084c` |
| **URL** | https://github.com/Srixtek/lifequest-renaissance/actions/runs/47421255735 |
| **Déclencheur** | push branche `v1/10i-b-final-acceptance` |
| **Conclusion** | **failure** (smoke job) |

### Job `build-internal-apk`

| Étape | Résultat |
|-------|----------|
| typecheck + Jest CI | **OK** |
| overlay `lifequest.renaissance.internalqa` | **OK** |
| `npm run build:apk` (~17 min) | **OK** |
| `aapt` package internalqa | **OK** |
| Artefact | **OK** — `internal-qa-apk-47421255735` (APK release debug-signé) |

### Job `emulator-smoke`

| Étape | Résultat |
|-------|----------|
| Enable KVM | **NON EXÉCUTÉ** (étape précédente en échec) |
| Hardware accel-check | **NON EXÉCUTÉ** |
| Emulator smoke | **NON EXÉCUTÉ** |
| Artefacts smoke | **Aucun** (`android-internal-artifacts/` absent — warning upload) |

**Erreur exacte (infra CI, pas assertion app) :**

```text
Warning: An error occurred while preparing SDK package Android Emulator: Error reading Zip content from a SeekableByteChannel.
Error: The process '/usr/local/lib/android/sdk/cmdline-tools/22.0/bin/sdkmanager' failed with exit code 1
```

Cause : installation redondante `emulator` + `system-images;android-30;google_apis;x86_64` via `android-actions/setup-android` sur le job smoke, en conflit avec `ReactiveCircus/android-emulator-runner` (qui installe l’émulateur lui-même). **Correctif appliqué dans le même PR** : retirer `setup-android` du job smoke ; vérification APK par `test -s` uniquement.

### Objectifs progressifs (run #5)

| Niveau | Objectif | Run #5 |
|--------|----------|--------|
| **1** | KVM + adb + boot | **NON ATTEINT** (smoke non lancé) |
| **2** | App + profil synthétique | **NON EXÉCUTÉ** |
| **3** | Nav / trackers / bilan / royaume / héros | **NON EXÉCUTÉ** |
| **4** | Offline + force-close | **NON EXÉCUTÉ** |

## Fichiers modifiés (infra uniquement)

- `/agent/repos/lifequest-renaissance/.github/workflows/android-internal-qa.yml`
- `/agent/repos/lifequest-renaissance/scripts/android-internal-smoke.sh`
- `/agent/repos/lifequest-renaissance/scripts/android-internal-uiautomator.py`
- `/agent/repos/lifequest-renaissance/internal/mission-v1-10i-b-r3-report.md`

## Checklist test manuel

1. Re-run workflow **après** merge du correctif smoke SDK (ou push HEAD avec workflow corrigé) sur `v1/10i-b-final-acceptance`.
2. Vérifier step summary `ACCEL_CHECK=*` et boot émulateur sans TCG.
3. Si smoke vert : artefact `android-internal-smoke-<run_id>` avec `goals.txt`, `assertions.txt`, PNG 01–10, `logcat.txt`.