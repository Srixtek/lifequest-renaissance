---
cursor:
  subagentId: "bc-c20df38f-ebd5-555b-ac9a-2853236b4bdf"
---

# V1-11A — Audit intégrité / sauvegardes (pré-correction)

Date audit : 2025-12-05 (Europe/Paris). Dépôt audité sans modification code jusqu'à ce document.

## État Git / pile release

| Élément | Valeur |
|---------|--------|
| HEAD local | `v1/10i-b-final-acceptance` @ `61e3910` |
| PR #79 | Ouverte, head `v1/10i-b-final-acceptance` → base `v1/10i-a-daily-acceptance`, mergeable, CI **unstable** |
| Stack GH | #78 position 3/3 sur `v1/10g-daily-experience` |
| `main` | Non cible mission |

## Releases Android

| Release | Commit / HEAD | Package APK (aapt / workflow) | Fichier |
|---------|---------------|------------------------------|---------|
| `v0.2.0-preview.19-qa` | `3327e1b` | `lifequest.renaissance.qa` · versionCode **20** | `lifequest-preview19-qa.apk` · SHA-256 `69ea0bf6…` |
| `v0.2.0-internal-qa` | `61e3910` | `lifequest.renaissance.internalqa` (workflow GHA) · versionCode **901** | `lifequest-internal-qa.apk` |

**Perso preview.19 utilisateur** : brief attend `lifequest.renaissance.qa` pour le checkpoint QA ; l’APK perso historique sur téléphone est en général `lifequest.renaissance` (app.json) — builds QA ≠ perso, confirmé par workflows (`android-qa.yml` vs `app.json`).

## Séparation environnements

| Env | DB fichier | Flag / env | Seed fictif |
|-----|------------|------------|-------------|
| Perso | `lifequest.db` | défaut | Non (`androidInternalQaSeed` / visual QA seulement) |
| Visual QA | `lifequest-visual-qa.db` | `EXPO_PUBLIC_VISUAL_QA=1` | `visual-preview.tsx` |
| Internal QA APK | `lifequest-internal-qa.db` | `EXPO_PUBLIC_ANDROID_INTERNAL_QA=1` | `ensureAndroidInternalQaSeed` au bootstrap |

`getDb()` route via `activeDbFilenameForRuntime()` — **OK**, pas de mélange fichier perso / QA si flags corrects.

## SQLite & migrations

- Init : `expo-sqlite` + `migrate()` dans `client.ts`, **34** migrations (001–034).
- `PRAGMA foreign_keys = ON` à l’ouverture.
- Migrations 23 / 26 : FK OFF transactionnel (documenté).
- Post-import : `migrate`, `sportRepo.ensureActivities`, `kingdomRepo.ensureKingdomDefaults` (insert bâtiments **manquants** niveau 0 — pas de reset), `reconcileAllHabitProjectionsFromTrackers`.

## Export / import actuel (`backupService.ts`)

| Point | Constat | Risque |
|-------|---------|--------|
| Format | `lqbackup` v1, ZIP `manifest.json` + `data.json` | Métadonnées limitées (pas de SHA-256, pas d’empreinte progression) |
| **`dumpDb`** | `catch { data[t] = [] }` sur lecture table | **Cause confirmée — sauvegarde incomplète silencieuse** |
| Tables | Liste `TABLES` (~68 tables) alignée v0.2 | OK si dump réussit |
| Import | Wipe ordonné + insert + merge migrations si DB locale plus récente | OK transactionnel |
| UI | `app/settings/index.tsx` : export seul ; import **désactivé** | Restauration utilisateur bloquée |

## Mutations boot (recherche code)

- Pas de « +200 or » automatique au boot perso.
- Pas de wipe SQLite au boot.
- `ensureKingdomDefaults` : ajoute lignes bâtiments absentes uniquement.
- Seed internal QA **uniquement** si `isAndroidInternalQaBuild()`.

## Manques vs mission V1-11A

1. Échec explicite export si table obligatoire illisible.
2. Manifest enrichi (schéma max, SHA-256 `data.json`, empreinte progression, comptages).
3. Service intégrité (`integrity_check`, `foreign_key_check`, métier économie).
4. Auto-sauvegardes locales + rotation (7j / 4sem / pré-migration) sans service background permanent.
5. Restauration sécurisée (staging, vérif, backup pré-restore, post-check).
6. Écran Sauvegardes complet (intégrité, auto-backups, import DocumentPicker).
7. Tests dédiés V1-11A + panne sur DB test uniquement.

## Causes confirmées (progression à risque)

1. **`dumpDb` silent empty-array** — export peut paraître réussi avec tables vides.
2. **Import UI désactivé** — utilisateur ne peut pas restaurer depuis l’app (export manuel seul).
3. **Pas de vérification SHA / intégrité avant commit restore** — fichier `.lqbackup` altéré non détecté côté UI.

## Non exécuté (hors VM)

- Test mise à jour Android preview.19 → nouvel APK sans uninstall/clear (Maestro / appareil).

## Branche prévue

`v1/11a-backup-integrity` depuis `v1/10i-b-final-acceptance` @ `61e3910`. PR parente : `v1/10i-b-final-acceptance` (pas `main`).