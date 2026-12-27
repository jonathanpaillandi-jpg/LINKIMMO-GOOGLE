# Application inter-cabinet, copie de travail pour le design

Copie de l'application réelle, avec des données entièrement fictives et aucune connexion à une base. On peut cliquer, ajouter, modifier : recharger la page remet les données de départ.

Des professionnels de l'immobilier partagent leurs biens et les recherches de leurs acquéreurs. L'application leur dit quand les deux se correspondent. Le contexte complet est donné dans le message du propriétaire.

**Lire d'abord** `docs/REGLES.md` (ce qui ne doit pas changer). Des images des écrans actuels sont dans `docs/ecrans`.

- Démarrer : `npm install`, puis `npm run dev`
- Écran de connexion : ajouter `?out` à l'adresse
- Page publique d'un bien : `#/p/demo`

| Dossier | Contenu |
|---|---|
| `src/components` | Les écrans et leurs éléments |
| `src/lib` | Les calculs et les règles (à ne pas modifier) |
| `src/demo` | Les données fictives |
| `src/index.css`, `src/air.css`, `src/fin.css` | Les styles, chargés dans cet ordre. Tu peux les remplacer |
