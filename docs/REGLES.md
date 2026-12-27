# Les règles : ce qui ne doit pas changer sans accord

Tout le reste est ouvert. Si une de ces règles te semble mauvaise pour les utilisateurs, dis-le dans ta proposition, avec ta raison. Ne la change pas dans le code.

## Confiance et confidentialité

1. Un bien ou une recherche n'est visible que des membres à qui son auteur l'a partagé.
2. Le nom et le téléphone d'un acquéreur ne sont visibles que du membre qui l'a enregistré. Les confrères ne voient qu'une référence, comme `A-003-0004`.
3. La vérification d'un acquéreur est anonyme pour le détenteur. Elle est limitée à trois par jour et par bien.
4. On vérifie avant de proposer. « Proposer » n'apparaît qu'après une vérification du jour au résultat libre.
5. Le premier qui propose un acquéreur pour un bien l'emporte, sauf si sa proposition a été écartée. Le bien n'est jamais bloqué.
6. La liste des clients suivis d'un bien est privée.
7. Les questions d'une fiche s'affichent sans nom. Seul le destinataire sait qui a écrit.
8. Suivre un bien est privé. Pas de cœur, pas de compteur public, pas de classement entre membres.
9. Le montant des honoraires s'affiche dans la fiche, pas dans les listes. Leur partage entre professionnels ne se voit que des membres, et jamais sur le lien public.
10. Sur le lien public : pas de rue, pas de nom du détenteur, pas de partage des honoraires.

## Vocabulaire à garder

Bien, recherche, acquéreur, détenteur, membre, partenaire, Rapprochement, Vérifier, Proposer, Envoyer. L'interface est en français, avec des phrases courtes.

## Choix récents à respecter

- « Envoyer » s'adresse aux membres, dans l'application. Pas de lien WhatsApp.
- Les menus Réseau et Partenaires restent séparés : le regroupement a été essayé puis écarté.
- Le DPE garde ses couleurs officielles.
- La couleur seule ne porte jamais une information.

## Technique : pour que ton travail puisse être rebranché

Cette copie utilise des données fictives. La vraie application a sa base, ses comptes et ses droits.

- Garde React, Vite et JavaScript. Tu peux ajouter une bibliothèque légère si elle est utile : explique pourquoi.
- **Ne branche ni Firebase, ni autre base, ni connexion Google, ni clé d'API, ni IA dans l'application.**
- **Ne modifie pas `src/supabase.js`, ni les fichiers existants de `src/lib`.** `src/lib/match.js` calcule les correspondances.
- Garde les mêmes appels : noms de tables, de champs et de fonctions, et leur contenu. Tu peux réorganiser librement les composants, les styles et les écrans.
- Dans `src/demo/data.js`, tu peux ajouter des exemples fictifs, avec les champs existants.
- Une fonction nouvelle, qui demande une donnée absente, se construit en maquette dans `src/propositions/`, avec la mention « Proposition » à l'écran.
- L'application doit fonctionner à 360 px de large, sur iPhone, sur tablette et sur ordinateur. Zones tactiles d'au moins 40 px, texte lisible, contraste suffisant.
- Note chaque changement dans `docs/CHANGEMENTS.md` : écran, ce qui change, pourquoi, fichiers touchés, ce qu'il faudrait ajouter à la vraie base.
