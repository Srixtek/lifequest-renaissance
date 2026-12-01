---
cursor:
  subagentId: "bc-956b23e8-0624-5d1a-948b-a82aea2ab6ac"
---

# Rapport mission V1-09I — Final fix & cleanup

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09i-final-fix-cleanup` |
| **Base** | `v1/09h-final-preflight` @ `3dbecd1c0ebf9b4c2229e82d7fd53a772f3c03ab` |
| **Tests** | **899** pass · **1** skip (`vapeTrackerUi`) · +7 tests 09I |
| **Gates** | `npm run typecheck` OK · `jest --runInBand` OK · `expo export --platform android` OK |
| **Migration** | **034** inchangée |

## Verdict preview.18

**GO technique (gates)** — lots 1→7 traités dans ce passage ; migration 034 et comportements 09H préservés.

**LIMITES** — pas de validation visuelle device / Playwright ; Expo web `wa-sqlite.wasm` toujours cassé (hors scope).

---

## Lot 1 — FX (blocking QA : combat)

| Avant | Après | Test | QA |
|-------|-------|------|-----|
| `snapshotSeq` / `lastFx` rejouaient des FX au reload | Lecture **uniquement** via `freshFxPlayback` ou issue filtrée sur reload | `v1-09iFinalFixCleanup`, `v1-09h` (no snapshotSeq) | **Bloquant** |
| `onFxKeysPlayed` inline → useEffect annulé | `useCallback` + `useMemo` dans `combat.tsx` | source test 09I | **Bloquant** |
| Floats centrés | Hero vs ennemi (`floatHero` / `floatEnemy`) | manuel arène | Non-bloquant |
| Timers dismiss imbriqués | `clearDismissTimers()` + `hideTimer` | manuel overlay | Non-bloquant |
| Micro-FX palier à 0 or cap | `playMilestoneConfirmFx` si cap atteint | chrono claim | Non-bloquant |

Fichiers : `CombatPanel.tsx`, `combat.tsx`, `rewardNotificationStore.ts`, `rewardNotificationBridge.ts`

## Lot 2 — Économie (blocking : or/dette)

| Avant | Après | Test | QA |
|-------|-------|------|-----|
| Porn/alcool `addGold` sans net/dette | `creditGold` + `grossGold`/`debtAbsorbed` sur `ClaimResult` | source + SQLite dette | **Bloquant** |
| UI sans breakdown dette | `notifyChronoGoldClaim` avec gross/debt (porn/alcool) | manuel overlay | **Bloquant** |
| Adaptive porn `addGold` | `creditGold` net | hérité 09G | Non-bloquant |
| Tx OK + `refresh` KO = erreur seule | Message « action enregistrée » + `load` retry | character/forge/kingdom/combat | **Bloquant** |

Fichiers : `pornTrackerService.ts`, `alcoholAbstinenceService.ts`, `adaptiveChallengeService.ts`, `PornTracker.tsx`, `AlcoholAbstinencePanel.tsx`, `character.tsx`, `ForgeEquipmentPanel.tsx`, `useKingdomScreen.ts`, `combat.tsx`

## Lot 3 — Ergo (non-bloquant sauf équipement)

| Avant | Après | Test | QA |
|-------|-------|------|-----|
| Accueil : double lien Chronos | Chronos masqué si résumés chrono visibles ; focus load fusionné | manuel camp | Non-bloquant |
| Chrono 0 s → « prêt » | `0:00` si session active | `CampChronoSummaries` | Non-bloquant |
| Pas de sans-écran accueil | Ligne « Sans écran » si objectif actif | manuel camp | Non-bloquant |
| Paper doll taille fixe | `onLayout` → `portraitSize` / slots scalés | tests 09E/F mis à jour | Non-bloquant |
| Équipement reste inventaire | Retour onglet personnage + label FR slot | source 09I | **Bloquant** |
| Stats 9sp sous tuiles inv. | Retirées | visuel inventaire | Non-bloquant |
| `DetailSheet` actions hors scroll | Actions dans `ScrollView` | petit écran | Non-bloquant |
| Combat triple PV/nom | Bandeau PV num. et titre doublon retirés | manuel combat | Non-bloquant |

## Lot 4 — Assets & FX palier

| Avant | Après | Test | QA |
|-------|-------|------|-----|
| Hash sprites ennemis | `ENEMY_SPRITE_BY_ID` explicite | source 09I | Non-bloquant |
| Micro-FX seulement si or > 0 | FX aussi si `capReached` | notify bridge | Non-bloquant |

## Lot 5 — Copy

| Avant | Après | QA |
|-------|-------|-----|
| Raretés EN forge | `FORGE_RARITY_LABELS` FR | Non-bloquant |
| Subtitle combat meta | « Arène, campagne ou entraînement » | Non-bloquant |
| Toasts succès persistants | Auto-clear 3.6s (erreurs gardées) sur `character` | Non-bloquant |

## Lot 6 — Perf

| Avant | Après | QA |
|-------|-------|-----|
| Bob combattants hors focus | `visualFxLive` + `useIsFocused` combat | Non-bloquant |
| Rechargements camp empilés | Un `useFocusEffect` chaîne refresh + whatToDo | Non-bloquant |

## Lot 7 — Tests & validation

- `src/tests/v1-09iFinalFixCleanup.test.ts` — FX source, économie, backup/fk 034
- Régressions 09D/E/F alignées (plus de `lastFx` / `size={120}`)
- **Honnêteté** : Jest + SQLite ≠ rendu production ; harness inchangé ; pas d’APK

## Checklist test manuel

1. Arène : attaque → FX immédiat ; quitter/revenir → pas de rejeu tour passé.
2. Victoire fraîche : séquence complète ; reload → teinte issue seule.
3. Porn/alcool : valider palier avec dette → overlay brut/net/dette.
4. Héros : slot vide → inventaire → équiper → retour personnage.
5. Camp : chronos + priorités sans double « Chronos » ; 0:00 sur chrono actif.
6. Forge : forger OK puis mode avion refresh → message partiel, données forge à jour après réessai.

## Contraintes

Pas de nouvelle mécanique · pas d’APK · pas d’auto-merge · migration **034** intacte · pas de réparation Expo Web.