# Sauvegarde / restauration

Format `.lqbackup` = ZIP `manifest.json` (v2 : SHA-256, schéma, empreinte progression) + `data.json`.

- **Export / restore** : Paramètres → Sauvegardes & intégrité (build perso uniquement ; QA désactivé).
- **Restore** : validation staging → backup de sécurité → import transactionnel → post-check intégrité.
- **Auto-sauvegardes locales** : 7 jours · 4 semaines · 3 pré-migration (pas de service background).

Export échoue si une table obligatoire est illisible (plus de tableau vide silencieux).

Limites : pas de chiffrement, pas de merge multi-appareils.
