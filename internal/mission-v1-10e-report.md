---
cursor:
  subagentId: "bc-d20a0eff-2abf-574f-926d-1e96d261b629"
---

# Mission V1-10E — Real Visual QA Infrastructure

| Champ | Valeur |
|--------|--------|
| **Branche** | `v1/10e-real-visual-qa` |
| **Base** | `a148bf689b7f6365a6e9368df3073456f02da9bf` (PR #71 / V1-10D-R) |
| **Solution** | **A** — Expo Web export + Playwright (wasm + COOP/COEP) |
| **Réf. PR parent** | #71 (non mergée dans main) |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npm test -- --ci` | **1025 pass / 1 skip** (113 suites) |
| `npx expo export --platform android` | OK |
| Migration **034** | Inchangée |
| `npm run qa:visual` | OK (66 PNG requis) |

## Commandes

```bash
EXPO_PUBLIC_VISUAL_QA=1 npx expo export --platform web   # inclus dans qa:visual:capture
npm run qa:visual:capture   # export + Playwright + contact sheets
npm run qa:visual           # vérifie présence captures
```

## Audit avant (résumé)

Voir `internal/mission-v1-10e-audit.md` — échec `wa-sqlite.wasm`, 0 PNG, Jest HTML matrix seulement.

## Captures (66 PNG réels)

**Pattern GitHub :**

`https://github.com/Srixtek/lifequest-renaissance/blob/v1/10e-real-visual-qa/qa/visual/captures/<ID>-<viewport>-<WxH>.png`

Exemples :

- `…/captures/A05-classic-360x800.png` — combat tour
- `…/captures/A06-tall-393x852.png` — combat victoire
- `…/captures/R11-classic-360x800.png` — overlay récompense

**Contact sheets :** `qa/visual/contact-sheets/contact-{daily,kingdom,hero,combat,stats}.png`

**Métadonnées :** `qa/visual/capture-metadata.json` · **Défauts :** `qa/visual/visual-defects.json`

## Registre défauts (extrait)

8 entrées P0–P3 documentées dans `qa/visual/visual-defects.json` (non corrigées dans cette mission).

## Limites vs Android

- RN Web, pas Hermes device ; fixtures pour écrans DB-dépendants.
- Délai bootstrap sqlite wasm web (~10–15 s).
- Pas d’émulateur / Maestro (Solution C non requise).

## Fichiers modifiés / ajoutés

- `metro.config.js`, `app.json`, `package.json`
- `src/qa/visualCaptureManifest.ts`, harness + `visual-preview.tsx`
- `scripts/visual-qa-capture.mjs`, `qa-visual-verify.mjs`, `generate_visual_qa_contact_sheets.py`
- `qa/visual/**` (66 captures + README + defects)
- `src/tests/v1-10eVisualQaInfra.test.ts`

## Miroir store

`/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/internal/mission-v1-10e-report.md`