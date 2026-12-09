# LIFESTYLE 05 MASTERPIECE — Rapport checkpoints

> **Qualification** : **QA avec réserves** tant que le smoke M0/M7 émulateur CI et l’upgrade 1114→1115 téléphone ne sont pas verte.

| | |
|--|--|
| Branche | `v1/lifestyle-05-masterpiece` |
| HEAD | `f92d9e509b37745b26dd9cebfbfaeeb449b31274` |
| PR empilée | **#94** (parent) |
| Release cible | `v0.2.0-lifestyle.5-masterpiece-qa` · vc **1115** |
| Audit M0 | `internal/masterpiece-product-audit.md` |

## Matrice checkpoints (honnête)

| Ckpt | % | Gate | Statut | Preuve / réserve |
|------|---|------|--------|------------------|
| **M0** | 85% | Émulateur bloquant | **Code + Jest OK** ; gate CI **en attente** | Smoke goals 6–10 ; `v1-lifestyle-05-masterpiece.test.ts` |
| **M1** | 25% | 6 thèmes / largeurs | **Partiel** | `MasterpieceCard` + catalogue 6 thèmes ; pas campagne captures 320/360/393 |
| **M2** | 70% | Multi-chronos + actions | **Hérité R4** | Accueil layout + chronos filtrés ; gate manuel multi-chronos |
| **M3** | 65% | Parcours trackers | **Hérité** | 7 habitudes smoke ; pas E2E par catégorie |
| **M4** | 60% | Semaine/mois/résumé | **Hérité R3** | Journal 7j ; mois sur Bilan |
| **M5** | 65% | Stats / pas grille succès bilan | **Hérité** | Lien succès uniquement sur bilan |
| **M6** | 50% | Paramètres / purge RPG | **Partiel** | Settings + reset ; audit notifs résiduel |
| **M7** | 40% | 19 étapes + upgrade | **CI en cours** | Mapping 19 étapes dans smoke ; upgrade 1114 non prouvé ici |

## Gate M0 (bloquant)

| Étape | Automatisation |
|-------|----------------|
| Journal → claim ★ | Goal 6 |
| Reopen + solde | Goal 7 |
| Export Paramètres | Goal 8 |
| Reset `REINITIALISER` (sans pm clear) | Goal 9 |
| Onboarding → restore gate QA → compare | Goal 10 |

Variable build : `EXPO_PUBLIC_LIFESTYLE_QA_RESTORE=1`.

## Release (après CI vert)

```bash
curl -fsSL -o lifequest-internalqa-v0.2.0-lifestyle.5-masterpiece-qa.apk \
  'https://github.com/Srixtek/lifequest-renaissance/releases/download/v0.2.0-lifestyle.5-masterpiece-qa/lifequest-internalqa-v0.2.0-lifestyle.5-masterpiece-qa.apk'
sha256sum lifequest-internalqa-v0.2.0-lifestyle.5-masterpiece-qa.apk
```

## Captures

Copier artefacts smoke `12`–`17-m0-*.png` vers le store `media/lifestyle-05-masterpiece-captures/` après run CI.

## Checklist manuel joueur

1. Installer par-dessus **4-r4-qa** (1114).
2. Valider gates M0 si le smoke CI échoue localement.
3. Parcourir 6 thèmes Paramètres + 5 onglets.
4. Gate M7 : reset uniquement via Paramètres (jamais `pm clear` pour valider reset produit).