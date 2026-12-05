---
cursor:
  subagentId: "bc-b0d78a8a-86c8-51f6-a3c8-32aeeafd774f"
---

# V1-11D — Trackers, calendriers, Bilan

Store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11d-report.md`  
Captures : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/v1-11d-captures/`

## Branche & PR

| | |
|--|--|
| Base | `v1/11c-ergonomie-design-system` @ `7e64c19` |
| Branche | `v1/11d-trackers-bilan` |
| Stack | PR **#83** |
| HEAD | voir `git rev-parse HEAD` |

## Cartographie courte

| Habitude | Existant | Correctifs 11D | Données |
|----------|----------|----------------|---------|
| Vape | Chrono + calendrier repliable 11C-R | **Non-régression** (tests UI inchangés) | Inchangé |
| Sans écran | Moteur sessions | **Non-régression** (pas de refonte) | Inchangé |
| Alcool | Saisie + `TrackerMonthCalendarSection` | Calendrier repliable ; détail jour (`TrackerDayDetailBlock`) ; historique sans doublon chips 7j | Ledger / zéro explicite |
| Porno | Chrono + claims | Rail repères longue durée (j+h) ; calendrier repliable | Sessions / paliers |
| Divers | Catalogue + calendrier | Recherche + filtre thème ; **Autre activité** + `custom_label` (mig 035) | Completions |
| Bilan | 3 vues + RN SVG charts | `BilanStatsUi` : PeriodSelector, StatCard, ChartCard, CalendarLegend | Agrégations SQL existantes |

## Implémentations prioritaires

### Alcool — **Implémenté**
- `trackerDayDetailService` branche `alcohol` (consommations + zéro déclaré ≠ inconnu).
- UI : calendrier mensuel en `CollapsibleSection` ; sélection jour via calendrier ; détail sous grille.

### Porno — **Implémenté**
- `PornLongMilestoneRail` : repères 1j / 2j / 3j / 7j (présentation, `formatDuration`).
- Calendrier repliable (aligné vape/alcool).

### Divers — **Implémenté**
- Migration **035** : `divers_completions.custom_label`.
- Activité catalogue `custom_other` + champs UI libellé + recherche / filtres thème.

### Bilan — **Implémenté**
- `src/design-system/bilan/BilanStatsUi.tsx` (composants stats DS).
- `stats.tsx` : PeriodSelector, StatCard, ChartCard, CalendarLegend.
- Lib graphique : **RN SVG** existante (`BilanCharts`) — pas de nouvelle dépendance.

## Tests — **Vérifié**

- `src/tests/v1-11dTrackersBilan.test.ts` (alcool zéro/inconnu, divers custom, porno format, bilan KPIs).
- Suite complète : **1239** pass · **1** skip · **0** fail.
- Migrations : listes version mises à jour pour schéma **35**.

## Gates

| Gate | Résultat |
|------|----------|
| typecheck | **OK** |
| Jest | **OK** |
| `npx expo export --platform android` | **OK** |
| `qa/visual/capture-metadata.json` | **Non modifié** (pas de capture harness ce run) |
| preview.19 device update | **NON EXÉCUTÉ** |
| Natif Android trackers | **NON EXÉCUTÉ** |

## Captures

Dossier store `media/v1-11d-captures/` : **vide** — pas d’écrasement metadata QA ; regénération locale / appareil recommandée.

## Réserves héritées (registre 11H)

A `recoveryBlocked` layout · B physical SQLite recovery · C refresh éco vs refresh — **non traités** (hors blocage écrans 11D).

## Hors périmètre respecté

Éco 11E, quêtes perso 11F, preview.20, Skia.

## Checklist manuel

1. Alcool : calendrier → jour → détail ; « aucune boisson » ≠ jour vide.
2. Porno : chrono actif → repères longue durée en j+h.
3. Divers : catalogue → filtre → « Autre activité » + libellé → historique.
4. Bilan : 3 onglets, périodes, légende calendrier, graphiques vides sans données fictives.
5. Vape / sans écran : smoke chrono + récompense (non-régression).