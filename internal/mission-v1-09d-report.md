# Rapport mission V1-09D — POLISH, PERFORMANCE & QUALITY

| Élément | Valeur |
|---------|--------|
| **Branche** | `v1/09d-polish-quality` |
| **Base PR** | `v1/09c-ux-polish` (@ `c7600c1`) |
| **Migration** | **034** (inchangée) |
| **Tests** | **834** pass · **1** skip (`vapeTrackerUi` plafond) · +7 `v1-09dPolishQuality` |
| **Gates** | `npm run typecheck` OK · `jest --runInBand` OK · `npx expo export --platform android` OK |
| **APK / preview.18** | Non (contrainte mission) |

## §3 — Audit écrans (P0–P3) vs preview.17

| P | Écran / zone | Complétude vs preview.17 | Écart restant |
|---|----------------|---------------------------|---------------|
| P0 | Combat (`/kingdom/combat`) | Moteur + potions + route unique OK | — |
| P0 | Forge / revente / ledger | Idempotent + 2 temps OK (hérité 09C) | — |
| P0 | Sauvegarde mig 034 | Inchangé | — |
| P1 | FX combat | **Corrigé** : signaux `lastFx` structurés, plus de regex journal | — |
| P1 | Son / reduce motion combat | **Corrigé** : sons via `soundEnabled`, visuels via `visualFxMuted` | — |
| P1 | Perf refresh combat / héros | **Atténué** : `load()` seul hors potion/fin ; héros sans `refreshApp` au focus | — |
| P2 | Campagne Eloria | Grille compacte + fiche étape | Pas de capture device |
| P2 | Arbre compétences | Inspection tous nœuds | — |
| P2 | Tuiles inventaire | Mode `compact` ItemTile | — |
| P2 | Chronos accueil | Intervalle stoppé hors focus | — |
| P3 | Art placeholders Kenney | Identique preview.17 | DA non AAA (voulu) |
| P3 | Captures 360/412 | Non réalisées (VM sans device) | Limite honnête |

**Verdict fonctionnel :** parité preview.17 sur mécaniques critiques ; UX 09B–09C conservée avec finitions 09D ci-dessus.

## §42 — Matrice écrans (validation)

| Écran | Route | Tests auto | Visuel (web/device) |
|-------|-------|------------|---------------------|
| Accueil | `/(tabs)/index` | Camp 09C/09D | Non capturé |
| Bastion | `/(tabs)/camp` | 09A/09B/09D chrono | Non capturé |
| Quêtes | `/(tabs)/goals` | deep link, tabs | Non capturé |
| Bilan | `/(tabs)/stats` | barres null/0 | Non capturé |
| Aventure | `/(tabs)/adventure` | pas CombatPanel | Non capturé |
| Héros | `/(tabs)/character` | inventaire, arbre | Non capturé |
| Royaume hub | `/(tabs)/adventure` + kingdom | routes 09C | Non capturé |
| Bastion RK | `/kingdom/bastion` | foundations | Non capturé |
| Forge RK | `/kingdom/forge` | ItemTile | Non capturé |
| Entraînement | `/kingdom/training` | — | Non capturé |
| Arène | `/kingdom/arena` | — | Non capturé |
| Campagne | `/kingdom/campaign` | intégrité campagne | Non capturé |
| Combat | `/kingdom/combat` | moteur, **lastFx** 09D | Non capturé |
| Paramètres | `/settings` | feedback prefs | Non capturé |
| Onboarding | `/onboarding` | — | Non capturé |
| Journal | `/journal` | — | Non capturé |
| Outils | `/tools/*` | trackers | Non capturé |

**Export web :** non exécuté (session limitée à export Android gate).

## Matrice FX

| Source | Déclencheur | Visuel | Son | Vibration |
|--------|-------------|--------|-----|-----------|
| Combat tour | `CombatSnapshot.lastFx` | Flash si `visualFxEnabled` ∧ ¬ reduce motion | `soundEnabled` | `vibrationEnabled` |
| `player_strike` | frappe héros | flash hit | hit SFX | oui |
| `player_guard` | défense / potion garde | flash défend | — | oui |
| `enemy_strike` | dégâts reçus | flash + float `-N` | hit SFX | oui |
| Récompenses or | `GlobalRewardOverlay` | toast animé | notification bridge | — |
| Équipement | `EquipmentItemArt` pulse | si highlight | — | — |

Persistance : `lastFx` encodé dans `log_json` via `combatLogCodec` (rétrocompatible tableau legacy).

## Lots livrés (ordre §44)

| Lot | Statut | Détail |
|-----|--------|--------|
| A | Fait | Audit §3 + complétude preview.17 |
| B–D | Partiel / hérité | Composition 09B–09C stable ; pas de refonte DA |
| E | Fait | FX structurés, overlay inchangé mais documenté, son découpé du motion |
| F | Fait | CampChrono focus, combat/héros refresh allégé |
| G | Hérité | Transactions/navigation inchangées (09C) |
| H | Hérité | Empty states 09B |
| I | Fait | Tests comportementaux 09D, RTL logique, skip vape inchangé |
| J | Fait | Ce rapport |

## Fichiers modifiés (principaux)

- **Combat :** `combatEngine.ts`, `combatLogCodec.ts`, `CombatPanel.tsx`, `kingdomRepo.ts`, `app/kingdom/combat.tsx`
- **Perf :** `CampChronoSummaries.tsx`, `app/(tabs)/character.tsx`
- **UX :** `ItemTile.tsx`, `HeroInventairePanel.tsx`, `HeroSkillTreeGrid.tsx`, `HeroCompetencesPanel.tsx`, `EloriaCampaignPanel.tsx`
- **Tests :** `v1-09dPolishQuality.test.tsx`

## Checklist test manuel

1. **Combat** : désactiver FX visuels dans Paramètres → flashes absents mais sons encore actifs si son activé.
2. **Combat** : activer « Réduire les animations » système → pas de flash ; sons toujours selon réglage jeu.
3. **Combat** : attaque / défense → journal texte cohérent ; flash seulement sur événement attendu (pas double hit sur ligne « dégâts » ennemi mal parsée).
4. **Accueil** : quitter l’onglet → chronos ne tickent plus en arrière-plan ; revenir → reprise à la seconde.
5. **Héros — focus** : ouvrir Héros sans action → or global mis à jour seulement après équipement/vente/compétence.
6. **Héros — compétences** : tap nœud verrouillé → fiche lecture ; disponible → confirmation déblocage.
7. **Inventaire** : tuiles compactes, stats sous la tuile, fiche inchangée.
8. **Campagne** : région → pastilles numérotées → tap → fiche + Combattre/Rejouer.
9. **Potions combat** : consommation → inventaire global rafraîchi ; attaque seule sans refresh global lourd.

## Limites connues

- `vapeTrackerUi` : bouton plafond — skip conservé (section repliable / fixture active seule insuffisante en RTL).
- Pas de captures multi-largeurs ni session Expo Web documentée sur cette VM.
- Pas de V1-10, pas preview.18, pas merge automatique.