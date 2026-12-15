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

## Limites / suite

- Upgrade Android **réel** (install-over APK) : smoke CI durci mais nécessite un APK précédent **avec points > 0** — à valider sur prochain run interne.
- Pas de release GitHub / APK final (brief redemption).

## Phase C (aperçu)

Propositions DA : `docs/mission-lifestyle-05-art-direction-proposals.md` (2 directions documentées, pas d’implémentation massive).