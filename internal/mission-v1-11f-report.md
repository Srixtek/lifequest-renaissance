# V1-11F — Quêtes personnelles (checkpoint éco + MVP)

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11f-report.md`

## PR & branches

| | |
|--|--|
| Parent | **#85** — `v1/11e-economy-balance` @ `a8253edf12aca4acd2dc1cb61f15f0e25a0c30f1` |
| Branche | `v1/11f-personal-quests` |
| Commits | `feat(11F-0): economy checkpoint` puis `feat(11F): personal quests MVP` |
| HEAD | `67086c9` (voir `git rev-parse HEAD` sur la branche) |

## LOT 0 — Checkpoint économique (gate avant quêtes)

| Point | Statut | Preuve |
|-------|--------|--------|
| 0A Cap prod fini | OK | `goldDailyCap.ts` courbe B + `SHARED_DAILY_GOLD_ABSOLUTE_MAX = 72` ; prod = stratégie D via `capStrategyCompare` |
| 0B Porno or + anti-redémarrage | OK | `pornStepConfiguredGold()` mixed_v1 ; cumul jour UTC (`totalConfirmedSecOtherSessionsUtcDay`, `listClaimedStepNumbersUtcDay`) |
| 0C Divers label-indépendant | OK | `diversEconomyLimits.ts` (3 récompenses base/jour logique) ; tests 3/10/30/100 dans `v1-11f-checkpoint.test.ts` |
| 0D Registre 11H | OK | `internal/registry/v1-11h-sim-reserves.md` |

Tests ciblés LOT 0 : `src/tests/v1-11f-checkpoint.test.ts` (6 tests).

## Matrice exigences LOTs A–K

| Lot | Exigence | Statut | Notes |
|-----|----------|--------|-------|
| A | Cartographie quêtes existantes | OK (doc) | Pas de 2ᵉ moteur : extension renouvelables + tables `personal_quest_*` |
| B1 | Ponctuelle | Partiel | Création, activation, claim manuel, historique `personal_quest_history` |
| B2 | Récurrente | Partiel | Clé occurrence jour/semaine/mois ; refus 2ᵉ activation même jour après claim |
| B3 | Permanente | Partiel | Kind `permanent` + archive ; répétitions via `occurrence_key` distinct |
| C1 | Confirmation manuelle | OK | `confirmPersonalQuestManual` |
| C2 | Chrono persistant | Partiel | Modèle + preuve `persistent_timer` ; UI timer minimale |
| C3 | Preuve habitude | Partiel | `habit_evidence` + `evaluatePersonalQuestProof` ; bonus quête sans re-crédit base à consolider en 11G |
| D | Récompenses barème + cap checkpoint | OK | `personalQuestReward.ts` 4 / 8 / 12 ; claim via moteur renouvelable + plafond partagé |
| E | Modèle données | OK | `037_personal_quests.ts`, `personalQuestRepo.ts` |
| F | UI missions | Partiel | `PersonalQuestsBlock.tsx` onglet objectifs ; pas formulaire dynamique complet ni tous filtres |
| G | Bilan stats perso | Hors scope MVP | Pas de nouvel écran stats dédié |
| H | Migration & backup | OK | Schéma **37** ; manifest backup inchangé (pas de nouveau fingerprint requis) |
| I | Tests comportementaux 1–24 | Partiel | 3 tests `v1-11fPersonalQuests.test.ts` + checkpoint ; liste complète brief utilisateur non exhaustive |
| J | Sim scénarios perso/abus | Partiel | Pas d’injection ledger ; exports `sim:economy` 11E préservés |
| K | Gates | OK | tableau ci-dessous |

## Architecture

- **Définitions** : `personal_quest_definitions` (kind, validation, difficulté, récurrence, statut).
- **Historique** : `personal_quest_history` (occurrence_key unique, or versé, lien instance renouvelable).
- **Runtime** : chaque activation crée une instance `renewable_quest_instances` avec template `pq_personal` (`proofKind: personal_quest`) et métadonnées JSON (`personalDefId`, `occurrenceKey`, etc.).
- **Claim** : `claimRenewableQuest` → `onPersonalQuestClaimed` ; pas de renouvellement auto template si `personalDefId` présent.
- **UI** : bloc « Quêtes personnelles » dans `app/(tabs)/goals.tsx`.

Fichiers principaux : `personalQuestService.ts`, `personalQuestEvidence.ts`, `personalQuestTemplates.ts`, `renewableQuestService.ts` (résolution template), `037_personal_quests.ts`.

## Migration

- **037** `personal_quest_definitions` + `personal_quest_history`.
- `LATEST_SCHEMA_VERSION = 37`.
- Pas de migration de données legacy (feature neuve). Ledger et quêtes existantes non modifiés.

## Réserves & recommandations V1-11G

1. Formulaire création complet (récurrence mois sans jour, habit picker, timer UX persistante).
2. Tests LOT I 4–24 (timer reprise app, habit sans double or, permanent abus, archives).
3. Sim export profil « quêtes perso investi » + abus récurrence.
4. Bilan : agrégats `personal_quest_history` sans double comptage trackers.
5. Voir aussi `internal/registry/v1-11h-sim-reserves.md` pour RPG sim.

## Gates (fin de mission)

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest (suite complète, sans `SIM_ECONOMY_OFFICIAL`) | **1278** pass / **1** skip / **139** suites |
| `npm run sim:economy` (`SIM_ECONOMY_OFFICIAL=1`) | OK (~21 s) |
| `npx expo export --platform android` | OK → `dist/` |
| preview.20 / APK perso | **NON EXÉCUTÉ** |

`SIM_ECONOMY_OFFICIAL` : seul `v1-11eEconomySimExport.test.ts` régénère `internal/sim/v1-11e/` ; Jest standard ne l’écrase pas.

## Checklist manuelle

1. Onglet Objectifs → bloc Quêtes personnelles visible (thème clair/sombre, safe area).
2. Créer une quête ponctuelle facile → activer → « J'ai fait » → claim → **+4 or** (sous cap journalier).
3. Créer une récurrente quotidienne → claim jour J → tenter réactiver le même jour → refus ou pas de 2ᵉ instance payable.
4. Archiver une définition → disparaît des actives ; historique conservé en base.
5. Vérifier qu’une quête classique / mission du jour existante claim toujours normalement.
6. Porno : 2 sessions même jour → 2ᵉ claim sans paliers supplémentaires (anti-redémarrage).
7. Divers : 4ᵉ action récompensable même jour → journal OK, or plafonné à 3 bases/jour (tous libellés).
8. Restaurer une sauvegarde v36 → migration 37 au boot ; pas de perte ledger.

## Références

- Brief : store `internal/mission-v1-11f-brief.md`
- Parent économie : `internal/mission-v1-11e-r2-report.md`