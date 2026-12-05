---
cursor:
  subagentId: "bc-b0d78a8a-86c8-51f6-a3c8-32aeeafd774f"
---

# V1-11D-R — Finalisation trackers & Bilan stats

Miroir store : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-11d-r-report.md`

## Branche & PR

| | |
|--|--|
| Base stack | PR **#83** (`v1/11c-ergonomie-design-system`) |
| Branche | `v1/11d-trackers-bilan` |
| PR | **#84** (stack sur #83) |
| Départ 11D | `869bd4b` |
| HEAD | voir `git rev-parse HEAD` après push |

## LOT A — Divers — **Réalisé**

- `diversActivities.ts` : `DIVERS_CATALOG_ACTIVITIES`, pool slots `DIVERS_SLOT_POOL_IDS` (sans `short_walk` ni `custom_other`), legacy `short_walk` conservé pour l’historique.
- `custom_other` : libellé obligatoire, longueur max `DIVERS_CUSTOM_LABEL_MAX_LEN`, doublon **par libellé** le même jour ; idempotence `client_request_id`.
- Garde catalogue : hors slots → `allowCatalog`, `explicitNew`, ou completion déjà enregistrée ce jour (y compris annulée) pour les reprises légitimes.
- UI : « Choisir une activité », recherche/filtres, « Autre activité » hors filtres, « Nouvelle activité » après succès.

## LOT B — Porno — **Réalisé**

- `PornLongRecordRail.tsx` + `pornLongRecord.ts` : barre SVG + points ; états depuis claims / pending (pas la durée seule).
- `PornLongMilestoneRail.tsx` supprimé (chips seules).
- Dashboard : `claimedRecordMinutes` pour le rail.

## LOT C — Alcool — **Réalisé**

- `getAlcoholPeriodDayCounts` : jours conso / zéro déclarés / non renseignés ; futur exclu via plage `from`→`to` avec `addDays`.
- `getAlcoholStateDistributionPercents` + KPI bilan enrichis (couverture `documented/eligible`).
- Tracker : ligne stats 7 j (conso / zéro / non renseigné).

## LOT D / E — Services & UI Bilan — **Réalisé**

- `bilanAnalyticsService` : KPI alcool détaillés ; pas de couche parallèle.
- `BilanStatsUi` : `KpiLines`, `DistributionCard`, `BilanPieChart`.
- `stats.tsx` : vue catégorie alcool avec répartition d’états ; `KpiLines` sur StatCard catégorie.

## LOT F — Tests — **Réalisé**

- `src/tests/v1-11d-rTrackersBilan.test.ts` : slots, custom x2, idempotence, vide, mig 035 sur v34 (INSERT legacy puis upgrade), alcool 7j 3z/2c/2i, rail porno.
- Ajustements non-régression : libellés KPI alcool, UI Divers « Choisir une activité », taille catalogue vs pool slots.
- Suite : **1247** pass · **1** skip · **0** fail.

## LOT G — Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | **OK** |
| `npm test` | **OK** |
| `npx expo export --platform android` | **OK** |
| `qa/visual/capture-metadata.json` | **Non modifié** |
| preview.19 device | **NON EXÉCUTÉ** (documenté) |
| Natif Android trackers | **NON EXÉCUTÉ** |

## Captures

Aucune nouvelle capture ajoutée ce run (`media/v1-11d-captures/` inchangé côté store). Regénération appareil / harness reportée.

## Métriques (formules)

- **Alcool période** : pour chaque jour local `d` dans `[from,to]` ∩ jours ≤ aujourd’hui : `conso` si somme `alcohol_mg` > 0 ; sinon `zéro` si déclaration zéro active ; sinon `inconnu`.
- **Couverture** : `documentedDays = conso + zéro` ; `eligibleDays` = jours de plage ≤ aujourd’hui.
- **Divers pool** : `diversCatalogSize()` = `DIVERS_SLOT_POOL_IDS.length` ; IDs legacy / Autre hors pool mais valides pour historique.

## Fichiers principaux modifiés

- `src/data/content/diversActivities.ts`, `diversTrackerService.ts`, `diversRepo.ts`, `DiversTracker.tsx`
- `src/domain/rules/pornLongRecord.ts`, `PornLongRecordRail.tsx`, `PornTracker.tsx`, `pornTrackerService.ts`
- `src/domain/services/bilanAnalyticsService.ts`, `bilan/BilanStatsUi.tsx`, `app/(tabs)/stats.tsx`, `AlcoholTracker.tsx`
- Tests : `v1-11d-rTrackersBilan.test.ts`, `bilanAnalytics.test.ts`, `diversTracker.test.ts`, …

## Hors périmètre respecté

Pas `main`, pas preview.20, pas barèmes 11E, pas refonte Vape / Sans écran.

## Checklist manuel

1. **Divers** : suggestions du jour → confirmer → catalogue « Choisir une activité » → Autre + libellé distinct ×2 le même jour → annuler puis reconfirmer une activité déjà vue.
2. **Porno** : session longue → rail barre/points (dispo / récupéré / prochain) cohérent avec claims.
3. **Alcool** : bilan catégorie 7j → KPI conso/zéro/inconnu/couverture + camembert états ; tracker ligne 7j.
4. **Bilan** : 3 vues, périodes, graphiques vides sans données fictives.
5. **Vape / sans écran** : smoke non-régression.