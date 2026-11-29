# Petites annonces (GitHub Pages + Supabase)

Site d'annonces gratuit, sans paiement intégré : l'acheteur contacte le vendeur (e-mail ou téléphone affiché) et ils règlent entre eux. Chaque annonce est validée par un modérateur avant publication.

Pages :
- `index.html` : liste des annonces publiées, recherche, filtre catégorie/ville.
- `deposer.html` : formulaire de dépôt (photo optionnelle). L'annonce part en attente.
- `moderation.html` : connexion modérateur, publier / refuser / supprimer.

## Installation (≈ 5 min)

### 1. Supabase (projet dédié `ryvaruyiohrmccjdtmpm`)
`config.js` est branché sur ce projet, séparé des données du club.
1. Supabase > **SQL Editor** > coller tout `supabase.sql` > **Run**. Le script crée seulement de nouveaux éléments (tables `annonces` et `moderateurs`, bucket `photos`) et s'arrête en erreur, sans rien écraser, si l'un d'eux existe déjà.
2. Compte modérateur : utiliser un compte existant (Authentication > Users) ou en créer un (**Add user**, cocher *Auto confirm*).
3. **SQL Editor**, rendre ce compte modérateur :
   ```sql
   insert into public.moderateurs (user_id)
   select id from auth.users where email = 'ton-email@exemple.fr';
   ```
Seuls les comptes listés dans `moderateurs` peuvent publier, refuser ou supprimer des annonces.

### 1 bis. Accès réservé aux membres de La Marmotte
1. Ouvrir `maj-acces-membres.sql`, remplacer `CHANGE-MOI` par la clé club choisie, puis l'exécuter dans **SQL Editor**.
2. Sans cette clé, les pages affichent « Accès réservé aux membres » et Supabase refuse lecture et dépôt.
3. La clé est transmise par l'adresse : `.../annonces/#k=LA-CLE`. Elle est à mettre uniquement dans l'iframe de la **zone membres** Webnode (même principe que les autres pages randoFDR).
4. Changer de clé : `update public.cle_club set cle = 'NOUVELLE';` puis mettre à jour l'iframe.

### 2. GitHub Pages
Le module est dans le dossier `annonces/` du dépôt randoFDR : une fois fusionné, il est en ligne avec le reste du site, à `https://lamarmotterando.github.io/randoFDR/annonces/`.

### 3. Intégration dans Webnode
- Ajouter un bloc *HTML* dans une page de la **zone membres** et coller :
  ```html
  <iframe src="https://lamarmotterando.github.io/randoFDR/annonces/#k=LA-CLE" style="width:100%;height:1400px;border:0"></iframe>
  ```

Modération : ouvrir `https://lamarmotterando.github.io/randoFDR/annonces/moderation.html` (non lié depuis le site).

## Personnaliser
- Catégories : `config.js`.
- Couleurs : `style.css`.

## Limites à connaître
- Le contact du vendeur est visible par les membres sur l'annonce publiée (il l'accepte au dépôt).
- La clé club protège les annonces, pas les photos : une photo reste lisible par quiconque connaît son adresse exacte (nom aléatoire, non devinable).
- Les photos sont recadrées automatiquement au format 4:3 (centre de l'image), 1200×900 px.
- Pas de compte vendeur : pour retirer une annonce, le vendeur te contacte et tu la supprimes depuis la modération.
