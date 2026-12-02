---
cursor:
  subagentId: "bc-dda55a35-0330-5f14-8728-568eb50412e7"
---

# V1-10F-R1 — Economy correctness

**Branch:** `v1/10f-business-reliability`  
**Tests:** 1074 pass / 1 skip (+21 R1)  
**Gates:** typecheck OK · Jest OK · `expo export --platform android` OK

## R1-A — `getSharedGoldEarnedToday`

| Test | Avant | Après |
|------|-------|-------|
| A1 net éligible | OK | OK |
| A2 brut dette (net 0 + repay) | Fragile (`compensation:%` négatif) | **4** = 0 wallet + 4 repay |
| A3 annulation palier | Brut baissait si `compensation:wallet` sommé | **4** inchangé après annulation |
| A4 spend/seed hors plafond | OK | **0** |
| A5 veille UTC | Pas de borne sup. explicite | **2** (veille exclue) |
| A6 lendemain UTC | Fuite possible | **3** (lendemain exclu) |

**Fix:** `goldDailyCap.ts` — filtre par préfixes éligibles, gross = crédits positifs + repay liés, fenêtre `[utcDayStart, utcDayEnd)`.

## R1-B — `claimWeeklyQuest`

| Test | Avant | Après |
|------|-------|-------|
| B1 gold = net solde | `payout` brut | `claim.gold` = ledger net |
| B2 dette hebdo | UI = brut | **gold 0**, `goldGross` + `debtSettled` |
| B3 ledger bonus | idem brut | amount = net |
| B4 parts figées | OK | OK |
| B5 double claim | OK | OK |

**Fix:** `creditGold` structuré ; `ClaimWeeklyResult.gold` = net ; meta JSON gross/dette ; `WeeklyQuestsBlock` notification avec `bonusBreakdown`.

## R1-C — `compensateWeeklyAllocationPartial`

| Test | Avant | Après |
|------|-------|-------|
| C1 traces égales | OK si wallet seul | **6+6+6** (gross wallet+repay) |
| C2 solde 0 | `paid` = net wallet | dette = part figée |
| C3 claim 100 % dette | paid=0 → skip | trace > 0 |
| C4 replay | OK | OK |
| C5 append-only | OK | OK |

**Fix:** `paid = walletNet + sumDebtRepayForCredit(weeklyKey)`.

## R1-D — messages / service

| Test | Avant | Après |
|------|-------|-------|
| D1 cap + nominal | inféré bridge | `nonPaymentReason` service + `nominalGold` |
| D2 dette seule | inféré | explicite `debt_absorbed_only` |
| D3 brut/net | OK | OK |
| D4 courbe douce | — | `nominalGold` 6, `baseGold` < 6 |

**Fix:** `RealActionFeedback.nonPaymentReason`, `nominalGold` ; bridge priorité service ; overlay `group_already_paid`.

## Régressions alignées

- `v1-10f` F03 · `v1-09k` palier · clés `vape:*` pour brut cap.
- `v1-06j` #3 : brut cap conserve l’effort après annulation (cohérent A3).

## Fichiers modifiés

`goldDailyCap.ts`, `weeklyQuestService.ts`, `economyCompensationService.ts`, `realActionRewardService.ts`, `realActionRewardPolicy.ts`, `rewardNotificationBridge.ts`, `rewardNotificationStore.ts`, `GlobalRewardOverlay.tsx`, `WeeklyQuestsBlock.tsx`, `src/tests/v1-10fREconomyCorrectness.test.ts`, ajustements tests listés ci-dessus.