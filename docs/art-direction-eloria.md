# Direction artistique — Eloria (V1-08A)

Version : **1.1** (novembre 2026 — V1-08B)

## Identité

LifeQuest Renaissance vise une fantasy 2D **chaleureuse et lisible**, entre tableau d’illustration léger et interface moderne. Références d’ambiance : composition de fiche personnage type ARPG (Diablo / Albion) **sans copier** leurs assets.

## Palette

- Fond : bruns-verts profonds (`bg`, `forest`, `mist`)
- Accents : or cuivré (`gold`, `copper`) et émeraude (`emerald`)
- Rare : touches gemme dorées ou vertes sur équipement

Voir `src/design-system/art/eloriaPalette.ts` et `src/design-system/theme.ts`.

## Équipement

- **Une icône SVG par pièce** forgée (`EquipmentItemArt`), silhouette selon l’emplacement (arme, armure, charme, tête, pieds).
- Variante de forme dérivée de l’`catalog_id` — pas d’emoji, pas de glyphes système.
- Rareté = teinte et gemme secondaire.

## Fiche héros

- Onglets : Personnage / Inventaire / Compétences
- Paper doll : tête, main, corps, charme, pieds autour du portrait
- Stats affichées = agrégat réel `heroCombatStats` + bonus bastion

## Animations

- Pulse discret sur favoris / équipement mis en avant
- `useReduceMotion` : désactive les boucles et les `FadeIn` Reanimated

## Royaume (V1-08B)

- Scène bastion nocturne enrichie (`BastionSceneArt`) : paliers visuels forge/bastion/remparts/entraînement.
- Quatre zones tactiles : arène, bastion, forge, cour d’entraînement (gym ≥ 1).
- Chemin de campagne (`CampaignRegionPathArt`) et fonds de combat par région.

## Campagne

- 10 trophées de boss régionaux + sceau citadelle (`items.ts`).
- Journal de combat replié par défaut ; dégâts flottants légers.

## Économie forge

- Revente à **50 %** de l’or ledger investi sur le `acquisition_cycle_id` (craft + upgrades).

## Assets

- Registre : `src/design-system/art/eloriaAssetRegistry.ts`
- Licences : `docs/graphic-assets-licenses.md` (Kenney + SVG procédural maison)