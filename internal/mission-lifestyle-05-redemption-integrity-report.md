# MASTERPIECE REDEMPTION — Phase B (intégrité données)

**Branche:** `v1/lifestyle-05-masterpiece`  
**PR:** [#95](https://github.com/Srixtek/lifequest-renaissance/pull/95)  
**Suite:** `JEST_LIFESTYLE_PRODUCT=1` + `EXPO_PUBLIC_LIFESTYLE_PRODUCT=1`

## Faux positifs corrigés

| Zone | Avant | Après |
|------|-------|--------|
| M7 Jest « upgrade données » | Deux `buildProgressionFingerprint` sur DB vide → toujours égal | Fixture `seedLifestyleRedemptionFixture` + `assertFixtureNonEmpty` |
| GOAL U1 smoke (`android-internal-smoke.sh`) | 0→0 considéré PASS | Échec si lecture points vide ou 0→0 sans données |
| Lectures vides | Implicites | `assertFixtureNonEmpty` lève sur compteurs nuls ; tests reset/wipe vérifient `0` explicitement |

## Fixture réaliste 90j

Helper: `src/tests/helpers/lifestyleRedemptionFixture.ts`

Contenu minimum (spec brief) :

- ~90 jours : entrées journal tous les 3 jours (juillet→sept. 2026)
- 7 habitudes + personnel : objectifs actifs par catégorie
- Points motivation : **150** ledger (≠ 0), dont claim étoile `first_journal`
- Routines : une active, une archivée avec **6** runs `completed`
- Chrono perso : quête timer **running** (`listCampPersonalChronos`)
- Divers : confirmation catalogue `pet_care`
- Succès : débloqués via `evaluateLifestyleAchievements` + étoile récupérée
- Accueil M6 : `saveHomeLayout` compact + flag perso

## Audit `lifestyleRoutineService`

| Sujet | Action |
|-------|--------|
| `tryCompleteRoutine` / `completedAt` | Idempotent si run déjà `completed` (`getRunById`) — ne réécrit plus l’horodatage |
| Atomicité création / édition | `createRoutine` + `updateRoutine` : étapes + en-tête dans `withTransactionAsync` |
| `completeRoutineStep` | Inchangé (déjà idempotent via `markStepDone` OR REPLACE) |

Repo : `getRunById` ajouté dans `lifestyleRoutinesRepo.ts`.

## Tests ajoutés / mis à jour

| Fichier | Rôle |
|---------|------|
| `v1-lifestyle-05-redemption-b.test.ts` | Fixture, export/restore, backup corrompu, reset, migration 41→42, routine idempotente, wipe |
| `v1-lifestyle-05-m7.test.ts` | Test upgrade remplacé (fixture non vide) |
| `scripts/android-internal-smoke.sh` | GOAL U1 durci |

## Preuve d’exécution Jest (local agent)

```
Test Suites: 3 passed, 3 total
Tests:       16 passed, 16 total
```

Fichiers : `v1-lifestyle-05-redemption-a.test.ts` (2), `v1-lifestyle-05-redemption-b.test.ts` (7), `v1-lifestyle-05-m7.test.ts` (7).

Commande :

```bash
JEST_LIFESTYLE_PRODUCT=1 EXPO_PUBLIC_LIFESTYLE_PRODUCT=1 npx jest --config jest.config.cjs \
  src/tests/v1-lifestyle-05-redemption-a.test.ts \
  src/tests/v1-lifestyle-05-redemption-b.test.ts \
  src/tests/v1-lifestyle-05-m7.test.ts --runInBand
```

`npx tsc --noEmit` : OK sur commit.

## GOAL U1 — seed APK précédent (CI sans release publique)

Le smoke échoue si `read-points` renvoie vide ou **0→0**. Ce n’est pas un faux positif.

**Chaîne CI actuelle** (`.github/workflows/android-internal-qa.yml`) :

1. Télécharge `INTERNAL_PRIOR_APK_URL` → `android-internal-artifacts/prior-m6r.apk` (release `m6-r-qa` vc ≥1122).
2. Installe cet APK, lance l’app, lit les points UI, puis install-over le APK du commit.
3. GOAL U1 exige **même solde** et **> 0** sur la build précédente.

**Si GOAL U1 bloque CI** : l’APK `m6-r-qa` publié n’a probablement pas exécuté le parcours « claim étoile » (points restés à 0). Actions possibles **sans nouvelle release GitHub** :

- Rejouer manuellement le smoke sur un émulateur avec l’APK prior, compléter M0 jusqu’à `first_journal` claim, puis réutiliser cette base pour un run interne ; ou
- Mettre à jour `INTERNAL_PRIOR_APK_URL` vers un artefact **interne** (artefact CI ou stockage équipe) issu d’un build où `POINTS_PRE > 0` a été loggé ; ou
- Gate QA : backup `.lqbackup` après `seedLifestyleRedemptionFixture` + `EXPO_PUBLIC_LIFESTYLE_QA_RESTORE=1` sur build interne uniquement.

**Fixture Jest** : `seedLifestyleRedemptionFixture` — 150+ points ledger pour tests locaux / preuves d’intégrité ; ne remplace pas seule l’UI du smoke device.

## Limites / suite

- Upgrade Android **réel** : dépend du seed ci-dessus.
- Pas de release GitHub / APK final (brief redemption).

## Phase C (aperçu)

Propositions DA : `docs/mission-lifestyle-05-art-direction-proposals.md` (2 directions documentées, pas d’implémentation massive).