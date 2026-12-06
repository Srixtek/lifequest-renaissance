# V1-11F-QA — Checkpoint fonctionnel & APK Internal QA

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11f-qa-report.md`

## PR & HEAD

| | |
|--|--|
| PR | **#86** — `v1/11f-personal-quests` |
| HEAD départ | `93a7fd4e60f4b8e2accac5432477d713ccfe6dfe` |
| HEAD livraison QA | `aa7ee70974b887d62fe0fe314e0b1d675e0369ef` |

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

**Release GitHub (prerelease V1-11F-QA)** : https://github.com/Srixtek/lifequest-renaissance/releases/tag/v0.2.0-11f-qa

**APK direct (.apk)** : https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-11f-qa/lifequest-internalqa-v0.2.0-11f-qa.apk

| Champ | Valeur |
|-------|--------|
| SHA-256 | `8b348110b9f011ea9f3ce4219153b0a1aa06390541f83544887575b28df46e12` |
| Taille | ~106 MiB (`111043657` octets sur Release) |
| Smoke emulator | [run 47704752732](https://github.com/Srixtek/lifequest-renaissance/actions/runs/47704752732) — **GOAL 1–4 PASS** (install, lancement camp, navigation, offline/force-close) ; APK build même run |
| CI workflow | [run 14](https://github.com/Srixtek/lifequest-renaissance/actions/runs/47709594629) publie automatiquement après smoke vert (`publish-internal-qa-release` + checkout) |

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