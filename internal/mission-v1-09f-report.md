---
cursor:
  subagentId: "bc-6f351501-b45b-5a75-9ca3-ee2ae3c7302b"
---

# Rapport mission V1-09F — RELIABILITY, FX & VISUAL QA

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09f-reliability-visual-qa` |
| **Base** | `v1/09e-product-finishing` @ `5131ed4` |
| **Tests** | **861** pass · **1** skip · +15 `v1-09fReliabilityVisualQa` (1 suite sqlite si Node sqlite absent) |
| **Gates** | `npm run typecheck` OK · `jest` OK · `npx expo export --platform android` OK |
| **Expo web** | **Échec** `wa-sqlite.wasm` (voir § Lot E) |
| **APK / merge** | Non |

## Synthèse par lot

| Lot | Livré | Honnêteté |
|-----|-------|-----------|
| **A** | `creditGold` brut/net/dette · overlay structuré · stocks potions combat · `kingdomUiLock` · retry forge | Dette visible seulement quand `creditGold` / `baseBreakdown` alimenté (base actions réelles ; bonus quête détaillé prêt via `creditQuestBonusDetailed`) |
| **B** | Kinds FX étendus · `buildCombatFxSequence` · playback module · lunge / halo / floats / issue | Pas de sprites strike dédiés ; cinématique limitée |
| **C** | Overlay son/vibration/motion indépendants · `playMilestoneConfirmFx` sur paliers chrono | Micro-FX palier = click léger + vibration, pas particules rail |
| **D** | Grilles 2 col · paper doll 120 · camp bloc compact · sprites combat trim | Device 360/412 non validé physique |
| **E** | Doc wasm · `app/tools/visual-preview.tsx` (__DEV__) | Pas de capture navigateur (wasm) |
| **F** | Tests 09F · round-trip `log_json` FX | — |

## Matrice FX combat (post-09F)

| Signal | Moteur | Panel | Son | Vibr. | Persisté | Rejeu remount |
|--------|--------|-------|-----|-------|---------|---------------|
| Attaque | `player_strike` | Lunge + flash | hit | hit | Oui | Non (`markCombatFxPlayed`) |
| Défense / garde potion | `player_guard` | Halo + flash | — | defend | Oui | Non |
| Compétence off. | `player_skill` | Lunge | hit | hit | Oui | Non |
| Ultime | `player_ultimate` | Lunge | hit | hit | Oui | Non |
| Potion soin | `player_heal` | Float +PV | reward | — | Oui | Non |
| Potion focus | `player_potion` | Float « Focus » | — | — | Oui | Non |
| Riposte | `enemy_strike` | Flash + dégâts | hit | hit | Oui | Non |
| Victoire / défaite | `outcome_*` | Teinte scène | — | — | Oui | Non (clé issue seule à la réouverture) |

## Expo web — `wa-sqlite.wasm`

Symptôme typique sur VM / bundle web : échec résolution ou chargement du module WASM `expo-sqlite` (`wa-sqlite.wasm`), bloquant le bundle navigateur alors que **export Android** et Jest (SQLite Node) passent.

**Contournement QA visuelle :**

1. Route dev **`/tools/visual-preview`** (`app/tools/visual-preview.tsx`) — `CombatPanel` + fixtures, hors navigation prod principale, accessible depuis outils en `__DEV__`.
2. Émulateur / export Android natif pour validation réelle.

## Procédure preview (Lot E)

```text
npx expo start
# Ouvrir /tools/visual-preview (mode dev)
# Ou : npm run android
```

## Checklist test manuel (français)

1. **Or dette** : créer dette compensation → valider action réelle → overlay « Gain net » + ligne dette si absorbé.
2. **Palier chrono** : confirmer palier vape/alco avec or → micro vibration/son selon réglages, overlay inchangé si son coupé.
3. **Forge** : couper réseau/DB simulé → message erreur + **Réessayer** sur atelier.
4. **Forge + bâtiment** : lancer amélioration bastion puis tenter craft simultané → second geste ignoré (verrou).
5. **Combat potions** : stock 0 → bouton potion type grisé ; limite 3/combat toujours affichée.
6. **Combat FX** : attaquer → lunge héros ; défendre → halo ; quitter écran et revenir → pas de double flash tour courant.
7. **Combat fini** : victoire ouverte depuis bastion → teinte issue une fois, pas rejeu des strikes.
8. **Inventaire étroit** : 2 colonnes sur panel < 260 dp effectif.
9. **Paper doll** : portrait plus grand (120).
10. **Camp** : bloc « Que faire » + priorités plus dense.
11. **Réglages FX** : visuel off → pas de lunge ; son off → pas audio overlay ; vibration off → pas vibrer overlay.
12. **Preview dev** : ouvrir `/tools/visual-preview` en build dev.

## Fichiers touchés (principaux)

`rpgRepo.ts`, `realActionRewardService.ts`, `realActionRewardPolicy.ts`, `rewardNotificationStore.ts`, `rewardNotificationBridge.ts`, `GlobalRewardOverlay.tsx`, `combatEngine.ts`, `combatLogCodec.ts`, `CombatPanel.tsx`, `combatFxPlayback.ts`, `combatVisualLayout.ts`, `kingdomService.ts`, `kingdomUiLock.ts`, `useKingdomScreen.ts`, `ForgeEquipmentPanel.tsx`, `adaptiveGrid.ts`, `HeroPaperDoll.tsx`, `app/(tabs)/camp.tsx`, `app/kingdom/combat.tsx`, `app/tools/visual-preview.tsx`, `src/tests/v1-09fReliabilityVisualQa.test.tsx`, …