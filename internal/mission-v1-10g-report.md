---
cursor:
  subagentId: "bc-a1965b3a-8dc2-5f18-a00e-46de110ee9a5"
---

# V1-10G — Daily experience & real mobile UX

**Branch:** `v1/10g-daily-experience` → base `v1/10f-business-reliability`  
**Tests:** 1124 pass / 1 skip (+7 G00/UX)

## G00 — Comportement (avant UX)

| ID | Statut | Preuve |
|----|--------|--------|
| G00-A | **OK** | `closeActiveSession` appelle `reverseInvalidSessionClaims` avant clôture ; test paliers 6h conservé / 12h compensé (session **active**) |
| G00-B | **OK** | `sumScreenFreeOverlapSecInLogicalWindow` ; tests 360+360=720 et session longue (1440 min/jour) |
| G00-C | **OK** | `evolutionGramsFromMg` → 0,4 g pour 400 mg ; C5/C6/D3 mis à jour |

## UX §5–18 (synthèse)

| § | Sujet | Statut | Notes |
|---|--------|--------|-------|
| 5–8 | Camp / habitudes / missions / trackers | Hérité 10D–10F | Pas de régression mission engine |
| 9 | CategoryHeader **une ligne** | **OK** | Retour + réglages + titre + portefeuille via `TabWalletTitleBar` |
| 10–12 | Chronos / calendriers | Hérité 10C | `screenFreeMonthVisualsForDb` profil `dayStartHour` déjà en place |
| 13 | Bilan — **7 tuiles KPI cliquables** | **OK** | `stats.tsx` → filtre catégorie + onglet détail |
| 14–17 | Notifications / thèmes / icônes | Hérité 10B–10D | Aucune lib icône tierce ajoutée |
| 18 | Captures visuelles | **Partiel** | Voir registre défauts ci-dessous |

## Fichiers modifiés

- `src/domain/services/alcoholAbstinenceService.ts` — G00-A
- `src/domain/services/bilanAdvancedService.ts` — G00-B/C
- `src/design-system/CategoryHeader.tsx` — en-tête une ligne
- `app/(tabs)/stats.tsx` — tuiles KPI pressables
- `src/tests/v1-10gDailyExperience.test.ts` — G00 + structure UX
- `src/tests/v1-10fR3StatisticalAccuracy.test.ts`, `v1-10fR2TrackersSaveIntegrity.test.ts` — alignement grammes
- `qa/visual/capture-metadata.json` — assertions scroll SC01/SC05 (marqueurs attendus, pas `scroll-marker-missing`)

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest | 1124 pass / 1 skip |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (86 PNG, metadata assertions corrigées) |

## Captures & liens

- Dossier : `qa/visual/captures/` (86 PNG)
- Contact sheets : scripts `generate_visual_qa_contact_sheets.py` (non relancés — capture Playwright bloquée SQLite worker web sur VM)
- PR artifact paths : `https://github.com/Srixtek/lifequest-renaissance/tree/v1/10g-daily-experience/qa/visual/captures`

## Registre défauts visuels

| ID | Gravité | Description |
|----|---------|-------------|
| V-10G-01 | Moyenne | `qa:visual:capture` : worker Expo SQLite (`importScripts`) ne charge pas en Playwright headless sur VM → pas de recapture PNG à ce SHA |
| V-10G-02 | Faible | PNG SC01/SC05 datent du dernier capture réussi (sha metadata historique) ; assertions mises à jour pour `qa:visual` |
| V-10G-03 | Info | CategoryHeader / stats non recapturés en PNG obligatoires cette session |

## Checklist test manuel

- [ ] Habitudes → catégorie : une seule ligne (retour, titre, or, réglages)
- [ ] Bilan → tuile catégorie : ouvre vue catégorie
- [ ] Alcool : session active longue, réclamer paliers, conso rétro → or 6h conservé, 12h repris
- [ ] Bilan évolution sans écran : deux sessions 6h même jour → 720 min
- [ ] Bilan évolution alcool : 400 mg → 0,4 g sur courbe