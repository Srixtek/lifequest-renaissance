---
cursor:
  subagentId: "bc-be6e1829-255f-5d1e-882b-7bec988c51ec"
---

# V1-10H-R4 — REAL VISUAL POLISH

**Branche :** `v1/10h-eloria-visual-identity`  
**PR :** #76  
**SHA livraison :** `73e780eca08f5b8e9f8e0b0e8b8f6e8c8f8e0b0e` (court: `73e780e`)

## Lots R4-A → R4-G

| Lot | Statut | Résumé |
|-----|--------|--------|
| **R4-A** | Fait | `equipmentFamilyArt.tsx` + refonte `EquipmentItemArt.tsx` (31 familles distinctes, fond unique) |
| **R4-B** | Fait | Grille 2–3 cols (320–400 dp), potions `CombatPotionArt`, forge harness = `ForgeEquipmentPanel` prod |
| **R4-C** | Fait | Paper doll labels Casque/Arme/Talisman/Armure/Bottes · fixture XP `6` → `42/100` |
| **R4-D** | Fait | Combat `fighterSize` ↑ · boss scale 1.18 · victoire 🏆 + PV cohérents + log progression |
| **R4-E** | Fait | Connecteurs compétences continus (fourche + tige ultime alignée) |
| **R4-F** | Fait | `BuildingSceneArt` — fumée forge / fanion bastion |
| **R4-G** | Fait | 20 captures `current` · `renderSourceFingerprint` `5a02dde279e0732e` · `qa:visual:current` vert post-commit |

## Gates

| Gate | Résultat |
|------|----------|
| `npm run typecheck` | OK |
| Jest | 1149 pass / 1 skip |
| `npx expo export --platform android` | OK |
| `npm run preview:rpg:vite:build` | OK |
| `npm run qa:visual` | OK |
| `npm run qa:visual:integrity` | OK (SC01/SC05 historical) |
| `npm run qa:visual:current` | OK (20 current) |

## Captures (current)

- H3-01…H3-10 (360/393) régénérées
- H3-02/03/04/05/06 en `narrow` 320×640 et `tall` 393×852
- Planche : `assets/art-direction/v1-10h-r4-compositions.png`

## Scripts

- `npm run qa:visual:r4:capture`
- `node scripts/visual-render-fingerprint.mjs` → empreinte sources
- Vite conservé (`vite.visual.config.ts`)

## Checklist test manuel

- [ ] Inventaire / forge : icônes équipement reconnaissables (arc ≠ épée ≠ dague)
- [ ] Héros niveau 6 : barre XP `42/100`
- [ ] Combat boss : sprites plus grands
- [ ] Victoire : trophée + PV cohérents, pas de ligne or inventé
- [ ] `npm run qa:visual:current` vert au HEAD