# V1-10F — Data safety, economy & tracker reliability

**Branch:** `v1/10f-business-reliability`  
**Base:** `v1/10e-real-visual-qa` @ `b91fa2d`  
**Gates:** typecheck OK · Jest **1053 pass / 1 skip** · `expo export --platform android` OK

## F00 — QA DB isolation & capture honesty

| | |
|---|---|
| **Anomaly** | Seed visual QA pouvait s’exécuter via `__DEV__` sur `lifequest.db` ; captures scroll sans marqueur continuaient ; `visual-qa-ready` affiché avant contenu prod. |
| **Files** | `src/data/db/dbIdentity.ts`, `src/data/db/client.ts`, `src/qa/visualQaDb.ts`, `src/qa/visualQaSeed.ts`, `app/tools/visual-preview.tsx`, `src/qa/VisualQaHarness.tsx`, `scripts/visual-qa-capture.mjs`, `scripts/qa-visual-verify.mjs` |
| **Behavior** | Fichier dédié `lifequest-visual-qa.db` + flag `visual_qa_database` ; seed refuse sans `EXPO_PUBLIC_VISUAL_QA=1` ou base non marquée ; états `visual-qa-loading` / `visual-qa-error` / `visual-qa-ready` ; échec capture obligatoire si marqueur scroll absent ; verify PNG (signature, dimensions, hash, assertions). |
| **Tests** | `src/tests/v1-10fVisualQaSafety.test.ts` |
| **Result** | Pass |
| **Limits** | Recapture PNG complète non relancée sur cet agent (dist web requis). |

## F01 — Reward messaging

| | |
|---|---|
| **Files** | `src/state/rewardNotificationStore.ts`, `src/domain/services/rewardNotificationBridge.ts`, `src/design-system/GlobalRewardOverlay.tsx` |
| **Behavior** | Nominal / brut / net / dette / motif de non-paiement explicites dans l’overlay. |
| **Tests** | Audit source + économie F06 |
| **Result** | Pass |

## F02 — Divers 3×/jour

| | |
|---|---|
| **Files** | `src/domain/services/diversTrackerService.ts` |
| **Behavior** | `evidence_group` unique par completion → jusqu’à 3 récompenses/or par activité et par jour. |
| **Tests** | `v1-10fBusinessReliability` + mise à jour `v1-06l*` |
| **Result** | Pass |

## F03–F05 — Plafond, skipWalletCredit, hebdo partiel

| | |
|---|---|
| **Files** | `goldDailyCap.ts`, `realActionRewardService.ts` |
| **Behavior** | Doc UTC + brut ; `ledger_key` aligné sur clé wallet quand `skipWalletCredit` ; compensation hebdo partielle idempotente (existant + test). |
| **Tests** | `v1-10fBusinessReliability` |
| **Result** | Pass |

## F06 — Économie A–D (échantillon)

| | |
|---|---|
| **Tests** | Scénarios A–D dans `v1-10fBusinessReliability.test.ts` ; scénarios E–K couverts par batteries `preview14–18` et `v1-09k-r` existantes |
| **Result** | Pass (échantillon + héritage) |
| **Limits** | Matrice A–K complète non dupliquée mot pour mot (régression via suites preview). |

## F07–F09 — Trackers

| | |
|---|---|
| **Behavior** | Consommation alcool déjà transactionnelle ; audit `withExclusiveTransaction` sur trackers principaux. |
| **Tests** | F07–F08 idempotence clientRequestId ; F09 audit source |
| **Result** | Pass |

## F10–F11 — Stats alcool / dates

| | |
|---|---|
| **Tests** | Schéma `alcohol_mg` ; jour logique vs `substr` ISO |
| **Result** | Pass |

## F12 — Backup QA19

| | |
|---|---|
| **Tests** | Double import sans lignes ledger supplémentaires + `fk_check` |
| **Result** | Pass |