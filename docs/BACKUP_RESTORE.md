# Sauvegarde / restauration

Format `.lqbackup` = ZIP `manifest.json` (v2 : SHA-256, schéma, empreinte progression) + `data.json`.

- **Export / restore** : Paramètres → Sauvegardes & intégrité (build perso uniquement ; QA désactivé).
- **Restore** : validation staging → backup de sécurité → import → post-check intégrité **et** empreinte canonique (staging = finale) ; rollback automatique sur la sauvegarde de sécurité si échec ; reprise au boot si interruption.
- **Auto-sauvegardes locales** : 7 jours · 4 semaines · 3 pré-migration (pas de service background).

Export échoue si une table obligatoire est illisible (plus de tableau vide silencieux).

- **Pré-migration** : sur base perso, migration bloquée si auto-sauvegarde `.lqbackup` + copie SQLite physique impossibles.

Limites : pas de chiffrement, pas de merge multi-appareils.
