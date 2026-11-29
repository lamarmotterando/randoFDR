# Petites annonces (GitHub Pages + Supabase)

Site d'annonces gratuit, sans paiement intégré : l'acheteur contacte le vendeur (e-mail ou téléphone affiché) et ils règlent entre eux. Chaque annonce est validée par un modérateur avant publication.

Pages :
- `index.html` : liste des annonces publiées, recherche, filtre catégorie/ville.
- `deposer.html` : formulaire de dépôt (photo optionnelle). L'annonce part en attente.
- `moderation.html` : connexion modérateur, publier / refuser / supprimer.

## Installation (≈ 5 min)

### 1. Supabase (projet existant du site RandoFDR)
`config.js` est déjà branché sur ton projet Supabase actuel. Aucun nouveau projet à créer.
1. Supabase > **SQL Editor** > coller tout `supabase.sql` > **Run**. Le script crée seulement de nouveaux éléments (tables `annonces` et `moderateurs`, bucket `photos`) et s'arrête en erreur, sans rien écraser, si l'un d'eux existe déjà.
2. Compte modérateur : utiliser un compte existant (Authentication > Users) ou en créer un (**Add user**, cocher *Auto confirm*).
3. **SQL Editor**, rendre ce compte modérateur :
   ```sql
   insert into public.moderateurs (user_id)
   select id from auth.users where email = 'ton-email@exemple.fr';
   ```
Seuls les comptes listés dans `moderateurs` peuvent publier, refuser ou supprimer des annonces.

### 2. GitHub Pages
Le module est dans le dossier `annonces/` du dépôt randoFDR : une fois fusionné, il est en ligne avec le reste du site, à `https://lamarmotterando.github.io/randoFDR/annonces/`.

### 3. Intégration dans Webnode
- **Option A, bloc HTML** (si ton offre le permet) : ajouter un bloc *HTML* dans une page et coller :
  ```html
  <iframe src="https://lamarmotterando.github.io/randoFDR/annonces/" style="width:100%;height:1400px;border:0"></iframe>
  ```
- **Option B, lien** : ajouter un élément de menu « Petites annonces » qui pointe vers l'adresse GitHub Pages.

Modération : ouvrir `https://lamarmotterando.github.io/randoFDR/annonces/moderation.html` (non lié depuis le site).

## Personnaliser
- Catégories : `config.js`.
- Couleurs : `style.css`.

## Limites à connaître
- Le contact du vendeur est affiché publiquement sur l'annonce publiée (il l'accepte au dépôt).
- Pas de compte vendeur : pour retirer une annonce, le vendeur te contacte et tu la supprimes depuis la modération.
