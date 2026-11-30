# Rapport mission V1-08A — The Hero Reborn

**Base :** `v1/qa-preview16-release` @ `29cd1c52`  
**Branche :** `v1/08a-hero-reborn` → PR vers `v1/qa-preview16-release`  
**Migration :** **032** (`equipment_slots` head/feet, `forged_equipment` acquisition/favori/protection)

## Lots livrés

### Lot A — Direction artistique
- `/agent/repos/lifequest-renaissance/docs/art-direction-eloria.md` (v1.0)
- `/agent/repos/lifequest-renaissance/docs/graphic-assets-licenses.md`
- Art équipement SVG procédural : `src/design-system/art/equipment/*` (pas d’emoji)

### Lot B/C — Données & économie
- **16 pièces** tête/pieds (`8+8`) dans `forgeEquipmentCatalog.ts` (catalogue **31** pièces)
- Migration **032**, types `head` | `feet`
- Craft : `acquisition_cycle_id` (`acq_*`)
- Revente : `confirmSellForgedEquipment` + clé ledger `forge:sell:{cycle}` + suppression ligne
- Favoris / protection sur `forged_equipment`

### Lot D — Écran héros
- Onglets **Personnage / Inventaire / Compétences** (`app/(tabs)/character.tsx` + `src/design-system/hero/*`)
- Paper doll (tête, main, corps, charme, pieds), stats live via `heroCombatStats`
- Grille inventaire forge, flux équiper / vendre

### Lot E — Animations & trophées
- Pulse équipement + `FadeIn` trophées si mouvement autorisé (`useReduceMotion`)
- Salle des trophées (bannière bastion, emblème brumes)

### Lot F — UI transversal
- `CategoryHeader` plus compact
- `QuestCard` marges/icônes réduites
- Forge : filtres tête/pieds, texte revente depuis l’onglet Héros

## Validation

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| `npm test -- --runInBand` | **766 passed**, 1 skipped |
| `npx expo export --platform android` | OK → `dist/` |

## §21 Captures visuelles

Non générées sur cette VM (pas de session Expo Web / appareil). Dossier prévu : `/cursor/stores/bc-a1167d28-b363-45dd-81da-abe99d485f64/media/v1-08a-captures/` — à compléter en QA manuelle (onglet Héros, grille, revente).

## Hors périmètre (respecté)

Royaume/arène V1-08B, APK

## Checklist test manuel

1. Après mig 032 : 5 emplacements visibles (dont tête/pieds vides).
2. Forger une capuche + bottes → icônes SVG distinctes.
3. Équiper sur paper doll → stats combat mises à jour.
4. Favori + protection → revente bloquée si protégé.
5. Vendre pièce commune → or crédité, pièce absente, pas de double vente.
6. Compétences : bonus bastion réels, pas de faux sorts.
7. Trophées campagne visibles si inventaire contient emblèmes.
8. Réduction des mouvements OS → pas d’animation pulse.