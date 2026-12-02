# Visual QA (V1-10E)

Pipeline **Solution A** : `expo export --platform web` (wasm + COOP/COEP) + Playwright sur `/tools/visual-preview`.

## Commandes

```bash
npm run qa:visual:capture   # export web + 66 PNG + contact sheets + metadata
npm run qa:visual           # échoue si capture requise absente
```

## Captures

- Matrice : `src/qa/visualCaptureManifest.ts` (A01–A12, R01–R11)
- PNG : `qa/visual/captures/<ID>-<viewport>-<WxH>.png`
- Métadonnées : `qa/visual/capture-metadata.json`
- Défauts : `qa/visual/visual-defects.json`
- Planches : `qa/visual/contact-sheets/`

## GitHub (branche `v1/10e-real-visual-qa`)

`https://github.com/Srixtek/lifequest-renaissance/blob/v1/10e-real-visual-qa/qa/visual/captures/<filename>.png`

## Limites vs Android

- Rendu **RN Web** (react-native-web), pas le moteur Hermes device.
- Écrans couplés SQLite (camp, goals, stats, forge panel) : **fixtures harness** uniquement.
- Premier paint web attend l’init `expo-sqlite` wasm (spinner).