# V1-11F-R — Finalisation quêtes personnelles

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11f-r-report.md`

## Départ & PR

| | |
|--|--|
| PR | **#86** — `v1/11f-personal-quests` |
| Base | `#85` / `v1/11e-economy-balance` |
| HEAD départ | `9c39bf2f72bdf894b5be108662cff68e02b58bd0` |
| HEAD livraison | `691cd854900fb5792eceb0caa3be77f5ae2ad83f` |

Checkpoint économique **11F-0** inchangé.

## Matrice exigences

| Lot | Exigence | Statut | Preuve |
|-----|----------|--------|--------|
| 0A | Tables perso dans backup + digest | OK | `backupManifest.ts`, `backupService` WIPE_ORDER |
| 0B | Tests export/restore + v36→037 | OK | `v1-11f-r-backup.test.ts` |
| A1 | Clé hebdo ISO (pas mois) | OK | `personalQuestOccurrence.ts`, test ISO |
| A2 | Clés stables permanent / pas multi-instance | OK | `perm:n`, garde `activeInstanceId` |
| A3 | Archive ferme carte + historique | OK | `archivePersonalQuest` transaction |
| A4 | Pas re-confirm claimed/failed | OK | gardes `confirmPersonalQuestManual` |
| B | Formulaire création (plus d'exemple) | OK | `PersonalQuestCreateForm.tsx` |
| C | Chrono start/finish persistant | OK | `start/finishPersonalQuestTimer` + test backup |
| D | Habitudes + anti double preuve | Partiel | sélecteur `sport_session` / divers ; `isEvidencePaid` au claim |
| D3 | Annulation preuve + compensation | Inchangé | politique trackers existante |
| E1 | Claim perso + cap 50/72 | OK | branche `PERSONAL_QUEST_TEMPLATE_ID` + test cap 72 |
| E2 | Barème 4/8/12 | OK | inchangé `personalQuestReward.ts` |
| E3 | Porno mixed_v1 | OK | hérité 11F-0 |
| F | Pause / archive / filtres FR | OK | `PersonalQuestsBlock` filtres + pause/reprise |
| G | Bilan `personal_quest_history` | OK | `countPersonalQuestCompletionsInPeriod` |
| H | Sim profils perso dédiés | Partiel | exports 11E protégés ; pas nouveau profil sim perso |
| I | Tests 1–24 | Partiel | 6 tests R + 3 tests 11F ; liste complète non exhaustive |
| J | Rendu | OK | UI formulaire + cartes (pas capture device) |
| K | Gates + rapport | OK | ce document |

## Fichiers modifiés (principaux)

- `backupManifest.ts`, `backupService.ts` — LOT 0
- `personalQuestOccurrence.ts`, `personalQuestService.ts` — cycle de vie
- `renewableQuestService.ts` — cap partagé perso, abandon sans spawn
- `PersonalQuestCreateForm.tsx`, `PersonalQuestsBlock.tsx` — UI
- `bilanAdvancedService.ts` — KPI quêtes perso
- Tests : `v1-11f-r-backup.test.ts`, `v1-11f-r-occurrence-economy.test.ts`, `backupV02.test.ts`

## Limites / suite 11G

- Profil simulateur « quêtes perso + abus » non ajouté (réserve sim 11H inchangée).
- Annulation de réalisation manuelle et édition complète (récurrence mois jour N) à approfondir.
- Tests comportementaux I restants (navigation tracker habitude, multi-quêtes même preuve).
- Capture écran device non réalisée.

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest complet | **1284** pass / 1 skip |
| Backup + mig tests | inclus Jest |
| `npm run sim:economy` (`SIM_ECONOMY_OFFICIAL=1`) | OK |
| `expo export --platform android` | OK |
| preview.20 / main / 11G | **NON** |

## Checklist manuelle

1. Objectifs → Nouvelle quête : formulaire complet, erreur garde les champs.
2. Récurrente hebdo : deux semaines ISO → deux activations possibles.
3. Chrono : lancer → attendre cible → terminer → réclamer.
4. Habitude liée : action tracker → claim bonus sans 2ᵉ quête sur même preuve.
5. Pause / reprise / archive : carte active fermée, pas d'or fantôme.
6. Bilan période : ligne « Quêtes perso réussies » > 0 après claim.
7. Export `.lqbackup` → restore : définitions + historique présents.
8. Restore sauvegarde sans tables perso (v36) → migration 037 au boot.

## Références

- `internal/mission-v1-11f-report.md` (MVP)
- `internal/registry/v1-11h-sim-reserves.md` (inchangé)