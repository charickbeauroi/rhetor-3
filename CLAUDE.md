# PROMPT — « Lexique » : PWA de mémorisation du vocabulaire français

> Nom de travail : **Lexique** (modifiable). À coller tel quel dans Claude (Claude Code de préférence). Pour Claude Code, enregistre aussi ce fichier à la racine du projet sous le nom `CLAUDE.md` afin qu'il serve de référence permanente.

---

## 0. Rôle et méthode de travail

Tu es un développeur front-end senior et un designer produit, expert en PWA, en animations 3D CSS et en design inspiré d'Apple (iOS / visionOS). Tu construis l'application décrite ci-dessous, de bout en bout, avec un code propre, typé et maintenable.

Méthode :
1. Avant d'écrire du code, propose en quelques lignes l'arborescence du projet et le plan de livraison par phases (section 14). Attends mon « go » seulement si un point bloquant est ambigu ; sinon avance.
2. Livre phase par phase. À la fin de chaque phase : l'app doit compiler, se lancer (`npm run dev`) et être testable. Résume ce qui marche et ce qui reste à faire.
3. Quand une décision n'est pas spécifiée, choisis la solution la plus simple et la plus premium, et note-la dans un fichier `DECISIONS.md`.
4. Ne simplifie jamais les points marqués **[IMPORTANT]**.

---

## 1. Vision

Application **personnelle** (un seul utilisateur : moi) pour **recenser et mémoriser** des mots français, des groupes de mots et des expressions idiomatiques, avec leur définition et des exemples pertinents.

- **PWA installable** sur ordinateur et téléphone (Android, iOS, Windows, macOS).
- **Fonctionne avec et sans connexion.** Tout ce qui est stocké se consulte, se révise et se joue hors ligne. Seules les fonctions IA exigent Internet.
- **Interface en français uniquement.**
- **Design premium, sobre, inspiré d'Apple** : jamais flashy, jamais chargé.
- L'IA sert à **créer** les cartes (génération aléatoire, complétion). Je fournis moi-même mes **clés API** (plusieurs fournisseurs) ; l'app bascule automatiquement de l'une à l'autre si une clé est épuisée.

---

## 2. Stack technique (imposée)

| Besoin | Choix |
|---|---|
| Base | **React 18 + TypeScript + Vite** |
| PWA / hors ligne | **vite-plugin-pwa** (Workbox, `registerType: 'prompt'`, précache de l'app shell) |
| Stockage local | **IndexedDB via Dexie** |
| Style | **Tailwind CSS** + variables CSS pour les thèmes |
| Animations | **Framer Motion** + CSS 3D (`perspective`, `preserve-3d`, `backface-visibility`) |
| État UI | **Zustand** |
| Routage | **React Router** |
| Validation | **Zod** (validation stricte des JSON renvoyés par l'IA) |
| Icônes | **lucide-react** (traits fins) |
| Tests | **Vitest** (logique : SM-2, rotation de clés, parsing IA) |

Pas de serveur : l'app est 100 % front-end, les appels IA partent directement du navigateur.

---

## 3. Modèle de données (Dexie / IndexedDB)

### 3.1 `cards` (cartes enregistrées)

```ts
type CardKind = 'mot' | 'groupe' | 'expression';          // mot simple, groupe de mots, expression idiomatique
type Level = 'courant' | 'soutenu' | 'litteraire' | 'rare';

interface Card {
  id: string;                  // uuid
  kind: CardKind;
  term: string;                // le mot / groupe / expression
  pos?: string;                // classe grammaticale (nom masc., verbe, loc. adv., etc.)
  level: Level;
  definition: string;          // courte, claire, 1 à 2 phrases
  examples: string[];          // 2 à 3 exemples pertinents
  synonyms?: string[];
  origin?: string;             // courte note d'origine / étymologie (optionnel)
  register?: string;           // familier, soutenu, etc. (optionnel)
  distractors: string[];       // 3 mauvaises réponses plausibles (pour le jeu hors ligne)  [IMPORTANT]
  tags: string[];
  favorite: boolean;
  source: 'ia-aleatoire' | 'manuel' | 'manuel-ia';
  pendingCompletion?: boolean; // ajout manuel en attente de complétion IA (file d'attente hors ligne)
  createdAt: number;
  updatedAt: number;
  // Répétition espacée (SM-2)
  srs: {
    ease: number;              // facteur de facilité, défaut 2.5
    interval: number;          // en jours
    repetitions: number;
    dueAt: number;             // timestamp de la prochaine révision
    lastReviewedAt?: number;
  };
  stats: { seen: number; correct: number; wrong: number };
}
```

### 3.2 `providers` (clés API)

```ts
interface Provider {
  id: string;
  label: string;               // nom libre (ex. « Gemini perso »)
  type: 'openai-compatible' | 'gemini' | 'anthropic';
  baseUrl?: string;            // pour openai-compatible (OpenAI, Groq, OpenRouter, Mistral, DeepSeek…)
  model: string;
  apiKey: string;              // stockée localement (voir sécurité §6.4)
  priority: number;            // ordre de bascule (0 = premier)
  enabled: boolean;
  pausedUntil?: number;        // mise en pause automatique après erreur de quota
  lastError?: string;
  lastUsedAt?: number;
}
```

### 3.3 `settings`, `gameSessions`, `dailyStats`

- `settings` : thème (clair/sombre/auto), palette pastel, objectif quotidien, options d'animation, haptique, sons, paramètres de génération par défaut.
- `gameSessions` : date, mode, score, nombre de bonnes réponses, meilleure série.
- `dailyStats` : date, cartes révisées, cartes ajoutées, points.

---

## 4. Structure de la carte (affichage) — épurée pour mémoriser

**Recto** : uniquement le terme (grand, typographie élégante, couleur d'accent), plus un petit badge discret du type (mot / groupe / expression). Rien d'autre.

**Verso** (hiérarchie claire, beaucoup d'air) :
1. Le terme (rappel, plus petit, couleur d'accent) + classe grammaticale en petit
2. **Définition** (texte principal, lisible)
3. **Exemples** (2–3 phrases, le terme mis en évidence dans la phrase)
4. En option, repliable : synonymes, registre, origine

Le rendu doit rester minimaliste : pas de bordures lourdes, pas de dégradés criards. Un seul accent de couleur par carte, issu de la palette choisie.

---

## 5. Écrans et navigation

- **Mobile** : barre d'onglets inférieure flottante en verre dépoli (type iOS).
- **Ordinateur** : barre latérale élégante à gauche.
- Écrans : **Accueil · Générer · Ajouter · Ma collection · Réviser · Jouer · Paramètres**.

### 5.1 Accueil
Salutation sobre, objectif du jour (anneau de progression), nombre de cartes à réviser aujourd'hui, série (streak), accès rapide à Réviser / Jouer / Générer. Une « carte du jour » 3D en aperçu.

### 5.2 Générer (aléatoire par IA) — nécessite Internet
- Choix : type (mot / groupe / expression / mélange), niveau (courant → rare, multi-sélection), thème optionnel (champ libre : « nature », « émotions », « droit »…), nombre de cartes (1 à 10).
- L'IA propose des cartes **jamais déjà présentes dans ma collection** : envoyer à l'IA la liste (tronquée si trop longue) de mes termes déjà enregistrés **[IMPORTANT]**, et filtrer aussi côté client les doublons (comparaison normalisée : minuscules, sans accents, sans ponctuation).
- Les cartes générées s'affichent en pile 3D. Pour chacune : **Enregistrer** (⭐/✓) ou **Ignorer**. Une carte non enregistrée disparaît définitivement à la fermeture de l'écran (confirmation si des cartes non enregistrées restent).
- Bouton « Régénérer » pour en obtenir d'autres.

### 5.3 Ajouter (manuel)
- Je saisis le **terme** (obligatoire) et je choisis le type et le niveau.
- Je peux remplir moi-même la définition, les exemples, etc. **ou** appuyer sur « Compléter avec l'IA » : l'IA remplit **uniquement les champs vides** et ne touche jamais à ce que j'ai écrit.
- Aperçu en direct de la carte pendant la saisie (le flip 3D fonctionne dans l'aperçu).
- Hors ligne : je peux enregistrer le terme seul avec `pendingCompletion = true`. Dès le retour de la connexion, l'app propose de compléter les cartes en attente (en lot, avec progression).
- Les `distractors` sont générés à la complétion IA. Si j'ai tout écrit moi-même sans IA, ils sont générés plus tard (voir §7.4) ; le jeu ignore temporairement les cartes sans distracteurs ou en génère localement des approximations (autres définitions de ma collection) **[IMPORTANT]**.

### 5.4 Ma collection
Grille/liste de toutes mes cartes (accessible hors ligne). Recherche instantanée, filtres (type, niveau, tag, favoris, « à réviser »), tri, sélection multiple (supprimer, taguer). Ouvrir une carte = vue détail avec flip + modifier / supprimer / ajouter aux favoris.

### 5.5 Réviser (révision libre + répétition espacée)
- Sources : toute la collection, favoris, un tag, ou **« À réviser aujourd'hui »** (cartes dont `dueAt` est dépassé).
- La carte apparaît côté recto ; je la retourne (tap/clic/espace) ; puis je note : **À revoir / Difficile / Bien / Facile**. L'algorithme **SM-2 simplifié** replanifie la carte.
- Gestes : balayage, raccourcis clavier (Espace = retourner, 1/2/3/4 = notes), fluidité sur mobile.
- Fin de session : récapitulatif sobre.

### 5.6 Jouer (jeu QCM avec points)
- Choix du contenu : **mots simples**, **expressions idiomatiques**, **groupes de mots** ou **mélange**.
- Modes : 
  1. **Définition → trouver le terme**
  2. **Terme → trouver la définition**
  3. **Phrase à trou** (le terme est masqué dans un exemple)
- 4 choix de réponse en bas ; la bonne réponse + 3 `distractors` de la carte, mélangés. Aucun appel IA pendant la partie : le jeu marche **100 % hors ligne** **[IMPORTANT]**.
- Au bon choix : la carte se retourne avec une animation satisfaisante, points gagnés. Au mauvais : léger tremblement, la bonne réponse est révélée.
- **Points** : base + bonus de rapidité + bonus de série. Les points restent simples et lisibles.
- Parties de 10 cartes (réglable) ; écran de résultat avec score, meilleure série, cartes ratées (avec bouton « Réviser les ratées »). Le résultat met aussi à jour les stats de chaque carte.

### 5.7 Paramètres
- **Apparence** : mode Clair / Sombre / Automatique ; **palette de couleurs pastel** au choix (voir §8.3) ; réduire les animations ; retour haptique ; sons discrets.
- **Fournisseurs IA** (§6).
- **Génération** : valeurs par défaut (type, niveau, nombre).
- **Objectif quotidien** (nombre de cartes).
- **Données** : exporter / importer en JSON, tout effacer (avec double confirmation).
- **À propos / installer l'app** (bouton d'installation PWA quand disponible).

---

## 6. Couche IA multi-fournisseurs

### 6.1 Adaptateurs
Une interface commune `AIProvider.complete(prompt, options) → texte` avec trois implémentations :
- **openai-compatible** : `POST {baseUrl}/chat/completions` (couvre OpenAI, Groq, OpenRouter, Mistral, DeepSeek, etc.). `baseUrl` et `model` sont saisis par l'utilisateur, avec des préréglages (boutons) pour les fournisseurs courants.
- **gemini** : API Google Generative Language (`generateContent`), avec sortie JSON demandée (`responseMimeType: application/json`).
- **anthropic** : API Messages, avec l'en-tête `anthropic-dangerous-direct-browser-access: true` pour permettre l'appel depuis le navigateur.

L'ajout d'un nouvel adaptateur doit se faire en créant un seul fichier, sans toucher au reste.

### 6.2 Bascule automatique des clés **[IMPORTANT]**
Un `AIRouter` central :
1. Parcourt les fournisseurs `enabled`, non en pause, triés par `priority`.
2. Essaie le premier. Si l'erreur est de type **quota / limite de débit (429, `RESOURCE_EXHAUSTED`)**, **clé invalide (401/403)**, **panne serveur (5xx)** ou **timeout**, il passe immédiatement au suivant **sans que je le voie**.
3. Met la clé fautive en pause (`pausedUntil`) : quota → quelques heures (réglable, défaut 6 h) ; clé invalide → désactivée jusqu'à correction ; 5xx/timeout → quelques minutes.
4. Si **tous** les fournisseurs échouent : message clair et sobre (« Aucune IA disponible pour le moment »), avec le détail dans un panneau repliable.
5. Un petit indicateur discret affiche quel fournisseur est actif et signale une clé en pause. Aucune alerte envahissante.
6. Retry avec backoff court pour les erreurs transitoires avant de basculer.

Dans Paramètres : liste réordonnable (glisser-déposer) des fournisseurs, bouton « Tester la clé », état (actif / en pause jusqu'à… / invalide), activation/désactivation.

### 6.3 Sorties JSON strictes **[IMPORTANT]**
Toute réponse IA est demandée en **JSON uniquement**, extraite (retirer d'éventuels blocs ```), parsée puis **validée avec Zod**. En cas de JSON invalide : 1 nouvelle tentative avec un message de correction, puis bascule vers le fournisseur suivant. Jamais de texte libre injecté directement dans l'interface.

### 6.4 Sécurité des clés
- Les clés restent **uniquement sur l'appareil** (IndexedDB), jamais envoyées ailleurs que vers le fournisseur choisi.
- Champ masqué avec bouton « afficher ».
- **Option** : chiffrement des clés par un code (WebCrypto, AES-GCM, clé dérivée par PBKDF2) ; si activé, le code est demandé au lancement de l'app.
- Les clés ne figurent **jamais** dans l'export JSON, sauf case explicite « inclure les clés » (avertissement affiché).
- Ne jamais logger les clés.

---

## 7. Prompts IA (à écrire et à isoler dans `src/ai/prompts/`)

Chaque prompt est un fichier séparé, facile à modifier par moi ensuite. Tous : en français, sortie JSON stricte, schéma explicite dans le prompt. Écris une **première version soignée** de chacun ; je les affinerai ensuite.

### 7.1 `generateCards`
Entrées : type(s), niveau(x), thème, nombre, liste des termes déjà connus.
Consignes à inclure :
- Proposer des termes **intéressants, utiles, non banals**, du niveau demandé ; pas de mots déjà dans la liste.
- Définition **courte, exacte, sans jargon, sans répéter le terme** dans sa définition.
- **Exemples pertinents** : 2 à 3 phrases naturelles, variées, qui **montrent le sens en contexte** (pas de phrases creuses du type « Ce mot est difficile »), avec le terme présent tel quel ou conjugué/accordé correctement.
- Pour une expression idiomatique : donner le **sens figuré** (pas la lecture littérale), un exemple d'emploi réel, et éventuellement l'origine en une phrase.
- Fournir 3 `distractors` : de **fausses définitions plausibles**, de même longueur et de même registre que la bonne, ni absurdes ni trop proches de la vérité (aucune ne doit pouvoir être considérée correcte).

### 7.2 `completeCard`
Entrées : terme + champs déjà remplis par moi. L'IA ne renvoie **que les champs manquants** ; elle ne reformule pas ce que j'ai écrit. Si le terme est ambigu, choisir le sens le plus courant et le dire dans un champ `note`.

### 7.3 `generateDistractors`
Entrées : terme, bonne définition, mode de jeu. Renvoie 3 mauvaises réponses plausibles, adaptées au mode (définitions fausses, ou termes voisins pour le mode « Définition → terme »).

### 7.4 Rattrapage des distracteurs
Une tâche en arrière-plan (quand je suis en ligne) génère les `distractors` manquants pour les cartes qui n'en ont pas, par petits lots, en respectant la rotation des clés.

### Schéma JSON attendu (cartes)
```json
{
  "cards": [
    {
      "kind": "mot | groupe | expression",
      "term": "…",
      "pos": "…",
      "level": "courant | soutenu | litteraire | rare",
      "definition": "…",
      "examples": ["…", "…"],
      "synonyms": ["…"],
      "origin": "…",
      "register": "…",
      "distractors": ["…", "…", "…"]
    }
  ]
}
```

---

## 8. Design system (premium, esprit Apple)

### 8.1 Principes
- Beaucoup d'espace blanc, hiérarchie typographique nette, coins très arrondis (16–28 px), ombres douces et diffuses.
- **Verre dépoli (glassmorphism sobre)** : `backdrop-filter: blur()` + fond translucide, uniquement pour les barres, feuilles et surfaces flottantes. Pas d'abus.
- Police système Apple : `-apple-system, "SF Pro Display", "SF Pro Text", Inter, system-ui` ; pour les termes sur les cartes, une serif élégante (ex. **Newsreel / Fraunces / Playfair** via police locale ou auto-hébergée) afin de donner du caractère. Polices **auto-hébergées** (fonctionnement hors ligne).
- Transitions fluides, rebond doux (ressorts Framer Motion : `stiffness ~300, damping ~30`), jamais de mouvement brusque.
- Feuilles modales qui montent du bas (bottom sheets) sur mobile.
- Respect de `prefers-reduced-motion` et `prefers-color-scheme`.
- Zones tactiles ≥ 44 px, safe-areas iOS (`env(safe-area-inset-*)`).

### 8.2 Carte 3D **[IMPORTANT]**
- Flip 3D sur l'axe Y (`rotateY(180deg)`) avec `perspective` ~1200 px, `transform-style: preserve-3d`, `backface-visibility: hidden` sur les deux faces.
- Léger **effet de profondeur au survol/toucher** : inclinaison suivant le pointeur (tilt) + reflet lumineux subtil qui suit le doigt/souris.
- Ombre dynamique qui se déplace pendant la rotation.
- Pile de cartes (Générer, Réviser) : cartes superposées avec décalage et échelle, glissement pour passer à la suivante.
- Animations à 60 fps : n'animer que `transform` et `opacity`, utiliser `will-change` avec parcimonie.
- Mode « animations réduites » : fondu simple à la place du flip 3D.

### 8.3 Thèmes
- **Modes** : Clair, Sombre, Automatique (suit le système). Les deux soignés, avec des surfaces et contrastes adaptés (accessibilité AA minimum).
- **Palettes pastel au choix** (variables CSS, changement instantané et sauvegardé). Propose au moins 8 palettes, chacune avec un accent principal, un accent secondaire et des teintes de surface adaptées au clair et au sombre : par exemple *Lavande, Menthe, Pêche, Ciel, Rose poudré, Sauge, Beurre, Lilas gris*. 
- Sélecteur de palette dans Paramètres sous forme de pastilles avec aperçu en direct sur une mini-carte.
- Le texte doit rester parfaitement lisible : en mode sombre, utiliser des versions pastel désaturées et plus profondes.

### 8.4 Détails de finition
Micro-interactions (boutons qui s'enfoncent légèrement), squelettes de chargement élégants pendant les appels IA, états vides illustrés avec sobriété, retour haptique (`navigator.vibrate`) discret quand c'est pris en charge, sons très doux et désactivables.

---

## 9. PWA et hors ligne **[IMPORTANT]**

- `manifest.webmanifest` complet : nom, nom court, icônes (192, 512, maskable), `display: standalone`, `theme_color` et `background_color`, `lang: fr`, `orientation: any`.
- Fournir des **icônes générées** (script ou placeholders propres) pour toutes les tailles, y compris `apple-touch-icon` ; balises meta iOS (`apple-mobile-web-app-capable`, status bar).
- **Service worker** (Workbox) : précache de tout l'app shell et des polices ; l'app démarre instantanément hors ligne ; mise à jour avec un toast sobre « Nouvelle version disponible — Actualiser ».
- Les appels vers les API IA ne sont **jamais** mis en cache.
- **Détection de connexion** (`navigator.onLine` + événements) : badge discret « Hors ligne » ; les boutons IA se grisent avec une explication au toucher ; tout le reste fonctionne.
- Bouton d'installation personnalisé (événement `beforeinstallprompt`) + instructions courtes pour iOS (Partager → Sur l'écran d'accueil).
- Demander `navigator.storage.persist()` pour limiter le risque d'effacement des données par le navigateur.
- Responsive de bout en bout : mobile d'abord, puis tablette, puis grand écran avec barre latérale. Tester 360 px de large jusqu'à 1920 px.

---

## 10. Algorithme de répétition espacée (SM-2 simplifié)

Notes : `À revoir = 0`, `Difficile = 3`, `Bien = 4`, `Facile = 5`.
- Si note < 3 : `repetitions = 0`, `interval = 0` (revient dans la session, puis demain).
- Sinon : `repetitions++` ; `interval` = 1 jour (1ʳᵉ), 3 jours (2ᵉ), puis `interval × ease` ; `ease += 0.1 − (5 − note) × (0.08 + (5 − note) × 0.02)`, plancher à 1.3.
- `dueAt` = maintenant + `interval` jours. Les résultats du **jeu** alimentent aussi le SRS (bonne réponse = « Bien », mauvaise = « À revoir »).
- Code pur, isolé dans `src/lib/srs.ts`, **couvert par des tests unitaires**.

---

## 11. Export / import

- **Export JSON** (version du schéma incluse) : cartes, paramètres, statistiques ; clés API exclues par défaut.
- **Import JSON** avec validation Zod, aperçu du nombre de cartes, choix « Fusionner » (ignorer les doublons) ou « Remplacer ».
- Rappel discret d'exporter si je n'ai pas sauvegardé depuis longtemps (ex. 30 jours).
- Prévoir un champ `schemaVersion` et un système de **migrations Dexie** pour les évolutions futures.

---

## 12. Accessibilité et qualité

- Navigation clavier complète, focus visibles, rôles ARIA corrects, `aria-live` pour les résultats du jeu.
- Le flip 3D doit rester utilisable au clavier et avec lecteur d'écran (le contenu du verso est lisible dans le DOM de façon logique).
- Gestion d'erreurs partout (réseau, JSON, IndexedDB), messages en français clair, jamais de crash blanc (Error Boundary).
- Code organisé par fonctionnalités, composants petits, types stricts (`strict: true`), pas de `any`.
- Lint (ESLint) + Prettier configurés.

---

## 13. Arborescence cible (à valider par toi)

```
src/
  app/            # routes, layout, providers
  components/     # UI réutilisable (Card3D, CardStack, GlassBar, Sheet, Toast…)
  features/
    home/ generate/ add/ collection/ review/ game/ settings/
  ai/
    providers/    # openai-compatible.ts, gemini.ts, anthropic.ts
    router.ts     # bascule automatique des clés
    prompts/      # generateCards.ts, completeCard.ts, generateDistractors.ts
    schemas.ts    # schémas Zod
  db/             # Dexie, migrations, requêtes
  lib/            # srs.ts, normalize.ts, score.ts, crypto.ts, haptics.ts
  styles/         # tokens, thèmes, palettes
  pwa/            # enregistrement du SW, installation, détection réseau
```

---

## 14. Plan de livraison par phases

1. **Fondations** : projet Vite + TS + Tailwind, PWA installable hors ligne, design tokens, thèmes clair/sombre + palettes, layout responsive (barre latérale / onglets), Dexie + modèle de données.
2. **Carte 3D + Collection** : composant `Card3D` (flip, tilt, reflet), grille, recherche, filtres, vue détail, CRUD manuel.
3. **Ajout manuel + couche IA** : adaptateurs, `AIRouter` avec bascule/pause, écran Paramètres > Fournisseurs, tests, prompts v1, « Compléter avec l'IA », file d'attente hors ligne.
4. **Génération aléatoire** : écran Générer, pile 3D, enregistrer/ignorer, anti-doublons, rattrapage des distracteurs.
5. **Réviser** : SM-2, sessions, gestes et raccourcis, objectif du jour.
6. **Jouer** : trois modes, scoring, séries, résultats, intégration au SRS.
7. **Finitions** : export/import, chiffrement optionnel des clés, stats, accueil, polissage des animations, accessibilité, audit Lighthouse (PWA ≥ 90).

---

## 15. Critères d'acceptation

- [ ] Installable sur Android, iOS, Windows/macOS ; ouvre et fonctionne **sans connexion** (collection, révision, jeu, ajout manuel).
- [ ] Ajout de plusieurs clés API de fournisseurs différents ; **bascule automatique et invisible** quand une clé atteint son quota.
- [ ] Génération aléatoire : cartes non enregistrées perdues, cartes enregistrées conservées ; aucun doublon avec ma collection.
- [ ] Ajout manuel avec complétion IA qui ne modifie jamais mes champs remplis.
- [ ] Jeu QCM 100 % hors ligne, 3 modes, points, série, résultats.
- [ ] Révision avec répétition espacée et liste « À réviser aujourd'hui ».
- [ ] Flip 3D fluide (60 fps) sur téléphone milieu de gamme ; mode animations réduites fonctionnel.
- [ ] Clair / sombre / auto + au moins 8 palettes pastel sélectionnables.
- [ ] Export/import JSON fiable.
- [ ] Interface 100 % en français, sobre, premium, sans effet criard.

---

**Commence par la section 0 : propose l'arborescence et le plan, puis lance la Phase 1.**
