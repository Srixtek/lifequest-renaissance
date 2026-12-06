# V1-11E-R2 — Finalisation économique & RPG sim

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11e-r2-report.md`

## PR

| | |
|--|--|
| PR | **#85** (`v1/11e-economy-balance`) |
| HEAD | `git rev-parse HEAD` après push |
| Parent R | `6f0cca50bf4f5595626713903268934a1414f6b2` |

## Matrice exigences

| Exigence | Statut | Preuve |
|----------|--------|--------|
| A1 — mixed_v1 sans fallback legacy après 90 j | OK | `pornMain.ts` (`allTiersReached`, `compactTierTimeline`) ; `v1-11e-r2EconomySim.test.ts` |
| A2 — table paliers mixed_v1 | OK | `porn-mixed-v1-tiers.json`, `pornoTheoretical.pornMixedV1TierGoldTable()` |
| A3 — sim continue vs redémarrages | OK | test « porno — session continue vs redémarrage abuse » |
| A4 — mig 036 / legacy sessions | Inchangé | mig **036**, `tier_policy` legacy lignes existantes |
| A5 — `claimOfferTexts` policy | OK | `tierPolicy` sur `ClaimPreview` + `PornTracker.tsx` |
| B1 — écran durée réelle | OK | `completeScreenChallenge` + `endedUtc` ; sim `runScreenEligible` |
| B2 — vape cycle close + claim | OK | `closeVapeMainVoluntary` puis `claimVapeRewards` dans sim |
| B3 — quêtes ledger | OK | `dailyQuestSim.ts` ; `B_regular` / `C_invested` ; `quest_base`/`quest_bonus` > 0 |
| B4 — profils régulier/investi | OK | `sqlite-summary.csv` (`B_regular`, `C_invested`) |
| B5 — alcool date crédit exports | OK | champ `alcoholCreditLocalDate` dans `sqlite-daily` (JSON profils) |
| C — cap B vs fini D | OK | `strategyD_finiteAbsoluteMax` + compare manifest |
| C — divers occurrence après annulation | OK | `countCompletionsForActivityOnDate` ; test divers R2 |
| C — divers 3–100 libellés | OK | profil `F_abuse_divers_labels` étendu (sim) |
| D — RPG services réels | OK | `rpgSpendProfile.ts`, snapshot level/xp/shards/bâtiments/forge/campagne |
| D — 3 stratégies dépense 365 j | OK | `rpg-spend-365d.json` (S0/S1/S2 × A/B/C) |
| E — avant/après | OK | voir tableau ci-dessous |
| F — tests brief | OK | `v1-11e-r2EconomySim.test.ts` (+ R) |
| G — `npm run sim:economy` officiel | OK | `internal/sim/v1-11e/` régénéré |
| G — Jest n'écrase pas exports sans flag | Inchangé | `SIM_ECONOMY_OFFICIAL=1` |

## LOT E — Avant / après (même scénarios, S0_hoard)

| Profil | Durée | Indicateur | 11E-R (réf.) | 11E-R2 |
|--------|-------|------------|--------------|--------|
| `D_mono_alcohol_zero` | 7 j | total or | 42 | 42 (inchangé) |
| `D_mono_screen` | 7 j | catégorie screen | 0 | > 0 (fix durée) |
| `B_regular` | 7 j | quest_bonus | 0 | 24 (flux quêtes) |
| `B_regular` | 365 j | total or | ~habitudes seules | 4041 (habitudes + quêtes) |

Changements attendus : écran et quêtes ; paliers porno UI sans palier fantôme ; RPG mesuré via colonnes `rpg_*` et `rpg-spend-365d.json`.

## Fichiers modifiés (principaux)

- `src/domain/rules/pornMain.ts` — fin timeline mixed_v1, textes claim
- `src/domain/services/diversTrackerService.ts` + `diversRepo.ts` — occurrenceIndex
- `src/domain/services/challengeService.ts` — `endedUtc` écran
- `src/simulation/economySim/*` — quêtes, RPG, sim profils
- `src/domain/economy/capStrategyCompare.ts` — stratégie D finie
- `src/tests/v1-11e-r2EconomySim.test.ts`

## Gates

| Gate | Résultat |
|------|----------|
| Jest | **1269** pass / 1 skip |
| typecheck | OK |
| `npm run sim:economy` | OK (~19 s) |
| preview.20 | **NON EXÉCUTÉ** |

## Checklist manuel

1. Porno mixed_v1 longue durée → UI « Tous les paliers atteints », pas de palier 120 h fantôme.
2. Défi sans écran ≥ 15 min → or base écran.
3. Mission du jour acceptée → action réelle → claim → `wallet_ledger` quest.
4. Divers : annuler puis reconfirmer (catalogue explicitNew) → 2e groupe evidence `:2`.
5. `npm run sim:economy` met à jour `internal/sim/v1-11e/` ; Jest seul ne le fait pas.

## Réserves

Sauvegarde / migration **036** : pas de remapping index claims porno. Natif non exécuté ici.