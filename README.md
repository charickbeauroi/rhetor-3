# Rhetor III

« L’art du discours — Bien commencer, enchaîner et conclure. » PWA pour **retenir des citations et des formules** utiles à chaque moment d’un discours (ouvrir, enchaîner, illustrer, renforcer, nuancer, contredire, parler de quelqu’un, émouvoir, conclure), avec sens, contexte, exemple, auteur et œuvre (ou « Auteur inédit »), anecdotes, répétition espacée et jeu QCM. Troisième app de la suite Rhetor ; compte en ligne sur **Firebase** (Auth + Firestore, API REST).
Fonctionne **hors ligne** (collection, révision, jeu, ajout manuel). Seules les fonctions IA exigent Internet.

## Démarrer

Prérequis : **Node.js 20 ou plus récent**.

```bash
npm install
npm run dev        # http://localhost:5175
```

| Commande | Rôle |
|---|---|
| `npm run dev` | serveur de développement |
| `npm run build` | vérification TypeScript + build de production dans `dist/` (service worker inclus) |
| `npm run preview` | sert le build de production (pour tester l'installation PWA et le hors-ligne) |
| `npm test` | tests unitaires Vitest (SM-2, bascule des clés, parsing IA, normalisation, score) |
| `npm run lint` | ESLint |
| `npm run icons` | régénère les icônes PWA depuis le SVG de `scripts/generate-icons.mjs` |

> Le service worker n'est actif qu'en build de production (`npm run build && npm run preview`).

## Installer sur ses appareils

L'app doit être servie en **HTTPS** pour être installable (sauf `localhost`). Le dossier `dist/` est un site statique : il se déploie tel quel sur Netlify, Vercel, Cloudflare Pages, GitHub Pages… (prévoir la redirection de toutes les routes vers `index.html`).

- **Android / Chrome / Edge (Windows, macOS)** : bouton « Installer l'app » dans Paramètres › À propos, ou menu du navigateur.
- **iPhone / iPad** : Safari › Partager › Sur l'écran d'accueil.

## Clés IA

Paramètres › **Fournisseurs IA** › Ajouter un fournisseur. Types pris en charge :

- **Google Gemini** (`generateContent`, sortie JSON native)
- **Anthropic Claude** (API Messages, appel direct depuis le navigateur)
- **Compatible OpenAI** (`/chat/completions`) : OpenAI, Groq, OpenRouter, Mistral, DeepSeek… avec préréglages.

Ajoutez-en plusieurs et ordonnez-les par glisser-déposer : en cas de quota atteint (429), de clé refusée (401/403), de panne (5xx) ou de délai dépassé, l'app passe **sans bruit** à la suivante et met la clé fautive en pause. Les clés restent sur l'appareil ; elles peuvent être **chiffrées par un code** (AES-GCM + PBKDF2).

Les noms de modèles évoluent : si un préréglage n'est plus valide, remplacez simplement le champ « Modèle ».

### Ajouter un fournisseur

Créez un seul fichier `src/ai/providers/mon-fournisseur.ts` qui exporte `adapter: AIAdapter` (voir `gemini.ts`). Il est découvert automatiquement et apparaît dans Paramètres.

## Compte, synchronisation et mise en ligne

Avec un compte Google, les cartes se synchronisent entre appareils (Supabase). Les clés IA sont **personnelles** : chacun met les siennes, elles ne sont synchronisées que chiffrées par son code.
Étapes de mise en ligne (Supabase, Google, GitHub, Cloudflare Pages) : voir **`DEPLOIEMENT.md`**. Sans configuration, l'app fonctionne en mode local.

## Importer une liste

**Importer une liste** (barre latérale, bouton **+** sur mobile, ou depuis Ajouter) : collez vos mots ou expressions, un par ligne, même mal orthographiés. L'IA prépare une carte pour chacun en corrigeant l'orthographe ; vous vérifiez, modifiez ou supprimez chaque carte, puis enregistrez une par une ou tout d'un coup.

Sur l'écran Ajouter, **Améliorer avec l'IA** relit votre fiche (orthographe du terme comprise) et propose ses corrections champ par champ ; vous choisissez lesquelles appliquer.

## Règles de contenu, affichage et couleurs

- **Paramètres › Règles de contenu** : longueur maximale du terme, de la définition, des exemples, de l'origine, du registre, et nombre d'exemples et de synonymes. Appliqué à l'IA et à la saisie.
- **Paramètres › Affichage des cartes** : sections du verso dépliées d'emblée (toutes pliées par défaut).
- **Paramètres › Couleurs du texte** : couleur des mots principaux, de la définition, des exemples, du mot mis en évidence et des informations secondaires, réglée séparément en clair et en sombre.

## Modifier les prompts

Un fichier par prompt dans `src/ai/prompts/` : `generateCards.ts`, `completeCard.ts`, `generateDistractors.ts`, et les règles communes dans `shared.ts`. Toute réponse est validée par Zod (`src/ai/schemas.ts`).

## Architecture

```
src/
  app/          routes, layout, stores (session, toasts, file d'attente), thème, verrouillage
  components/   Card3D, CardStack, Sheet, Toaster, Confirm, ProgressRing, Segmented, Toggle…
  features/     home · generate · add · collection · review · game · settings
  ai/           providers/ (1 fichier = 1 fournisseur), router.ts (bascule), prompts/, schemas.ts
  db/           Dexie (schéma + migrations), modèle, sauvegarde/restauration
  lib/          srs.ts, normalize.ts, score.ts, crypto.ts, haptics.ts…
  styles/       tokens, thèmes clair/sombre, 8 palettes pastel
  pwa/          réseau, installation, mise à jour du service worker
```

Choix non spécifiés : voir `DECISIONS.md`. Cahier des charges d'origine : `CLAUDE.md`.
