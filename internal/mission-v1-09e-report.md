---
cursor:
  subagentId: "bc-28e21603-81ad-502e-b57d-2d82e5be70a6"
---

# Rapport mission V1-09E — PRODUCT FINISHING

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09e-product-finishing` |
| **Base** | `v1/09d-polish-quality` @ `ebac34c` |
| **HEAD** | `4c9741c` |
| **Tests** | **846** pass · **1** skip (inchangé) · +12 tests `v1-09eProductFinishing` |
| **Migration** | **034** (aucune nouvelle) |
| **Gates** | `npm run typecheck` OK · `jest` OK · `npx expo export --platform android` OK |
| **Expo web** | **Échec** (wasm `expo-sqlite` — déjà limitant sur VM, §19 non validé en web) |
| **APK / merge** | Non (contrainte mission) |

## Synthèse honnête

Cette mission **complète** des trous laissés après 09A–09D. Elle **ne re-livre pas** comme « neuf » le travail déjà fait en 09D (prefs FX combat, inspect compétences, grilles 09C, routes royaume, etc.).

| Lot | Nouveau en 09E | Hérité 09A–09D (déjà en base) |
|-----|----------------|-------------------------------|
| **1 Transactions** | Fermeture fiche si `ok` ; verrou double-clic vente ; retrait fallback `forgeResaleGold` ; delta stats vs équipé ; `setParams` deep links | Services forge `ok/message`, confirmation vente figée (09C), écran combat dédié |
| **2 Combat UI** | Sélecteur potions pliable (un bouton + liste) | Layout arène/HP/journal (09D), sprites `CombatFighterArt` / backdrops |
| **3 FX** | `fxSequence` ordonnée + codec `fxSequence` dans `log_json` ; pas de rejeu à la réouverture (`updatedAt|turnNumber`) | `lastFx` structuré + prefs son/vibration/motion (09D) |
| **4 Récompenses** | Ligne **gain net** ; micro bounce scale si visuel ON ; son reward si son ON | Overlay global + store (06L) |
| **5 Ergonomie** | Camp titres compacts ; paper doll plus grand ; grilles sur largeur conteneur | `CompactScreenHeader`, tuiles 09C/09D |
| **6 QA** | Suite `v1-09eProductFinishing.test.tsx` ; ce rapport | Gates typecheck/jest habituels |

## Matrice FX combat (honnêteté)

| Signal | Moteur `fxSequence` | Panel visuel | Son | Vibration | Persisté `log_json` | Replay à la réouverture |
|--------|---------------------|--------------|-----|-----------|---------------------|-------------------------|
| `player_strike` | Oui | Flash hit | `hit` | hit | Oui (`fxSequence` + `lastFx` tail) | Non (clé tour) |
| `player_guard` | Oui | Flash defend | — | defend | Oui | Non |
| `enemy_strike` (+damage) | Oui (souvent 2e pulse) | Flash + float dégâts | `hit` | hit | Oui | Non |
| Potion / ultime sans riposte | Partiel (séquence courte) | Même pipeline | Idem | Idem | Oui | Non |
| Victoire / défaite | Oui (séquence tronquée) | Pas de FX si `outcome` | — | — | Oui | N/A |
| Effets « cinématique » riches | **Non** | **Non** | — | — | — | — |

**FX complets ?** **Partiels** : séquence structurée héros + riposte et canaux indépendants OK ; pas de sprites d’attaque dédiés ni particules au-delà du flash existant.

## Matrice récompenses

| Canal | Indépendant | Notes |
|-------|-------------|-------|
| Visuel overlay (opacity/scale) | Oui (`visualFxEnabled`) | Motion ignorée si reduce motion / visuel off |
| Son `reward` | Oui (`soundEnabled`) | N’utilise pas `visualFxEnabled` |
| Texte gain | Net + détail base/bonus | — |

## Fichiers modifiés (repo)

`app/(tabs)/adventure.tsx`, `camp.tsx`, `character.tsx`, `app/kingdom/combat.tsx`, `src/data/db/repositories/kingdomRepo.ts`, `src/domain/combat/combatEngine.ts`, `combatLogCodec.ts`, `src/design-system/CombatPanel.tsx`, `ForgeEquipmentPanel.tsx`, `GlobalRewardOverlay.tsx`, `hero/*`, `ux/adaptiveGrid.ts`, `src/tests/v1-09eProductFinishing.test.tsx`, `v1-09cUxPolish.test.tsx` (assertion grille).

## Test visuel / émulateur (§19)

- **Émulateur Android** : non lancé sur cette session (temps VM).
- **Expo web** : bundle refusé (`wa-sqlite.wasm`) — bug environnement connu avec SQLite web.
- **Export Android** : OK (`dist/`).

## Checklist test manuel

1. **Inventaire** : ouvrir fiche → vendre en 2 temps → annuler avec erreur métier (protégé) → fiche reste ouverte.
2. **Inventaire** : équipier une pièce meilleure qu’au slot → ligne « Vs équipé » avec deltas att/PV/déf/conc.
3. **Inventaire** : pièce sans prix ledger → pas de bouton Vendre (pas d’estimation locale).
4. **Forge** : forger sans assez d’or → fiche reste, message d’erreur.
5. **Compétences** : confirmer déblocage impossible → boîte de confirmation reste.
6. **Paper doll** : retirer équipé → fiche fermée seulement si succès.
7. **Royaume** : ouvrir avec `openForge=1` puis revenir → pas de boucle de navigation.
8. **Combat** : attaquer → flash héros puis riposte si dégâts ennemis ; quitter et revenir → pas de double flash.
9. **Combat** : potions → un bouton, choix dans la liste, 3 types.
10. **Quête réelle** : overlay « Gain net » ; couper son dans paramètres → pas de pop audio, visuel selon réglage.
11. **Camp** : mise en page plus dense sous la scène forêt.
12. **Grilles** : inventaire/forge en panel étroit → colonnes cohérentes avec la largeur du panel.

## Suites restantes (non bloquantes 09E)

- Export **web** SQLite (wasm) pour preview navigateur.
- FX combat visuels avancés (sprites strike, particules).
- Validation device physique 360/412 px.
- Durée stagger FX ajustable selon reduce-motion fine-grain.