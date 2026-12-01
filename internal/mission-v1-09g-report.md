---
cursor:
  subagentId: "bc-978f779e-eb13-518e-902f-0bd66065dfb0"
---

# Rapport mission V1-09G — Contrôle qualité final

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09g-final-quality-control` |
| **Base** | `v1/09f-reliability-visual-qa` @ `1946510` |
| **Tests** | **885** pass · **1** skip (`vapeTrackerUi`) · +24 suites 09G |
| **Gates** | `npm run typecheck` OK · `jest --runInBand` OK · `expo export --platform android` OK |
| **Expo web** | **Échec** `wa-sqlite.wasm` (inchangé) |
| **Captures** | Jest mount 12/12 · PNG Playwright **non** (paquet absent) · voir `qa/visual/` |

## Synthèse par lot

| Lot | Livré | Limites |
|-----|-------|---------|
| **A** | Harness `VisualQaHarness` + fixtures A–J · route `/tools/visual-preview` sans SQLite · `scripts/visual-qa-capture.mjs` | Pas de PNG device natif ; Expo web cassé ; Playwright non installé en devDeps |
| **B** | Vape paliers → `creditGold` + overlay dette · tests dette / sport | Porn/alcool : `addGold` conservé hors notification structurée fine |
| **C** | `fxPlayedKeys` persistés dans `log_json` · seed au chargement · son overlay par `notification.id` · `CombatFighterArt` + prefs FX | Micro-FX palier inchangés (09F) |
| **D** | Vérifications harness combat/personnage/inventaire (composants réels) | Pas d’émulateur 360/412 physique |
| **E** | Combat : 1× `getKingdomView` après action · retry chargement | Autres écrans royaux : hérités 09F |
| **F** | Tests comportementaux 09G · backup/ledger hérités preview14+ | `vapeTrackerUi` skip conservé (test toujours flaky UI) |

## Expo web — diagnostic

```text
npx expo export --platform web
→ import wa-sqlite.wasm via expo-sqlite (voir qa/visual/expo-web-export.log)
```

**Contournement QA :** harness isolé (`src/qa/`) sans `getDb` ; montages Jest ; preview dev sur Android.

## Procédure preview

```text
npm start
# Ouvrir /tools/visual-preview (__DEV__)
node scripts/visual-qa-capture.mjs
# Jest → qa/visual/mount-matrix.json + .html
```

Pour PNG : installer `playwright` puis relancer le script, ou captures manuelles sur appareil.

## Checklist test manuel

1. **Harness** : onglets A–J, bascule combat issue/simulé, overlay simulé.
2. **Combat** : après redémarrage app, reprise combat → pas de rejeu FX tour passé (clés persistées).
3. **Victoire** : teinte issue une fois.
4. **Overlay** : palier or → couper son dans réglages pendant toast → pas de nouveau son.
5. **Vape dette** : dette compensation → valider palier → overlay « Gain net » + dette si absorbé.
6. **Combat erreur DB** : message + **Réessayer** sur chargement.
7. **FX combattants** : désactiver FX visuels → bob hero arrêté.

## Fichiers principaux

`src/qa/visualFixtures.ts`, `src/qa/VisualQaHarness.tsx`, `app/tools/visual-preview.tsx`, `scripts/visual-qa-capture.mjs`, `qa/visual/*`, `src/domain/combat/combatFxPlayback.ts`, `src/domain/combat/combatLogCodec.ts`, `src/data/db/repositories/kingdomRepo.ts`, `src/domain/services/kingdomService.ts`, `GlobalRewardOverlay.tsx`, `CombatFighterArt.tsx`, `app/kingdom/combat.tsx`, `rewardNotificationBridge.ts`, `vapeTrackerService.ts`, `src/tests/v1-09g*.ts(x)`