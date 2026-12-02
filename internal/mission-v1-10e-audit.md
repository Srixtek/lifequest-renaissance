---
cursor:
  subagentId: "bc-d20a0eff-2abf-574f-926d-1e96d261b629"
---

# V1-10E — Audit pipeline visuel (avant)

| Fichier | État pré-10E |
|---------|----------------|
| `metro.config.js` | `ogg` seulement — **pas `wasm`** |
| `app.json` | `expo-router` sans headers COOP/COEP |
| `package.json` | pas `playwright`, pas `qa:visual` |
| `scripts/visual-qa-capture.mjs` | export web **FAIL** `wa-sqlite.wasm` ; Playwright sur **mount-matrix.html Jest** (pas RN Web) |
| `qa/visual/expo-web-export.log` | erreur résolution `./wa-sqlite/wa-sqlite.wasm` |
| `qa/visual/captures/` | **0 PNG** réels |
| `app/tools/visual-preview.tsx` | `__DEV__` only |
| Android QA workflow | APK CI inchangé — hors scope captures |

**Cause racine Solution A :** Metro ne traitait pas `.wasm` comme asset → bundle web cassé. Correction doc Expo 58 + headers SAB.