# Registre réserves simulation RPG — V1-11H

Documenté V1-11F-0D. **Non résolus** — à traiter en V1-11H.

| Réserve | État actuel | Action 11H |
|---------|-------------|------------|
| Campagne sim | Victoire fixe `eloria_forest_01` | Enchaîner le prochain stage réellement débloqué (`highestUnlocked`) |
| XP annuelle | Profils sim souvent niveau 1 / 0 XP | Brancher gains XP combat/quêtes et expliquer l'écart dans le rapport |
| Équipement | Craft unique `eq_dague_rustique` | Stratégie d'achat/upgrade évolutive sur 365 j |
| Forge & éclats | Brassage potion ponctuel | Modèle dépense éclats + forge cohérent avec campagne |
| Délais d'achat | Dépenses en fin de journée sim | Étaler achats selon solde et cooldowns UI |
| Vape continue | Profils mono alternés | Scénarios 7/30/90/365 j session longue ou multi-clôture |
| Profils mixtes | Habitudes + quêtes partielles | Profil « investi réel » (7 habitudes + quêtes + dépenses) |

Source : simulateur `src/simulation/economySim/` @ V1-11E-R2 / V1-11F.