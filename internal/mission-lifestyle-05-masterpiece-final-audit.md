# LIFESTYLE 05 MASTERPIECE — Audit final M7

**Date:** 2026-12-15 (Europe/Paris)  
**HEAD publish:** `06f450821837bcb92e19c60b115173774d21e756` (M7 `fe7bd31` + CI fix)  
**PR:** [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95) (non mergée)  
**Release cible:** `v0.2.0-lifestyle.5-masterpiece-final-qa` · **vc 1123**

## Résumé exécutif

| Sévérité | Traités M7 | Restants |
|----------|------------|----------|
| Bloquant | Chronos perso absents de l’Accueil (M6-R) ; double-tap routine ; upgrade Android non automatisé | — |
| Important | Idempotence `completeRoutineStep` ; install-over M6-R→M7 dans CI smoke | Install-over manuel device physique non rejoué ici |
| Mineur | Rapport repo obsolète (M4) ; libellés paliers sur carte perso | Planification fine habitudes (jours hors hebdo) ; type habitude chrono |

## M0–M7 — état réel

| Phase | vc | Statut |
|-------|-----|--------|
| M1 DS | 1115 | Livré |
| M2 Accueil | 1116 | Livré |
| M3 Trackers | 1117 | Livré |
| M4 Journal | 1118 | Livré |
| M5 Bilan / succès | 1120 | Livré |
| M6 Paramètres / accueil perso | 1121 | Livré |
| M6-R Habitudes / routines | 1122 | Livré |
| **M7 Final** | **1123** | **Audit + stabilisation** |

## Fixes M7 (code)

1. **`campPersonalChronoService` + `CampChronoSummaries`** — chronos persistants des objectifs personnels visibles sur Accueil (démarrer / terminer / réclamer via services existants, pas de nouveau moteur).
2. **`completeRoutineStep`** — ignore une seconde validation sur une étape déjà cochée (concurrence double-tap).
3. **`android-internal-smoke.sh`** — scénario **install-over** : APK M6-R (1122) → seed camp → `adb install -r` M7 → compare solde points → suite M0 sans `pm clear`.
4. **Workflow CI** — télécharge APK M6-R release ; `INTERNAL_QA_VERSION_CODE_LIFESTYLE: 1123` ; tag **final-qa**.

## Test upgrade Android (obligatoire)

### Automatisé (CI)

1. Télécharger `lifequest-internalqa-v0.2.0-lifestyle.5-masterpiece-m6-r-qa.apk` (release GitHub).
2. `adb uninstall` puis `adb install` APK 1122.
3. Lancer app, attendre camp profil QA synthétique, lire solde points (`read-points`).
4. `adb install -r` APK 1123 (artefact build courant).
5. Relancer app, attendre camp, relire points — **doit être identique** (`GOAL U1` dans `goals.txt`).
6. Poursuivre smoke M0 : export backup, reset UI, restore gate QA, compare points (sans effacer données entre étapes upgrade et export).

### Manuel (checklist opérateur)

1. Installer APK **m6-r-qa** (vc 1122) sur device/émulateur.
2. Créer : 1 habitude perso hebdo, 1 objectif chrono, 1 routine 2 étapes, claim 1 succès, modifier prefs accueil.
3. Exporter `.lqbackup` (Paramètres → Sauvegardes).
4. Installer **final-qa** (vc 1123) **par-dessus**.
5. Vérifier : pseudo, points, habitudes, routine du jour, chronos Accueil, prefs.
6. Reset données → onboarding.
7. Restore depuis export gate QA → points conformes.
8. Tenter restore fichier corrompu → message erreur, **pas** de perte des données courantes avant tentative.

Captures attendues : `media/m7-final-qa/` (Accueil chronos perso, upgrade before/after, settings, M0 claim).

## Intégrité données (audit lecture code)

| Zone | Verdict | Note |
|------|---------|------|
| Migrations SQLite | OK | `LATEST_SCHEMA_VERSION` ≥ 42, tests inchangés |
| Registre étoiles / lifestyle points | OK | Journal `pointsAmount` ; pas de boucle `points_total` (M5) |
| Backup / restore | OK | Gate QA smoke ; `progressionSnapshotService` pour empreintes |
| Reset | OK | Transaction exclusive ; `assertLifestyleWritesAllowed` sur routines |
| Seed Internal QA | OK | Ne remplace pas profil existant (test 04-R) |
| Chronos perso Accueil | **Corrigé M7** | Liste instances `persistent_timer` running/ready |

## Limites documentées (non masquées)

- **Habitude personnalisée type chrono persistant** : non exposée dans `CustomHabitForm` (pas de moteur habit chrono) — utiliser **Objectifs personnels**.
- **Jours actifs** hors fréquence hebdo : non stockés sur `goal_versions` (moteur daily/weekly uniquement).
- **Édition routine** : `replaceSteps` remplace les lignes mais conserve les `id` si fournis ; runs terminés ne sont pas réécrits.

## Tests ajoutés

- `src/tests/v1-lifestyle-05-m7.test.ts` — chronos perso, idempotence routine, empreinte progression, guards CI/upgrade.

## Risques résiduels

- Install-over sur **appareil réel** avec base volumineuse non couvert hors CI.
- Perf Bilan longues périodes : pas de régression mesurée automatisée M7.

## Release

**Gel (propriétaire, déc. 2026)** : sur PR #95 / `v1/lifestyle-05-masterpiece`, objectif **CI verte seulement** (build + emulator-smoke). Le job `publish-internal-qa-release` est désactivé pour cette branche — **aucune** création/suppression/republication GitHub Release tant que les captures refonte ne sont pas validées.

SHA de référence (artefact CI `49667751926`, commit `69969b5`) : `80c8426938d3e9e07ae94116cab13671646cae91d47a5612e35fcea99cc6af54` (vc 1123). Documenter dans ce fichier ; ne pas modifier les assets Release existants sans accord explicite.