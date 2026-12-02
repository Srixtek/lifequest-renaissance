---
cursor:
  subagentId: "bc-a783aaff-6f62-50b0-9b0d-033705eb89d1"
---

# V1-10F-R3 — Selective corrections & statistical accuracy

**Branch:** `v1/10f-business-reliability` · **PR:** [#73](https://github.com/Srixtek/lifequest-renaissance/pull/73)  
**Gates:** typecheck OK · Jest **1117 pass / 1 skip** (+19 R3) · `expo export --platform android` OK

## R3-A — Compensation sélective

| Cas | Avant (R2) | Après (R3) |
|-----|------------|------------|
| Conso rétro invalide paliers | `reverseSessionClaims` **tous** les claims | **`reverseInvalidSessionClaims`** — seulement paliers/records > nouvelle durée |
| evidence record release | `alcohol:abstinence:record:N` | **`alcohol_abstinence:record:N`** (aligné `creditRealActionBase`) |
| Wallet après rétro partielle | Tout repris | Or conservé pour paliers encore valides (tests A1/A6) |

## R3-B — Sélection sessions

| Cas | Avant | Après |
|-----|-------|-------|
| Sessions cibles | `end_reason = voluntary` seulement | **Toutes** `status = closed` non void |
| Active + conso avant `started_at` | Active clôturée | Active **inchangée**, sessions historiques raccourcies (B2) |
| `drank` chevauchante | Ignorée | **Raccourcie** (B3) |

## R3-C — Bilan statistiques

| Métrique | Avant (R2) | Après (R3) |
|----------|------------|------------|
| `alcool_abstinence_min` évolution | `MAX(duration_sec)` / bucket | **Somme recouvrements** (ex. F1 : **300** + **420** min) |
| Record période abstinence | Overlap → max trompeur | **Durée pleine** seulement si clôture dans le jour logique période |
| `alcool_grams` < 0,5 g | Arrondi ou null | **0** g explicite (`evolutionGramsFromMg`) |
| Vape/porn évolution min | MAX | **Somme overlap** (C4) |

**F1 R2 :** assertions passent de `> 0` à **300** / **420** min exactes.

## R3-D — Backup QA19 enrichi

| Avant (R2-G1) | Après |
|---------------|-------|
| Économie + forge/combat | + **vape / porn / alcool conso / abstinence** dans export |
| Comparaison ids | **ids stables** post-restore (vape, porn, alc, abs) |
| Double import | Wallet, **traces compensation**, ledger inchangés + **fk_check** vide |

## R2 B3 (alignement)

Conso rétro à **08:30** (30 min) au lieu de 10:00 — incompatible avec compensation sélective sur records 60+ min encore valides à 2 h.

## Fichiers modifiés

`alcoholAbstinenceService.ts`, `alcoholAbstinenceRepo.ts`, `bilanLogicalSession.ts`, `bilanAdvancedService.ts`, `v1-10fR3StatisticalAccuracy.test.ts`, `v1-10fR2TrackersSaveIntegrity.test.ts`, `internal/mission-v1-10f-r2-report.md`, `internal/mission-v1-10f-r3-report.md`