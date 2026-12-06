---
cursor:
  subagentId: "bc-266ca376-1801-57ec-97ae-eedf49e9b643"
---

# V1-11E — Équilibrage économique & simulation

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11e-report.md`

## Branche & PR

| | |
|--|--|
| Base | `v1/11d-trackers-bilan` @ `5c2ba06` (PR **#84**) |
| Branche | `v1/11e-economy-balance` |
| Stack | PR empilée sur **#84** |

## Audit & source unique

- Barèmes actions réelles : `src/domain/services/realActionRewardPolicy.ts` (`REAL_ACTION_POLICY_VERSION` **2**).
- Paliers trackers : `vapeMain.ts` / `pornMain.ts` (30 min, 2 or/palier, records listés).
- Plafond partagé : `goldDailyCap.ts` (`SHARED_DAILY_GOLD_CAP` **50**, courbe progressive V1-06J).
- Tableau exporté : `src/domain/economy/economyBaremReference.ts` → `internal/sim/v1-11e/reference-table.json` (**23** lignes).

## Choix stratégiques (mesurés)

| Stratégie plafond | 30 j × 30 actions × 2 or | Verdict |
|-------------------|--------------------------|---------|
| **A** arrêt dur à 50/j | 1500 or crédités | Trop punitif long terme |
| **B** progressive partagée (actuelle) | **1800** or | **Retenue** |
| **C** sous-cap 20/source | 600 or | Trop restrictive multi-habitudes |

Porno session 24 h continue (hors records) : **96** or nominal (48×2), **78** crédités jour 0 avec stratégie B (`internal/sim/v1-11e/porno-24h.json`). Hypothèse présentation paliers 6 h (non implémentée tracker) : **8** or — documentée pour comparaison 11E, pas de changement mécanique porno/vape.

## Implémentation 11E

- **Divers économie** : `diversEconomyScope.ts` — groupe `divers:{date}:custom:{libellé}` (1 or base / libellé / jour) ; catalogue `explicitNew` garde occurrences distinctes ; plafond journalier custom par libellé (`countActiveCompletionsForDailyScope`).
- **Pas** de reset progression, **pas** de changement montants `REAL_ACTION_BASE_GOLD`, **pas** refonte combat/royaume/XP.
- Mécaniques Vape / Sans écran : inchangées (montants inchangés).

## Simulateur

- Commande : `npm run sim:economy` (Jest + SQLite Node, services réels).
- Sorties : `internal/sim/v1-11e/` — `manifest.json`, `reference-table.json`, `cap-strategy-compare.json`, `porno-24h.json`, `sqlite-profiles.json`, `sqlite-summary.csv`, `sqlite-daily.csv`.

### Extraits profils (or total, `sqlite-summary.csv`)

| Profil | 7 j | 30 j | 90 j | 365 j |
|--------|-----|------|------|-------|
| A_occasional | 24 | 84 | 249 | 1008 |
| B_regular | 79 | 330 | 990 | 4017 |
| C_invested | 91 | 390 | 1170 | 4745 |
| D_mono_sport | 42 | 180 | 540 | 2190 |
| F_abuse_divers_labels | 42 | 180 | 540 | 2190 |

Profil F : 2 libellés custom/jour → 2×3 or ; 3e libellé distinct compte ; doublon libellé = 1 paiement (test `v1-11eEconomyBalance`).

## Tests & gates

| Gate | Résultat |
|------|----------|
| `v1-11eEconomyBalance.test.ts` + export sim | **OK** |
| Jest global | **1255** pass / 1 skip |
| typecheck | **OK** |
| `expo export --platform android` | **OK** |
| preview.19 device | **NON EXÉCUTÉ** |
| Migration destructive | **Aucune** (schéma 35 inchangé) |

## Compatibilité & reco 11F

- Chronos / historique / annulations : comportement compensation inchangé ; groupes `divers:*` remplacent `divers_activity:{id}` en base nouvelle preuve (lecture quêtes toujours `divers:{date}:{activityId}`).
- Reco 11F : quêtes perso sur preuves existantes ; ne pas dupliquer un second moteur barèmes.

## Checklist manuel

1. Divers Autre : deux libellés → deux +3 or ; même libellé → pas double or.
2. explicitNew catalogue : jusqu'à 3 or/activité si plafond le permet.
3. Bilan / trackers : pas de régression vape/porno chrono.
4. `npm run sim:economy` → fichiers JSON/CSV régénérés.