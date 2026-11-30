# Direction artistique — Eloria (V1-08A)

Version : **1.0** (novembre 2026)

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

## Hors périmètre V1-08A

- Refonte complète du Royaume / arène (V1-08B)
- Sprites bitmap externes payants