# Petites annonces (GitHub Pages + Supabase)

Site d'annonces gratuit, sans paiement intégré : l'acheteur contacte le vendeur (e-mail ou téléphone affiché) et ils règlent entre eux. Chaque annonce est validée par un modérateur avant publication.

Pages :
- `index.html` : liste des annonces publiées, recherche, filtre catégorie/ville.
- `deposer.html` : formulaire de dépôt (photo optionnelle). L'annonce part en attente.
- `moderation.html` : connexion modérateur, publier / refuser / supprimer.

## Installation (≈ 15 min)

### 1. Supabase (base de données gratuite)
1. Créer un compte sur https://supabase.com puis un projet (région Europe).
2. **SQL Editor** > coller tout `supabase.sql` > **Run**.
3. **Authentication > Sign In / Providers** : désactiver **Allow new users to sign up** (seuls les comptes que tu crées pourront se connecter).
4. **Authentication > Users > Add user** : créer ton compte modérateur (e-mail + mot de passe, cocher *Auto confirm*).
5. **SQL Editor**, rendre ce compte modérateur :
   ```sql
   insert into public.moderateurs (user_id)
   select id from auth.users where email = 'ton-email@exemple.fr';
   ```
6. **Project Settings > API** : copier *Project URL* et la clé *anon public* dans `config.js`.

### 2. GitHub Pages (hébergement gratuit)
1. Mettre ces fichiers à la racine du dépôt (branche `main`).
2. **Settings > Pages** : Source *Deploy from a branch*, branche `main`, dossier `/ (root)`.
3. Le site est en ligne à `https://<compte>.github.io/<depot>/`.

### 3. Intégration dans Webnode
- **Option A, bloc HTML** (si ton offre le permet) : ajouter un bloc *HTML* dans une page et coller :
  ```html
  <iframe src="https://<compte>.github.io/<depot>/" style="width:100%;height:1400px;border:0"></iframe>
  ```
- **Option B, lien** : ajouter un élément de menu « Petites annonces » qui pointe vers l'adresse GitHub Pages.

Modération : ouvrir `https://<compte>.github.io/<depot>/moderation.html` (non lié depuis le site).

## Personnaliser
- Catégories : `config.js`.
- Couleurs : `style.css`.

## Limites à connaître
- Le contact du vendeur est affiché publiquement sur l'annonce publiée (il l'accepte au dépôt).
- Pas de compte vendeur : pour retirer une annonce, le vendeur te contacte et tu la supprimes depuis la modération.
- Offre gratuite Supabase : projet mis en pause après 7 jours sans aucune activité (réactivation en un clic).
