# FENRIR – espace artistes

Site statique (GitHub Pages) + Supabase (auth, base, stockage). Aucun secret dans le dépôt.

## Règles
- **Version :** à chaque modification publiée (commit sur `main` ou PR), augmenter `FENRIR_VERSION` dans `version.js`
  (correctif → 1.0.x, nouvelle fonctionnalité → 1.x.0).
- Pas d'émoticônes dans l'interface.
- Aucune donnée réelle (infos artistes, contacts) dans le dépôt public : les scripts SQL contenant des données restent hors Git.
- Toute modification de base : mettre à jour `supabase/schema.sql` (idempotent) et fournir un script à coller dans le SQL Editor.
