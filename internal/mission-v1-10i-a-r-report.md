---
cursor:
  subagentId: "bc-8b8885a2-c39f-5179-802b-97e0e252535c"
---

# V1-10I-A-R — Daily product corrections (LOT 1–4)

**Branche :** `v1/10i-a-daily-acceptance` · **PR :** [#77](https://github.com/Srixtek/lifequest-renaissance/pull/77)

## LOT 1 — Navigation quotidienne

| Point | Statut | Preuve |
|-------|--------|--------|
| 7 habitudes partagées (Vape → Divers + **Pornographie**) | OK | `DAILY_HABIT_NAV_CATEGORIES` · `habitCategories.ts` |
| Personnel séparé (8ᵉ tuile) | OK | `PERSONNEL_HABIT_CATEGORY` · `goals.tsx` |
| PornTracker direct (`category=porn`) | OK | `goals.tsx` · `porn_abstinence` → `porn` |
| CategoryHeader 320/360 | OK | `useWindowDimensions` · `CategoryHeader.tsx` |
| Alcool sans « Repères santé » permanent | OK | bloc retiré · `AlcoholTracker.tsx` |

## LOT 2 — Bilan complet

| Point | Statut | Preuve |
|-------|--------|--------|
| KPI doubles par catégorie (overview) | OK | `secondaryMetricLabel` / `secondaryValue` · `bilanAdvancedService.ts` · `stats.tsx` |
| BilanCharts viewBox ≥ 320 | OK | `BilanCharts.tsx` |
| Tests SQLite valeurs exactes | OK | `v1-10iARDailyCorrections.test.ts` (sport 20 min + 2,5 km · alcool 0,4 g + jours zéro) |

## LOT 3 — Prévisualisation honnête

| Point | Statut | Preuve |
|-------|--------|--------|
| Composants prod (trackers réels) | OK | `VisualQaProdPanels.tsx` · `dailyProdMode` Vite |
| 26 PNG IA01–IA13 × 360/320 | OK | `npm run qa:visual:ia:capture` |
| Empreinte rendu | OK | `4ecf68aa3513e2f6` |

## LOT 4 — Validation

| Point | Statut | Preuve |
|-------|--------|--------|
| `v1-09gVisualQaCapture` démarre + 12 montages | OK | mock `expo-router` + `safe-area-context` |
| `qa:visual:current` strict | OK | 46 captures `current` post-commit |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest | **1169 pass / 1 skip / 0 fail** (dont **12** `v1-09gVisualQaCapture`) |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (matrice héritée) |
| `npm run qa:visual:integrity` | OK |
| `npm run qa:visual:current` | OK (46 current) |
| Vite IA capture | OK |

## Checklist test manuel

- [ ] Accueil / Quêtes : 7 pastilles + tuile Personnel séparée
- [ ] Catégorie Pornographie : en-tête « Pornographie » + tracker direct (pas sous Personnel)
- [ ] Alcool : pas de bandeau Repères santé en bas
- [ ] Bilan : tuiles avec 2 indicateurs ; clic ouvre le détail
- [ ] Prévisualisation Vite : `dailyProdMode` — trackers prod visibles
- [ ] `npm run qa:visual:current` vert au HEAD livré