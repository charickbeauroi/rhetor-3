# Mise en ligne de Rhetor III

Adresse : **https://rhetor-3.pages.dev** (Cloudflare Pages, projet `rhetor-3`, dépôt GitHub `rhetor-3`).

## 1. Cloudflare Pages
- Projet relié au dépôt GitHub, branche `main`.
- Build : `npm run build` · dossier de sortie : `dist`.
- Le dossier `functions/` (connexion Google, `/auth/google`) est pris en compte automatiquement.

## 2. Firebase (projet « Rhetor III »)
1. Créer le projet (Google Analytics inutile).
2. **Authentication** › Méthodes de connexion › **Google** : activer.
   Paramètres › Domaines autorisés : ajouter `rhetor-3.pages.dev`.
3. **Firestore Database** : créer la base, puis onglet **Règles** : coller `firestore.rules`.
4. Paramètres du projet › Vos applications › **Web** : récupérer `apiKey` et `projectId`.

## 3. Client Google (Google Cloud, même projet que Firebase)
- Identifiants › client OAuth « Web client (auto created by Google Service) » :
  - Origines JavaScript autorisées : `https://rhetor-3.pages.dev`, `http://localhost:5175`.
  - URI de redirection autorisés : `https://rhetor-3.pages.dev/auth/google`.
- Écran de consentement / Branding : nom « Rhetor III », page d’accueil
  `https://rhetor-3.pages.dev/presentation`, confidentialité
  `https://rhetor-3.pages.dev/confidentialite`.

## 4. Variables publiques (`.env.production`)
```
VITE_FIREBASE_API_KEY=…
VITE_FIREBASE_PROJECT_ID=…
VITE_GOOGLE_CLIENT_ID=…
```
Ces valeurs sont publiques par nature ; la sécurité repose sur les règles Firestore.
