---
cursor:
  subagentId: "bc-6115f819-3ccf-5966-b83f-8323cb72379f"
---

# V1-10F-R2 — Trackers, statistics & save integrity

**Branch:** `v1/10f-business-reliability` · **PR:** [#73](https://github.com/Srixtek/lifequest-renaissance/pull/73)  
**Gates:** typecheck OK · Jest **1098 pass / 1 skip** (+24 R2) · `expo export --platform android` OK

## R2-A — Alcool atomique add/edit

| Test | Avant | Après |
|------|-------|-------|
| A1–A6 | Couverture partielle `alcoholTracker` | **OK** — événements, idempotence, edit/cancel, zéro révoqué |
| A7 abstinence dans tx | `closeAlcoholAbstinence` **après** commit | **OK** — `reconcileAbstinenceSessionsOnConsumptionInTx` dans la même transaction |

**Fix:** `alcoholTrackerService.ts` — abstinence réconciliée dans `addConsumption` / `editConsumption` avant fin de tx.

## R2-B — Consommation rétroactive & paliers

| Test | Avant | Après |
|------|-------|-------|
| B1 active → drank | OK | OK |
| B2 volontaire longue + conso rétro | Session non raccourcie | **ended_at** = conso, **duration_sec** = 3 h |
| B3 paliers payés | Non invalidés | **0** claim `granted_gold>0`, duration **2 h** |
| B4–B5 | — | OK |

**Fix:** `reconcileAbstinenceSessionsOnConsumptionInTx` + `listVoluntaryClosedSessionsContainingInstant` ; invalidation claims via `reverseSessionClaims`.

## R2-C — Audit trackers

| Avant | Après |
|-------|-------|
| F09 grep `withExclusiveTransaction` | Tests vape declare / porn close / sport clientRequestId / écran double close |

## R2-D — `alcool_grams` & zéros

| Cas | Avant | Après |
|-----|-------|-------|
| Zéro déclaré | `null` | **0** g |
| Aucune donnée | `null` | `null` |
| Bière 250 ml 5 % | mg→g | **10** g |

**Fix:** `bucketMetricForEvolutionId` compte `alcohol_zero_days` actifs sans consommation.

## R2-E — Dates logiques vs substr

| Zone | Avant | Après |
|------|-------|-------|
| KPI / évolution sessions | `substr(started_at,1,10)` | Fenêtre UTC overlap (`bilanLogicalSession`) |
| Proches période | substr `called_at` | **`local_date`** |
| Overview KPI proches | substr | **local_date** |

**Fichiers:** `bilanAdvancedService.ts`, `bilanLogicalSession.ts`

## R2-F — Sessions multi-jours

Convention : session compte dans un bucket si `started_at < fin_jour_logique` ET `ended_at ≥ début_jour_logique`. Test F1 : session 22h→10h présente buckets **2026-03-10** et **2026-03-11**.

## R2-G — QA19 riche

| Avant (F12) | Après |
|-------------|-------|
| 77 or, ledger count | Or **420**, éclats **12**, dette **8**, forge/skill/combat, double import sans ledger en plus, **fk_check** vide |

## R2-H — Économie résiduelle (lot 10I)

| Écart | Détail |
|-------|--------|
| Matrice F06 E–K | Toujours héritée `preview14–18` / `v1-09k-r`, non dupliquée en 10F-R2 |
| `countRealActionProofsInPeriod` / quêtes | `substr(occurred_at/claimed_at)` = jour **UTC**, pas jour logique profil |
| `getPornCategoryKpis` | Encore `substr` sur sessions closed |
| `trackerMonthVisualsService` / `trackerDayDetailService` | `substr(ended_utc)` pour sans-écran mois |
| Recapture PNG 10F | Non relancée (hors scope) |

## Fichiers modifiés

`alcoholTrackerService.ts`, `alcoholAbstinenceService.ts`, `alcoholAbstinenceRepo.ts`, `bilanAdvancedService.ts`, `bilanLogicalSession.ts`, `v1-10fR2TrackersSaveIntegrity.test.ts`, `v1-10fBusinessReliability.test.ts`