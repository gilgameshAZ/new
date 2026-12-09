# Outils du site

Le site est verrouillé : `index.html` et `data.enc` sont chiffrés avec le mot de passe du site.
Rien de lisible ne doit être publié dans ce dépôt (ni données, ni réglages, ni lieux).

## Modifier le site

Le mot de passe est à demander au propriétaire du site. Il ne s'écrit dans aucun fichier.

1. `SITE_PW="..." node tools/unlock.js` recrée le dossier `private/` (jamais publié) :
   `private/app.html` (le site) et `private/data.json` (les données).
2. Modifier ces deux fichiers. Leur format et les consignes éditoriales sont décrits dans `private/NOTES.md`.
3. `SITE_PW="..." node tools/lock.js` réécrit `index.html` et `data.enc`.
4. Publier uniquement `index.html`, `version.txt`, `data.enc`, `notes.enc`, `geo.json` et ce dossier `tools/`.

`NEW_DK=1` devant la commande de l'étape 3 renouvelle la clé interne des données.
Changer le mot de passe : refaire l'étape 3 avec le nouveau.
