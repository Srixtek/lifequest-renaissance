---
cursor:
  subagentId: "bc-03e031e6-ad01-5307-821b-5d1f21dbf261"
---

# Mission V1-10E-R — Captures exploitables et conformes

| Champ | Valeur |
|--------|--------|
| **Branche** | `v1/10e-real-visual-qa` |
| **PR** | [#72](https://github.com/Srixtek/lifequest-renaissance/pull/72) |
| **Solution** | Expo Web + Playwright (wasm, COOP/COEP) |

## Gates (post-capture)

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npm test -- --ci` | **1030 pass / 1 skip** |
| `npx expo export --platform android` | OK |
| `npm run qa:visual` | OK (**86 PNG**) |

## Captures par render type

| Type | Nombre |
|------|--------|
| `fullPage` | 66 |
| `scroll-section` | 12 |
| `viewport` (4 classes) | 8 |
| **Total** | **86 |

## Comptage écrans

| Métrique | Valeur |
|----------|--------|
| Écrans distincts (`VisualQaScreenId`) | 12 |
| Entrées matrice (`captureKind`) | **33** id · **86** PNG |
| `production-component` | 33 / 33 |
| `production-route` | 0 (harness web) |
| `placeholder` restants (obligatoires) | **0** |

## Liens PNG (GitHub)

Pattern :

`https://github.com/Srixtek/lifequest-renaissance/blob/v1/10e-real-visual-qa/qa/visual/captures/<ID>-<viewport>-<W>x<H>.png`

Exemples :

- [A01-classic-360x800.png](https://github.com/Srixtek/lifequest-renaissance/blob/v1/10e-real-visual-qa/qa/visual/captures/A01-classic-360x800.png) — accueil prod
- [SC06-tall-393x852.png](https://github.com/Srixtek/lifequest-renaissance/blob/v1/10e-real-visual-qa/qa/visual/captures/SC06-tall-393x852.png) — actions combat
- [C04-tall-393x852.png](https://github.com/Srixtek/lifequest-renaissance/blob/v1/10e-real-visual-qa/qa/visual/captures/C04-tall-393x852.png) — rodeur

Contact sheets : `qa/visual/contact-sheets/` (+ `contact-combat-assets.png` audit Kenney).

Métadonnées : `qa/visual/capture-metadata.json` (sha, hash PNG, scrollY, assertions).

## Limites honnêtes

- Scroll markers **SC01** (forge bas) et **SC05** (bilan) parfois absents sur RN Web si SQLite/forge lent → capture viewport de repli + assertion `scroll-marker-missing` dans metadata.
- Pas de navigation `/camp` native en capture : composants prod dans harness + seed `visualQaSeed.ts`.
- Thème alternatif / grande police : non automatisé (hors délai faisable).
- Android prod inchangé (`EXPO_PUBLIC_VISUAL_QA` build web uniquement).

## Fichiers clés

- `src/qa/visualQaConfig.ts`, `visualQaSeed.ts`, `VisualQaProdPanels.tsx`
- `app/_layout.tsx` (spinner bypass QA export)
- `scripts/visual-qa-capture.mjs`, `qa-visual-verify.mjs`
- `qa/visual/visual-qa-config.json`, `visual-defects.json` (sections A–D)