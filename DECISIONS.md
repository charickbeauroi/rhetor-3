# Décisions

Choix faits là où le cahier des charges laissait la place, en privilégiant le plus simple et le plus premium.

## Produit
- **Nom** : « Rhetor » (nom du dossier) au lieu du nom de travail « Lexique ».
- **Navigation mobile** : 7 écrans ne tiennent pas dans une barre d'onglets lisible. La barre flottante contient Accueil · Collection · **+** · Réviser · Jouer ; le **+** ouvre une feuille « Générer avec l'IA / Ajouter manuellement » ; Paramètres est dans l'en-tête. Sur ordinateur, la barre latérale liste les 7 écrans.
- **Générer** : bouton supplémentaire « Tout enregistrer » (étoile). Les termes déjà proposés dans la session sont aussi envoyés à l'IA pour que « Régénérer » ne repropose pas les cartes ignorées. On demande 2 cartes de plus que le nombre voulu pour compenser les doublons filtrés côté client.
- **Ajout manuel** : un champ rempli par l'IA porte une pastille « IA » qui disparaît dès qu'on le modifie. Si la définition est vide à l'enregistrement, la carte part en `pendingCompletion` (hors ligne comme en ligne).
- **Doublon manuel** : avertissement avec possibilité d'enregistrer quand même.
- **Carte du jour** : choisie de façon déterministe à partir de la date.
- **Série (streak)** : jours consécutifs avec au moins une carte révisée ou jouée ; la série n'est pas rompue tant que la journée en cours n'est pas finie.
- **Objectif du jour** : compte les révisions et les réponses en jeu.

## Jeu
- **Mode « Définition → terme » et « Phrase à trou »** : les `distractors` du modèle sont des *définitions*, inutilisables ici. Champ ajouté `termDistractors` (3 termes voisins) généré par le rattrapage en arrière-plan ; à défaut, d'autres termes de la collection (même type en priorité).
- **Mode « Terme → définition »** : `distractors` de la carte, complétés si besoin par d'autres définitions de la collection.
- Une carte n'est jouable que si 4 options distinctes existent ; il faut donc au moins 4 cartes complètes.
- **Sélection** : priorité aux cartes dues et aux points faibles, avec une part de hasard.
- **Points** : 100 par bonne réponse + bonus de rapidité jusqu'à 50 (linéaire sur 10 s) + bonus de série de 10 par réponse consécutive (plafonné à 50).
- Le jeu met à jour SRS et statistiques immédiatement après chaque réponse (une partie abandonnée compte donc quand même).

## Répétition espacée
- SM-2 simplifié conforme au §10. « À revoir » ne modifie pas `ease` (la formule du §10 ne s'applique qu'aux notes ≥ 3) ; la carte revient en fin de session et est replanifiée à J+1.
- Les boutons de note affichent le prochain intervalle.
- Balayage après retournement : droite = « Bien », gauche = « À revoir ».

## IA
- **Registre de fournisseurs** : `import.meta.glob('./providers/*.ts')` ; chaque fichier exporte `adapter`. Le type `ProviderType` reste ouvert (`string`).
- **Gemini** : clé passée dans l'en-tête `x-goog-api-key` plutôt que dans l'URL.
- **OpenAI-compatible** : `response_format: json_object` demandé ; si le modèle le refuse (400), nouvelle tentative sans.
- **Classement des erreurs** : 429/402 et 400 mentionnant « quota » → quota ; 401/403 → invalide ; 5xx/timeout → pause 5 min ; erreur réseau hors ligne → arrêt immédiat sans pénaliser les clés.
- **Retry** : 1 nouvelle tentative après 600 ms pour 5xx/timeout ; 1 message de correction pour un JSON invalide ; puis bascule.
- **Délai** : 60 s par appel.
- **Pause quota** : réglable de 1 à 24 h (défaut 6 h).
- **Rattrapage des distracteurs** : au démarrage et au retour de connexion, lots de 3 cartes, 5 lots au plus, espacés de 4 s.
- Les cartes en attente de complétion sont proposées via un toast « Compléter » au retour de connexion, et dans un bandeau de la collection (progression affichée).
- La liste de termes connus envoyée à l'IA est tronquée à 400 termes.

## Sécurité
- Le code de chiffrement doit faire au moins 4 caractères. 210 000 itérations PBKDF2-SHA-256.
- Au lancement, si le chiffrement est actif, un écran demande le code ; « Continuer sans IA » permet d'utiliser tout le reste.
- L'export « avec les clés » contient les clés **en clair** (avertissement) ; si l'app est verrouillée, les clés chiffrées ne sont pas exportées. Les paramètres de chiffrement ne sont jamais exportés.

## Design
- Polices auto-hébergées via Fontsource : **Inter** (repli de SF Pro) et **Fraunces** (axe `opsz`) pour les termes.
- 8 palettes (Lavande, Menthe, Pêche, Ciel, Rose poudré, Sauge, Beurre, Lilas gris), générées avec un contrôle de contraste : l'accent est ≥ 4,9:1 sur blanc en clair et ≥ 8:1 sur surface en sombre.
- Couleur de la barre d'état (`theme-color`) adaptée à la palette et au mode.

## Données
- `schemaVersion` = 1. Migrations Dexie : ajouter `this.version(2).stores(...).upgrade(...)` dans `src/db/db.ts`.
- Import « Fusionner » : ignore les termes déjà présents (comparaison normalisée) ; les clés éventuelles ne remplacent pas des fournisseurs existants.
- Rappel d'export après 30 jours sans sauvegarde, à partir de 10 cartes.

## Règles de contenu (v1.1)
- Plafonds par défaut (`src/lib/limits.ts`) : terme 50 car., définition 140, chaque exemple 120, 2 exemples, 3 synonymes, origine 120, registre 25. Réglables dans Paramètres › Règles de contenu.
- **IA** : les plafonds sont écrits dans chaque prompt. Tolérance de 10 % (les modèles comptent mal). Exemples et synonymes en trop sont coupés ; exemples trop longs écartés ; origine ou registre trop longs simplement retirés. Une carte générée dont le terme, la définition ou les distracteurs dépassent est écartée ; si toutes dépassent, la réponse est rejetée et l'IA reçoit un message de correction, puis bascule vers le fournisseur suivant. En complétion, une définition trop longue déclenche aussi la correction.
- **Saisie manuelle** : plafond strict (`maxLength`) et compteur discret qui devient ambre à 90 %, rouge au-delà. L'enregistrement est bloqué si une carte ancienne dépasse les nouveaux plafonds (message explicite).
- Les cartes déjà enregistrées ne sont jamais tronquées.

## Verso épuré (v1.1)
- Le verso n'affiche que le terme, la classe grammaticale, le niveau et la définition. Exemples, synonymes, registre et origine sont des lignes repliables (aperçu du contenu : nombre d'exemples, premier synonyme…), toutes pliées par défaut ; réglage dans Paramètres › Affichage des cartes.
- Déplier une ligne ne retourne pas la carte.
- Au repos, la carte est rendue sans transformation 3D (rendu « à plat ») : Chrome floutait le texte d'un verso retourné en 3D sur les écrans haute densité. La 3D ne sert que pendant la rotation et l'inclinaison.

## Couleurs du texte (v1.1)
- Cinq rôles : mots principaux, définition, exemples, mot mis en évidence dans les exemples, informations secondaires. Par défaut ils suivent la palette (variables `--c-*` dérivées de `--accent`, `--ink`, `--muted`).
- Les surcharges sont enregistrées **par mode** (clair et sombre séparés), car une couleur lisible sur fond clair l'est rarement sur fond sombre. On règle le mode actif.
- Avertissement « Peu lisible » sous 4,5:1 de contraste avec le fond (3:1 pour les informations secondaires), sans bloquer le choix.
- Bouton « Palette » par rôle et « Revenir aux couleurs de la palette » pour tout réinitialiser.

## Import en lot (v1.2)
- Écran « Importer une liste » (`/importer`), accessible depuis la barre latérale, le bouton **+** sur mobile et l'écran Ajouter.
- Lecture de la liste : une entrée par ligne ; puces, numéros, guillemets et ponctuation finale retirés ; doublons fusionnés (casse et accents ignorés). Les virgules internes sont gardées (« qui vivra, verra »). 60 entrées au plus par import. Les termes déjà dans la collection sont écartés avant l'appel à l'IA.
- Options : type imposé ou détecté par l'IA ; tag commun facultatif.
- Traitement par lots de 5 termes (un appel IA par lot), avec la bascule de clés habituelle. Chaque lot doit renvoyer exactement une fiche par entrée, conforme aux règles de longueur ; sinon correction puis fournisseur suivant. Un lot en échec est listé dans « Termes non traités » avec un bouton Réessayer. Si aucune IA n'est disponible, les lots restants sont mis de côté sans être tentés.
- L'IA corrige l'orthographe et retrouve la forme consacrée des expressions. Toute différence autre que la casse ou les espaces est signalée (« corrigé de … »). Un terme non reconnu est montré comme tel : on peut le corriger (puis « Améliorer avec l'IA ») ou le supprimer.
- Les brouillons vivent en mémoire (Zustand) : on peut quitter l'écran pendant la préparation, un toast prévient quand les cartes sont prêtes. Recharger la page les perd (avertissement du navigateur).
- Revue : aperçu 3D, modification (même éditeur que l'écran Ajouter, avec compteurs et IA), suppression avec « Annuler », enregistrement unitaire ou « Tout enregistrer ». Ce dernier laisse de côté les doublons, les termes non reconnus et les cartes qui dépassent les règles.

## Éditeur de carte et « Améliorer avec l'IA » (v1.2)
- L'éditeur (`src/features/editor/`) est partagé par l'écran Ajouter et la modification des brouillons d'import.
- Compteurs en **caractères restants** (« 106 caractères restants », « 3 en trop ») ; chaque exemple a son compteur dans le champ.
- Deux actions IA :
  - **Compléter les vides** : comportement du cahier des charges, ne touche jamais à ce qui est saisi.
  - **Améliorer avec l'IA** : relecture complète. Corrige l'orthographe du terme et sa forme consacrée, retouche a minima les champs remplis, remplit les vides, peut rectifier un type ou un niveau manifestement faux. Rien n'est appliqué d'office : chaque changement est présenté (avant barré / après), coché par défaut, et l'utilisateur choisit ce qu'il applique. Les champs appliqués portent la pastille « IA ». Terme introuvable : message dédié, rien n'est modifié.

## v1.3 — Cartes du jour, dossiers, jeu chronométré, compte et synchronisation

### Contenu des cartes
- **Clarté « enfant de 7 ans »** : règle prioritaire dans tous les prompts (génération, import, compléter, améliorer, kits). Elle s'applique aussi aux fausses définitions du QCM, pour que la bonne réponse ne se repère pas à sa simplicité.
- **Registre et origine supprimés** : ni affichés, ni générés, ni saisis (migration v3 de la base : retirés des cartes existantes ; l'IA peut encore les renvoyer, ils sont ignorés). Le **niveau** ne sert plus qu'à choisir quoi générer : il n'apparaît plus sur les cartes ni dans l'éditeur.
- Verso : mot (petit, en haut), classe grammaticale, définition ; exemples et synonymes à déplier.

### Cartes du jour
- 10 cartes en haut de l'accueil, sous « Bonjour, [surnom] ». Une génération IA par jour (1 appel), mots absents de la collection et des cartes du jour des 7 derniers jours. Hors ligne ou sans clé : 10 cartes de la collection au hasard (sans ✓), remplacées par des mots nouveaux si la connexion revient dans la journée et qu'aucune carte n'a été cochée.
- Pile en boucle : glisser (sur les deux faces) envoie la carte derrière ; l'ordre est mémorisé.
- Rond ✓ : gris → vert = carte enregistrée ; décocher la retire (dans la journée). Déjà dans la collection → message, rien n'est dupliqué.

### Collection
- Recto = carte complète (mot, définition, exemples/synonymes à déplier) ; verso = dos décoratif neutre (motif en losanges, médaillon « R », couleurs de la palette).
- **Dossiers** : un seul niveau, une carte par dossier ; teintes pastel ; icônes en verre dépoli. Tuiles « Toutes », « Non rangées », dossiers, « + Nouveau ». Supprimer un dossier renvoie ses cartes dans « Non rangées ». Déplacement : sélection multiple « Déplacer vers… », fiche de la carte, glisser-déposer sur ordinateur.
- **Ranger avec l'IA** : lots de 40 cartes ; l'IA réutilise les dossiers existants (nom exact) ou en propose (6 au plus par lot, thèmes larges). Proposition modifiable (renommer un nouveau dossier, changer une carte de dossier, la laisser non rangée) puis « Appliquer ». Les nouvelles cartes (générées, importées, cartes du jour) arrivent dans « Non rangées ».

### Jeu
- Minuteur par carte (Paramètres › Jeu, 15 s par défaut, 5 à 60 s), anneau sur la carte, en pause si l'onglet est caché. Temps écoulé = raté.
- Après la réponse : la carte se retourne sur la bonne réponse ; liseré vert/rouge discret 2 s, puis seule reste une petite pastille (« Réussi · +140 », « Raté », « Temps écoulé »). Rien ne passe tout seul : glisser ou « Suivante ». Toucher retourne la carte.
- Bonus de rapidité proportionnel au temps restant sur le minuteur.

### Kits d'exercices
- Chaque carte créée par l'IA reçoit d'emblée 3 fausses définitions + 3 mots pièges (+ un exemple contenant le mot si besoin pour la phrase à trou) : le jeu ne rappelle jamais l'IA.
- Carte sans kit (ajoutée hors ligne) : jouable tout de suite avec des pièges pris dans la collection (même type, longueur proche, jamais un synonyme) ; la tâche de fond prépare le vrai kit au retour de la connexion.
- **Appels groupés** : kits par lots de 10 cartes (1 appel), renouvellement des pièges après 10 parties d'une carte.
- Compteur d'appels du jour par clé (propre à l'appareil, non synchronisé).

### Interface
- En-tête mobile coloré « effet glace » (dégradé de la palette, flou, reflet), logo blanc, boutons Guide (bouée, ex-ampoule) et Paramètres. Pour Lavande : `#806FD2 → #6352C4`, le violet du logo approfondi pour que le texte blanc reste lisible (≥ 3:1 pour le titre, ≥ 4,5:1 côté droit). Barre d'état du téléphone assortie. Sur ordinateur, la barre latérale reste claire.
- Sélecteur de couleur maison : nuancier, curseur de teinte, champ `#RRGGBB` (7 caractères), copier, teintes conseillées lisibles selon le mode, indicateur de contraste.
- Guide : 10 sections repliables avec recherche.

### Compte et synchronisation
- **Supabase** (Postgres + RLS) avec une table générique `records` (une ligne par enregistrement local). Connexion **Google** (OAuth PKCE).
- « Local d'abord » : IndexedDB reste la source ; empreinte de chaque enregistrement mémorisée au dernier échange pour détecter les changements locaux sans instrumenter le code. Réception puis envoi, toutes les 30 s, au retour du réseau, au retour sur l'app, à la connexion.
- Conflit : la version la plus récente l'emporte (une modification locale est toujours datée après la dernière version échangée, contre les horloges décalées). Statistiques du jour fusionnées par maximum. Premier échange sur un appareil : les réglages du compte font foi (dont le chiffrement des clés).
- **Clés IA** : synchronisées uniquement chiffrées (code personnel) ; une clé en clair ne quitte jamais l'appareil. Les champs propres à l'appareil (pause, compteur, erreurs) ne sont pas synchronisés.
- Onboarding : Google (ou « Continuer sans compte ») → surnom → photo (Google ou galerie, compressée en 256 px) → clé IA (Gemini, Groq ou Mistral, avec lien vers la page de clé) → code → fin. Sur un appareil déjà configuré, la connexion Google récupère le compte et saute l'onboarding.
- « Tout effacer » vide cet appareil et déconnecte ; les données du compte restent en ligne.
- Sans variables `VITE_SUPABASE_*` : mode local (bouton Google masqué).
- Anti-pause : GitHub Actions appelle la fonction `ping()` deux fois par jour.
- Hébergement : Cloudflare Pages (bande passante illimitée en gratuit), en-têtes de cache dans `public/_headers`.

## v1.4 — IA gratuites, plusieurs clés, logo plume, accueil en deux colonnes

- **Catalogue d'IA** (`src/ai/catalog.ts`) : seulement des IA gratuites qui acceptent les appels depuis le navigateur, testées le 16/12/2026 : Gemini, Groq, Mistral, OpenRouter, Cohere (clé d'essai, 1 000 appels/mois), Hugging Face (petit crédit mensuel). Écartées : Cerebras, SambaNova, NVIDIA (bloquent le navigateur), GitHub Models (fermé), Fireworks, Chutes, Together (plus d'offre gratuite utile), OpenAI, DeepSeek, Claude (payants). Elles restent possibles via « Autre (avancé) ».
- **Ajout d'une IA** : on choisit l'IA par son nom (pastille, offre gratuite), puis on colle la clé ; « Obtenir une clé » mène à la bonne page ; modèle et adresse rangés dans « Options avancées ».
- **Plusieurs clés de la même IA** : nommées automatiquement « Gemini », « Gemini 2 »… ; une même clé ne peut pas être ajoutée deux fois ; la bascule automatique les traite comme des fournisseurs distincts. Le guide rappelle que deux clés d'un même projet Google partagent leur quota.
- **Logo** : tracés repris du fichier Illustrator de l'utilisateur (plume + « Rhetor »), composant `Logo` (plume seule / côte à côte / empilé, slogan en option). Icône de l'app : plume blanche sur violet ; écran de chargement ; dos des cartes ; en-tête, barre latérale, accueil, guide, À propos, page Confidentialité. Slogan « L’art du discours » en Kalam (licence SIL OFL, libre pour un usage commercial, auto-hébergée avec son fichier de licence). Apple Butter a été retirée : sa licence n’autorise que l’usage personnel.
- **Accueil sur ordinateur** : deux colonnes (cartes du jour à gauche ; objectif, à réviser, raccourcis à droite). Téléphone inchangé.
- **Fenêtres** : le pied des fenêtres gardait un bas de 0 px (règle « zone de sécurité ») ; corrigé partout (au moins 16 px), fenêtre plus courte sur petits écrans d'ordinateur, boutons du sélecteur de couleur toujours visibles. Barre d'onglets plus opaque (le texte derrière ne se lit plus).
- **Ton** : tutoiement partout.

## Sécurité et bonnes pratiques (audit du 17/12/2026)

- **Secrets** : aucun secret dans le dépôt ni son historique. `.env.production` ne contient que des valeurs publiques (URL, clé publishable, clé publique VAPID).
- **En-têtes** (`public/_headers`) : CSP stricte (`script-src 'self'`, aucun script en ligne : le thème initial est dans `public/theme-init.js`), `frame-ancestors 'none'`, HSTS, `nosniff`, Referrer-Policy, Permissions-Policy. `connect-src https:` reste large car l'utilisateur peut ajouter n'importe quelle IA compatible OpenAI. Zod tourne en mode `jitless` (pas d'évaluation de code).
- **Base** : RLS partout ; `sync_push` refuse plus de 500 lignes, les types inconnus et les lignes de plus de 100 Ko ; contraintes `records_garde_fous` et `push_garde_fous` (aussi pour les écritures directes).
- **Rappel quotidien** : la fonction `daily-reminder` n'accepte que les appels portant l'en-tête `x-rhetor-cron`, un code généré dans le coffre Vault de la base (jamais affiché), vérifié par `rhetor_cron_ok` (exécutable par le seul service_role).
- **Imports** : 5 Mo et 2 000 cartes au plus (Excel, CSV collé) ; sauvegarde JSON 25 Mo au plus.
- **Clés API** : envoyées dans les en-têtes, jamais dans les adresses ; invitation à les chiffrer (AES-GCM, PBKDF2 210 000 itérations) dès l'ajout d'une clé.
- **Dépendances** : `npm audit` à 0. Les dépendances serveur d'exceljs (unzipper, archiver…) ne sont pas livrées au navigateur (exceljs utilise son paquet navigateur) ; elles sont tout de même forcées vers des versions corrigées (`overrides`).
- **Vérifications automatiques** : `.github/workflows/ci.yml` (lint, format, tests, compilation, audit) à chaque envoi.
- **Polices** : Fraunces, Inter et Kalam sous licence SIL OFL (libres pour un usage commercial). Apple Butter retirée (usage personnel seulement).

## v1.5 — IA Gemini réparée (19/12/2026)

- **Cause** : `gemini-3.5-flash` est retiré ; Google le redirige vers `gemini-3.6-flash`, plus lourd, qui dépassait le délai (le test de clé finissait en « Délai dépassé »).
- **Modèle par défaut** : `gemini-3.5-flash-lite` (réflexion `minimal`, rapide). `gemini-3.6-flash` reste proposé (« plus précis, plus lent »). Migration v7 : les clés en `gemini-3.5-flash` passent sur Flash-Lite (pause et erreur effacées) ; l'adaptateur fait aussi la correspondance.
- **Repli automatique** : si le modèle choisi est surchargé (5xx) ou trop lent (aucun texte après 20 s en flux, aucune réponse après 40 s sinon), l'appel est refait sur Flash-Lite.
- **Gemini 3.x** : `temperature` n'est plus envoyée (Google demande de la retirer).
- **Correction d'un JSON invalide** : plus de faux message de l'IA dans la conversation (refusé par les modèles récents) ; la demande est renvoyée avec une consigne de correction.
- **Clé Gemini fausse** : Google répond en 400 (`API_KEY_INVALID`) ; c'est désormais classé « clé refusée ».
- **Test de clé** : délai 60 s ; le résultat reste affiché sous la clé (vert, ambre ou rouge) avec la durée de réponse et un conseil concret, au lieu d'un seul toast de 5 s.
- **Icônes (19/12/2026)** : Ma collection passe de « calques » à `LibraryBig` (bibliothèque), Guide de l'ampoule à `LifeBuoy` (bouée) : l'ampoule se confondait avec le bouton du mode clair/sombre. Mêmes icônes dans le menu latéral, la barre mobile, l'en-tête, la tuile « Toutes », la collection vide et l'onboarding.

## v1.6 — « Nouvelles cartes » sur l'accueil (19/12/2026)

- Bouton **Nouvelles cartes** entre « 1 / 10 » et « Suivante » : 10 mots nouveaux par l'IA (réglages de Génération par défaut, mots absents de la collection et des piles des 7 derniers jours) qui **remplacent** la pile du jour. Les cartes cochées ✓ sont déjà dans la collection.
- **5 nouvelles piles par jour** au plus (`extraPiles` dans la pile du jour, synchronisé), pour ménager le quota gratuit. Une tentative ratée ne compte pas.
- Grisé (mais touchable, avec une explication) hors connexion, sans clé IA utilisable, ou quand la limite est atteinte. Pendant la préparation : roue dans le bouton, les cartes actuelles restent utilisables.
- **Plus de roue infinie** : toute préparation de cartes du jour (celle du matin comme le bouton) s'arrête après **45 s** ou dès que la connexion tombe. Le routeur IA accepte un signal d'arrêt : il s'arrête sans mettre la clé en pause. En cas d'échec, encadré avec **Réessayer** et **Actualiser la page** ; le matin, repli sur 10 cartes de la collection.

## v1.7 — Supprimer à l'appui long, remise à zéro depuis Statistiques (19/12/2026)

- **Appui long sur une carte de la collection** : nouvelle ligne « Supprimer » (rouge, en bas de la bulle), avec fenêtre de confirmation, puis toast « Annuler » 5 s. Une carte du jour cochée ✓ et supprimée redevient « non retenue ». Absente pour une carte pas encore enregistrée.
- **Statistiques** : bouton « Remettre à zéro » en haut à droite de la carte de niveau. Il ouvre la même fenêtre que Paramètres (ce qui est supprimé / gardé, sauvegarde proposée, « J'ai compris » puis « Je confirme »). Points, niveau, séries, badges, historique des révisions et des examens, compteurs des cartes reviennent à 0 ; les cartes restent, donc les badges comptant les cartes (Plume, Bibliothèque) gardent leur avancement.

## Connexion Google par le bouton officiel (19 décembre 2026)

- La connexion passe par Google Identity Services (bouton officiel, mode redirection) puis
  `supabase.auth.signInWithIdToken` avec un nonce. Avant, la redirection Supabase faisait
  afficher par Google l'adresse technique `xxxx.supabase.co` au lieu du nom de l'app.
- Google renvoie le jeton vers `/auth/google`, une petite fonction Cloudflare Pages
  (`functions/auth/google.js`) qui le replace après « # » et ramène sur l'app. Rien n'est
  stocké côté serveur ; Supabase vérifie la signature, le destinataire et le nonce.
- Mode redirection plutôt que fenêtre surgissante : fiable dans l'app installée (iPhone compris).
- Chaque app a son propre projet Google (nom affiché distinct : « Rhetor I » / « Rhetor II »).
- L'app s'appelle désormais **Rhetor I** (logo avec « I » en exposant, en écho au « II » de
  Rhetor II).
- Nouvelle adresse **rhetor-1.pages.dev** (projet Cloudflare `rhetor-1`), à la demande de
  l'utilisateur. Les données enregistrées dans le navigateur sont liées à l'adresse : on les
  récupère sur la nouvelle en se connectant avec Google (synchronisation). L'ancienne adresse
  rhetor.pages.dev reste en service jusqu'à ce que l'utilisateur ait tout récupéré, puis
  renverra vers la nouvelle.

## Rhetor III (décembre 2026)

- Squelette repris de Rhetor I ; base locale `rhetor3`, thème rose poudré, logo « III ».
- Modèle de carte : `kind` = `citation` (phrase d’un auteur, d’une œuvre, d’un discours) ou
  `formule` (connecteur, tournure, phrase entendue) ; `level` = courant, soutenu, solennel,
  littéraire. Nouveaux champs : `context` (quand l’employer), `author`, `work`, `anecdote`,
  `functions` (moments du discours). `synonyms` sert aux variantes d’une formule.
- Vérité des sources : les consignes IA (internes et pour une IA externe) interdisent
  d’inventer une citation, un auteur, une œuvre ou une anecdote. Auteur incertain ou
  attribution multiple → « Auteur inédit ». Œuvre et anecdote : vides si l’IA n’est pas sûre.
- Collection : les citations se rangent par auteur (« Auteur inédit » et sans auteur à la fin),
  les formules par lettre. La recherche porte aussi sur l’auteur.
- Compte en ligne : **Firebase** (la formule gratuite de Supabase est limitée à 2 projets,
  déjà pris par Rhetor I et II). Pas de SDK : Authentication (`signInWithIdp` avec le jeton du
  bouton Google, renouvellement par `securetoken`) et Firestore par REST (`src/sync/cloud.ts`).
  Le nonce du bouton Google est vérifié dans l’app avant l’échange du jeton.
- Synchro : documents `users/{uid}/records/{kind}__{id}` ; envoi en deux temps (lecture, puis
  écriture seulement si la version envoyée est plus récente, avec la précondition « document
  inchangé depuis la lecture » ; les transactions REST sont refusées aux clients par les règles) ; réception par `serverSeenAt`
  (horodatage serveur). Règles : `firestore.rules`.
- Rappel quotidien indisponible dans Rhetor III (pas de serveur d’envoi planifié sur la
  formule gratuite de Firebase).

## Compte Rhetor commun (décembre 2026)

- Les trois apps partagent un seul compte : Firebase (projet `rhetor-iii`), connexion Google.
  Chaque app garde ses données à part : `users/{uid}/r1`, `users/{uid}/r2`, `users/{uid}/records`
  (Rhetor III). Les clients Google de Rhetor I et II sont dans la liste d'autorisation du projet.
- Accès obligatoire : plus de « Continuer sans compte ». Un compte doit être activé par l'admin
  (`access/{uid}`), un seul accès pour les trois apps. Le dernier état connu est gardé sur
  l'appareil (l'app marche hors ligne une fois activée).
- Cartes envoyées par l'équipe : séries `series/{id}` publiées depuis l'espace admin
  (rhetor-admin.pages.dev). Sur l'accueil, interrupteur « Nos cartes · N » / « Cartes de l'IA ».
  « Enregistrer » copie la carte dans le dossier « Cartes reçues ». Les cartes non enregistrées
  disparaissent à la fin du 30 de chaque mois (dernier jour pour un mois plus court).
- « Supprimer mon compte » retiré : le compte est commun ; « Tout effacer, y compris en ligne »
  n'efface que les données de cette app.
- Rhetor I et II quittent Supabase (projets gardés tels quels en sauvegarde). Les données de
  l'appareil remontent dans le compte commun à la première connexion. Le rappel quotidien de
  Rhetor I n'est plus disponible (il dépendait de Supabase).

## Espace admin dans l'app (décembre 2026)
- L'espace admin vit dans chaque app (onglet « Admin », route /admin), visible seulement par le propriétaire (isidorehf@gmail.com) et les membres de l'équipe. Il reprend le design et les outils de l'app.
- Équipe : `team/{email}` avec des droits à cocher (`series`, `access`, `stats`, `team`). Un membre a toujours accès aux trois apps. Les règles Firestore vérifient chaque droit côté serveur.
- Séries : brouillon gardé sur l'appareil, alimenté par l'IA (clés de l'app), un fichier Excel/CSV, le code CSV d'une autre IA ou un dossier de la collection ; publication dans `series/{id}` pour cette app seulement (60 cartes au plus).
- Statistiques : chaque app met à jour, au plus une fois par heure, un résumé dans `users/{uid}.usage.{app}` (cartes, dossiers, points, niveau, série, cartes reçues enregistrées). Le détail d'un compte (cartes, types, niveaux, trophées, activité) est lu dans ses données, pour n'importe laquelle des trois apps.
- Le site séparé rhetor-admin.pages.dev renvoie maintenant vers les apps.

## Capsules mémo et exercices oraux (décembre 2026)
- Nouveau type de carte « technique » (capsule mémo) : `term` = situation, `reflex` = réflexe en un verbe, `definition` = clé, `examples` = 2 ou 3 lignes courtes (une de plus autorisée que pour les autres cartes). Jeu : situation → clé, clé → situation.
- Prompts : style « fiche mémo », plus bref, pour toutes les cartes de Rhetor III.
- Exercices oraux (route /oral, depuis Jouer) : 120 s au plus, arrêt manuel ou automatique, compte à rebours visible. « Un mot, 5 phrases » et « Discours imposé » (5 mots). Mots tirés des formules courtes de la collection, sinon de connecteurs courants.
- L'audio reste sur l'appareil (table Dexie `recordings`, non synchronisée, 20 derniers gardés). Converti en WAV 16 kHz mono puis transcrit par Gemini (écoute directe) ou Whisper (Groq / OpenAI), en gardant les hésitations ; la note est donnée par l'IA texte habituelle selon des critères pondérés affichés avant l'exercice ; la note finale est calculée dans l'app.
- Points : jusqu'à 80 selon la note, +20 si l'objectif est atteint ; seuls les 3 premiers exercices oraux du jour rapportent des points. Un exercice compte comme activité du jour (série). Les points font monter le niveau, donc comptent pour les trophées de niveau et de série.
- Hors ligne : l'exercice est enregistré et mis en attente, corrigé automatiquement au retour de la connexion.
