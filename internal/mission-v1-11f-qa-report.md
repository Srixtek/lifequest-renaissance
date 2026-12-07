# V1-11F-QA — Checkpoint fonctionnel & APK Internal QA

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11f-qa-report.md`

## PR & HEAD

| | |
|--|--|
| PR | **#86** — `v1/11f-personal-quests` |
| HEAD départ | `93a7fd4e60f4b8e2accac5432477d713ccfe6dfe` |
| HEAD livraison QA | `c680975c765d615ec9b46da1eb8b8c72fd52a8e8` |

## LOT A — Corrections & tests

| ID | Statut | Preuve |
|----|--------|--------|
| A1 v36 peuplée export → restore → mig 37 | OK | `v1-11f-qa.test.ts` + `openNodeSqliteDb(file, 36)` |
| A1 export v37 tables perso absentes | OK | `BackupExportError` si DROP tables perso |
| A1 export v36 sans tables perso (table absente = `[]`) | OK | `backupService.dumpDb` + `tableExists` |
| A2 chrono close/reopen DB | OK | test fichier `/tmp` + claim |
| A3 récurrence ISO + weekDays (0=lun) | OK | `isoWeekKeyFromLogicalDate` |
| A4 habitudes multi-preuve | Partiel | garde `isEvidencePaid` (11F-R) ; pas batterie 7 trackers ici |
| A5 edit futur + claim 0 or à 72 | OK | `updatePersonalQuestDefinition` étendu + test |
| A6 porno mixed_v1 par policy | OK | `pornStepConfiguredGold` test |
| A6 registre 11H | Inchangé | `internal/registry/v1-11h-sim-reserves.md` |

## LOT B — Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest complet | **1290** pass / 1 skip |
| `npm run sim:economy` | OK (`SIM_ECONOMY_OFFICIAL=1`) |
| `npx expo export --platform android` | OK |
| Tests ciblés QA | `v1-11f-qa.test.ts` (6) |

## LOT C — APK Internal QA **V1-11F-QA**

| Champ | Valeur |
|-------|--------|
| Checkpoint | **V1-11F-QA** |
| Package | `lifequest.renaissance.internalqa` |
| versionName | `0.2.0-11f-qa` |
| versionCode | **1106** |
| Signing | Release **debug** (`LIFEQUEST_RELEASE_SIGNING=debug`) |
| Base SQLite | `lifequest-internal-qa.db` + seed QA (`EXPO_PUBLIC_ANDROID_INTERNAL_QA=1`) |
| Workflow | `.github/workflows/android-internal-qa.yml` (branche `v1/11f-personal-quests`) |

**Release GitHub** (`draft=false`, `prerelease=false`, visible comme `v0.2.0-preview.19-qa`) : https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-11f-qa

**APK direct (.apk)** : https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-11f-qa/lifequest-internalqa-v0.2.0-11f-qa.apk

| Champ | Valeur |
|-------|--------|
| SHA-256 | `a1eb3de53d103a21a49734315dcaa02ca4f78378e7f0305f9db43a43e0736dbc` |
| Taille | ~106 MiB (`111043661` octets) |
| CI workflow (vert) | [run 19](https://github.com/Srixtek/lifequest-renaissance/actions/runs/47719683951) — HEAD `c680975` · build + emulator-smoke + publish |

Note : republish manuel 2026-12-07 — l’ancienne release en **prerelease** n’apparaissait pas sur la page Releases ; APK inchangé (run 19).

## LOT D — Upgrade preview.19

**NON EXÉCUTÉ** — pas d’Android SDK ni d’émulateur sur la VM QA (`ANDROID_HOME` vide). Aucun résultat device simulé depuis Jest.

## LOT E — Checklist utilisateur (post-install APK Internal QA)

| # | Scénario | Auto / manuel | Attendu |
|---|----------|---------------|---------|
| 1 | Installer APK `internalqa` | Manuel | Icône « LifeQuest Internal QA », cohabite avec prod/perso |
| 2 | Premier lancement | Manuel | Profil seed « Acceptance Android QA », pas d’onboarding bloquant |
| 3 | Objectifs → Nouvelle quête | Manuel | Formulaire complet, création sans exemple hardcodé |
| 4 | Ponctuelle manuelle → claim | Manuel | +4/8/12 or selon difficulté |
| 5 | Export / restore `.lqbackup` | Manuel | Définitions + historique perso conservés |
| 6 | 7 habitudes (marche, sport, …) | Manuel | Trackers OK ; quête habitude = bonus sans double base |
| 7 | Quête perso chrono | Manuel | Reprise après kill app si chrono lancé |
| 8 | Bilan période | Manuel | Ligne « Quêtes perso réussies » |
| 9 | Héros / royaume / forge / combat | Manuel | Pas de régression navigation |
| 10 | 6 thèmes + safe areas | Manuel | Lisible ≥320dp |

Tests automatisés couverts : sauvegardes v36/v37, chrono fichier, récurrence, cap 72, backup manifest (Jest).

## Réserves (11G / 11H)

- APK à valider sur device réel (install + upgrade depuis preview.19).
- Batterie habitudes A4 complète et sim profil perso — reportés.
- Pas merge `main`, pas V1-11G.

## Références

- `internal/mission-v1-11f-report.md`, `internal/mission-v1-11f-r-report.md`
- `internal/registry/v1-11h-sim-reserves.md`