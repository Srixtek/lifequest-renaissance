---
cursor:
  subagentId: "bc-266ca376-1801-57ec-97ae-eedf49e9b643"
---

# V1-11E-R — Simulation complète & paliers porno

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11e-r-report.md`

## PR & base

| | |
|--|--|
| PR | **#85** (`v1/11e-economy-balance`), stack #84 |
| Parent 11E | `4c657ea` |
| HEAD | voir `git rev-parse HEAD` après push |

## LOT A — Simulateur (étendu)

- **Chronos réels** : profils `D_mono_vape`, `D_mono_porn`, `D_mono_screen` (services `claimVapeRewards`, `claimPornRewards`, `completeScreenChallenge`).
- **Alcool zéro** : cause 0 or = récompense seulement si `localDate <` jour logique courant (règle produit V1-06J). Sim déclare le **lendemain** → `D_mono_alcohol_zero` **7 j = 42 or** (`sqlite-summary.csv`).
- **Ventilation** : `ledgerBreakdown.ts` + CSV `sport…quest_bonus` (pas de double comptage dette).
- **Exports** : Jest → `/tmp/lq-economy-jest-export` ; officiel **`npm run sim:economy`** seulement → `internal/sim/v1-11e/` (`SIM_ECONOMY_OFFICIAL=1`).
- **Manifest** : `gitHead`, `schemaVersion` **36**, `pornDefaultTierPolicy`, profils/durées.

## LOT B — RPG (phase 1)

- Chaque run enregistre `rpg.goldBalance` ; stratégie dépense `none` documentée (forge/royaume = prochaine itération sim).

## LOT C — Plafond

- Stratégie **B** progressive inchangée (vs A/C déjà dans `cap-strategy-compare.json`).
- Jour plafond = **UTC** (`goldDailyCap` documenté) ; jour logique trackers = profil TZ.

## LOT D — Porno paliers **implémentés**

| Ancien | Nouveau |
|--------|---------|
| `legacy_30m` : palier / 30 min illimité | `mixed_v1` : 16 seuils (30–90 min puis 2h→90 j) |
| Sessions migrées | `tier_policy` **legacy_30m** (mig **036**) |
| Nouvelles sessions | `PORN_DEFAULT_TIER_POLICY = mixed_v1` |

Fichiers : `pornMain.ts`, `pornMainRepo`, `pornTrackerService`, `PornTracker.tsx`.

Exemple : 5 j session → **16** paliers mixed vs **240** legacy (test `v1-11e-rEconomySim`).

## LOT E–G (ciblé)

- Vape / sans écran : mécanique intacte, sim mono ajouté.
- Divers : groupes 11E conservés ; profil `F_abuse_divers_labels` inchangé.
- Forge/bâtiments/XP : non modifiés (hors périmètre mesure ce run).

## LOT H — Tests

- `v1-11e-rEconomySim.test.ts` (alcool, mig 036, mixed porno).
- Schéma **36** listes mig mises à jour.
- Jest **1261** pass / 1 skip.

## LOT I — Gates

| Gate | Résultat |
|------|----------|
| `npm run sim:economy` | **OK** (exports officiels régénérés) |
| typecheck | **OK** |
| expo android | **OK** |
| preview.19 | **NON EXÉCUTÉ** |

## Extraits sim (officiel)

- `D_mono_alcohol_zero` 7 j : **42** or (catégorie alcohol).
- `B_regular` 365 j : voir `sqlite-summary.csv` (ventilé sport/proches/divers).

## Checklist manuel

1. Nouveau chrono porno → paliers espacés après 2 h (UI `next` + claim).
2. Session **avant** mig → toujours comptage 30 min (legacy en base).
3. Zéro alcool : or seulement lendemain du jour déclaré.
4. `npm run sim:economy` sans `SIM_ECONOMY_OFFICIAL` ne touche pas `internal/sim/v1-11e/`.