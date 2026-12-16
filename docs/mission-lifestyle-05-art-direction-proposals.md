# MASTERPIECE REDEMPTION — Propositions de direction artistique (Phase C)

Deux directions **distinctes**, compatibles avec le design system Masterpiece existant (tokens sémantiques, `MasterpieceCard`, pas de second DS). Choix propriétaire requis avant refonte massive (Phase D).

---

## Proposition 1 — **Nocturne cabinet**

**Intent:** premium, calme, focus longue durée — « carnet de bord » plutôt que jeu mobile bruyant.

| Axes | Choix |
|------|--------|
| Fond | Gris ardoise profond (`surface.canvas` assombri), cartes en relief léger |
| Typo | Titres semi-serif ou small-caps sur section headers uniquement ; corps sans-serif inchangé |
| Accents | Un seul accent chaud (ambre récompense) + vert succès discret ; pas de dégradés multicolores par écran |
| Formes | Rayons 12–16 px, bordures 1 px `border.subtle`, ombres très courtes |
| Motion | 150–200 ms sur ouverture de carte / claim étoile ; pas de boucles décoratives |
| Gamification | Étoiles en filigrane (opacité 0.35) sur fond ; paliers succès en « timbres » monochromes teintés à la récupération |

**Écrans pilotes:** Accueil (dashboard 2 colonnes virtuelles en scroll), Bilan (courbes en trait fin ambre), Succès (familles en accordéon vertical).

**Risque:** lisibilité thèmes clairs — exiger QA sur 6 thèmes Phase E.

---

## Proposition 2 — **Lumière atelier**

**Intent:** optimiste, aéré, proche apps bien-être 2025 — confiance et clarté des actions.

| Axes | Choix |
|------|--------|
| Fond | Blanc cassé / crème selon thème ; cartes blanches avec bord coloré par catégorie (2 px gauche) |
| Typo | Titres en graisse 700, interlignage +2 px ; chiffres KPI en tabular nums |
| Accents | Couleur = catégorie d’habitude (déjà en place) ; récompense en étoile dorée isolée |
| Formes | Chips larges (minHeight 44), calendriers en pilules compactes |
| Motion | Micro-scale 0.98 sur press ; progression missions en barre horizontale 4 px |
| Gamification | Streaks et séries visibles sur cartes Habitudes ; succès en grille 2 colonnes avec illustration abstraite (formes géométriques Lucide) |

**Écrans pilotes:** Habitudes (grille cartes données réelles), Objectifs (séparation missions / perso / routines), Journal (timeline verticale à gauche).

**Risque:** surcharge couleur si chaque tracker garde une bordure différente — limiter à en-tête + jauge.

---

## Recommandation technique

- Implémenter Phase D sur la proposition la plus proche du DS actuel (**Lumière atelier** = moins de rupture typo/fond).
- **Nocturne cabinet** si le propriétaire valide une identité plus « éditoriale » et accepte un passage renforcé sur contrastes thèmes clairs.

**Statut:** **Lumière atelier** implémentée en Phase D (`d8388fd`+) — bord accent cartes, KPI tabular nums, barres 4 px, hub habitudes 2 colonnes, timeline journal, objectifs/accueil/succès/sauvegardes. Captures Phase E pour validation propriétaire.