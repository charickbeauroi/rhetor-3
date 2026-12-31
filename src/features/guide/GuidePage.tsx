import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  ChevronDown,
  CloudOff,
  FolderOpen,
  Gamepad2,
  KeyRound,
  Layers,
  Lightbulb,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Trophy,
  PlayCircle,
} from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Logo, PURPOSE } from '@/components/Logo';
import { RhetorSuite } from '@/features/suite/RhetorSuite';
import { PromptCard } from '@/features/import/PromptCard';
import { useTour } from '@/features/tour/Tour';
import { Link } from 'react-router-dom';
import { spring } from '@/app/hooks';
import { normalizeTerm } from '@/lib/normalize';

interface Section {
  id: string;
  icon: typeof BookOpen;
  title: string;
  /** Texte brut pour la recherche. */
  text: string;
  body: ReactNode;
}

const Li = ({ children }: { children: ReactNode }) => (
  <li className="relative pl-4 before:absolute before:left-0 before:top-[0.65em] before:h-1 before:w-1 before:rounded-full before:bg-accent/60">
    {children}
  </li>
);

const SECTIONS: Section[] = [
  {
    id: 'demarrer',
    icon: Sun,
    title: 'Bien démarrer',
    text: 'accueil cartes du jour collection réviser jouer ajouter générer importer écrans menu compte statistiques',
    body: (
      <ul className="space-y-2">
        <Li>
          <b>Accueil</b> : tes 10 cartes du jour, ton objectif et ta série de jours.
        </Li>
        <Li>
          <b>Ma collection</b> : toutes tes cartes, rangées dans des dossiers.
        </Li>
        <Li>
          <b>Réviser</b> : choisis des types, des dossiers ou des étiquettes et un nombre de cartes
          ; Rhetor III en tire une série au hasard. Retourne chaque carte, puis glisse pour passer.
        </Li>
        <Li>
          <b>Jouer</b> : un QCM chronométré pour tester ce que tu sais.
        </Li>
        <Li>
          <b>+ Ajouter</b> (le rond « + ») : trois onglets, <b>Générer</b> avec l’IA, <b>Écrire</b>{' '}
          toi-même ou <b>Importer</b> le travail d’une autre IA. Il rouvre le dernier onglet
          utilisé.
        </Li>
        <Li>
          <b>Statistiques</b> : tes points, ton niveau, tes séries et tes badges.
        </Li>
        <Li>
          <b>Ton compte</b> : en bas de la barre latérale sur ordinateur, ou sous ton avatar en haut
          à droite sur téléphone. L’état de l’IA (« Gemini ») est sous le logo sur ordinateur, et
          dans le panneau du compte sur téléphone.
        </Li>
        <Li>
          <b>Installe Rhetor III</b> comme une application : le bloc tout en haut de Paramètres s’en
          charge (sur iPhone, il t’explique les trois gestes à faire).
        </Li>
      </ul>
    ),
  },
  {
    id: 'suite',
    icon: Layers,
    title: 'La suite Rhetor',
    text: 'suite rhetor applications autres rhetor i ii iii nouveaux mots élégance discours citations',
    body: <RhetorSuite />,
  },
  {
    id: 'cles',
    icon: KeyRound,
    title: 'Tes clés IA',
    text: 'clé api fournisseur gemini groq mistral openrouter cohere hugging face gratuit quota bascule plusieurs clés chiffrement code',
    body: (
      <div className="space-y-3">
        <p>
          Rhetor III utilise <b>tes propres clés IA</b>. Elles restent sur tes appareils, chiffrées
          par ton code, et ne servent qu’à toi : c’est ton quota (souvent gratuit) qui est utilisé.
        </p>
        <ul className="space-y-2">
          <Li>
            <b>Où en obtenir une gratuitement</b> : Gemini, Groq, Mistral, OpenRouter, Cohere ou
            Hugging Face. Dans Paramètres › Fournisseurs IA, touche « Ajouter une IA » et choisis-la
            : le bouton <b>« Obtenir ma clé »</b> ouvre directement la bonne page, avec les trois
            étapes à suivre. Copie la clé, reviens et colle-la.
          </Li>
          <Li>
            <b>Protège tes clés</b> : à l’ajout d’une clé, Rhetor III te propose de les chiffrer par
            un code (Paramètres › Sécurité). Retiens bien ce code.
          </Li>
          <Li>
            <b>Mets-en 2 ou 3</b> : quand une clé atteint sa limite du jour, Rhetor III passe tout
            seul à la suivante.
          </Li>
          <Li>
            <b>Plusieurs clés de la même IA</b> : c’est possible (Gemini, Gemini 2…). Attention :
            deux clés Gemini créées dans le <b>même projet Google</b> partagent le même quota. Pour
            vraiment doubler le quota, crée-les dans deux projets ou deux comptes différents. C’est
            pareil chez les autres IA : le quota suit le compte, pas la clé.
          </Li>
          <Li>
            <b>Ordre</b> : dans Paramètres › Fournisseurs IA, glisse la meilleure clé en premier. Le
            compteur montre les appels du jour.
          </Li>
          <Li>
            <b>Tester</b> : le bouton « Tester » vérifie une clé en une seconde.
          </Li>
          <Li>
            <b>Les offres gratuites changent souvent</b> : si une clé ne répond plus, vérifie sa
            limite chez le fournisseur.
          </Li>
        </ul>
        <Link to="/parametres#ia" className="btn-soft min-h-[40px] px-4 text-[14px]">
          <KeyRound size={16} /> Gérer mes clés
        </Link>
      </div>
    ),
  },
  {
    id: 'carte',
    icon: BookOpen,
    title: 'Lire une carte',
    text: 'carte citation formule sens contexte exemple auteur inédit œuvre anecdote moments discours ouvrir enchaîner conclure contredire nuancer',
    body: (
      <ul className="space-y-2">
        <Li>
          <b>Recto</b> : la phrase, et pour une citation son auteur et son œuvre.
        </Li>
        <Li>
          <b>Verso</b> : le <b>sens</b>, le <b>contexte</b> (quand l’employer), un ou deux{' '}
          <b>exemples</b> prêts à dire, et parfois une <b>anecdote</b> célèbre.
        </Li>
        <Li>
          Les <b>moments du discours</b> disent à quoi sert la phrase : ouvrir, parler de quelqu’un,
          enchaîner, illustrer, renforcer, nuancer, contredire, émouvoir, conclure.
        </Li>
        <Li>
          <b>Auteur inédit</b> : l’auteur est incertain ou la phrase est attribuée à plusieurs
          personnes. L’IA ne doit jamais inventer une citation, un auteur ou une anecdote.
        </Li>
      </ul>
    ),
  },
  {
    id: 'jour',
    icon: Sparkles,
    title: 'Cartes du jour',
    text: 'cartes du jour glisser retourner retenir coche vert citations formules nouvelles hors ligne',
    body: (
      <ul className="space-y-2">
        <Li>
          <b>Touche</b> la carte pour la retourner, <b>glisse</b> à gauche ou à droite pour passer à
          la suivante : elles tournent en boucle.
        </Li>
        <Li>
          <b>Le rond ✓</b> en haut à droite enregistre la carte dans ta collection (il devient
          vert). Retouche-le pour la retirer, dans la journée.
        </Li>
        <Li>
          En ligne : 10 citations et formules nouvelles chaque jour. Hors ligne : 10 de tes propres
          cartes, au hasard.
        </Li>
      </ul>
    ),
  },
  {
    id: 'collection',
    icon: FolderOpen,
    title: 'Collection et dossiers',
    text: 'collection dossier ranger ia non rangées déplacer couleur renommer',
    body: (
      <ul className="space-y-2">
        <Li>
          Les nouvelles cartes arrivent dans <b>Non rangées</b>.
        </Li>
        <Li>
          <b>Ranger avec l’IA</b> : elle place chaque carte dans le bon dossier et peut en proposer
          de nouveaux. Rien n’est appliqué sans ton accord.
        </Li>
        <Li>
          <b>À la main</b> : sélectionne des cartes puis « Déplacer vers… », ou change le dossier
          depuis la fiche d’une carte. Sur ordinateur, glisse une carte sur un dossier.
        </Li>
        <Li>
          Supprimer un dossier ne supprime jamais ses cartes : elles retournent dans « Non rangées
          ».
        </Li>
      </ul>
    ),
  },
  {
    id: 'ajouter',
    icon: Layers,
    title: 'Ajouter des citations et des formules',
    text: 'ajouter importer liste ma liste code csv excel fautes orthographe type citation formule auteur inédit compléter améliorer caractères restants',
    body: (
      <ul className="space-y-2">
        <Li>
          Tout passe par le bouton <b>+ Ajouter</b>, avec trois onglets : <b>Générer</b> (l’IA
          propose, au hasard ou à partir de ta liste), <b>Écrire</b> (tu saisis toi-même) et{' '}
          <b>Importer</b> (le code CSV d’une IA ou un fichier Excel).
        </Li>
        <Li>
          <b>Générer › Au hasard</b> : choisis le type, le niveau, un thème et le nombre ; l’IA
          propose des citations et des formules absentes de ta collection. Garde celles qui te
          plaisent.
        </Li>
        <Li>
          <b>Générer › Ma liste</b> : écris tes phrases, une par ligne, même approximatives. L’IA
          retrouve la forme exacte et prépare une carte pour chacune ; tu vérifies avant
          d’enregistrer.
        </Li>
        <Li>
          <b>Importer › Code CSV</b> : colle le bloc de code donné par une autre IA (voir « Préparer
          des cartes avec une autre IA »). Rhetor III vérifie tout de suite chaque carte, même hors
          ligne. <b>Importer › Fichier Excel</b> : le même principe avec un fichier.
        </Li>
        <Li>
          Limites d’un import : <b>5 Mo et 2 000 cartes</b>. Au-delà, découpe-le en plusieurs fois.
        </Li>
        <Li>
          Deux <b>types</b> : la <b>citation</b> (une phrase d’un auteur, d’un livre, d’un discours)
          et la <b>formule</b> (un connecteur, une tournure, ou une phrase entendue dans la vie). Tu
          peux tout ajouter, même une phrase familière que tu veux retenir.
        </Li>
        <Li>
          <b>Compléter les vides</b> remplit seulement ce que tu n’as pas écrit. <b>Améliorer</b>{' '}
          relit tout et te propose ses corrections, champ par champ.
        </Li>
        <Li>
          Les compteurs indiquent les <b>caractères restants</b> : des cartes courtes se retiennent
          mieux.
        </Li>
      </ul>
    ),
  },
  {
    id: 'reviser',
    icon: BookOpen,
    title: 'Réviser efficacement',
    text: 'réviser série filtres dossiers étiquettes types nombre recommencer',
    body: (
      <ul className="space-y-2">
        <Li>
          Essaie vraiment de te souvenir <b>avant</b> de retourner la carte.
        </Li>
        <Li>
          Filtre par <b>types</b>, <b>dossiers</b> et <b>étiquettes</b>, puis choisis de 10 à 50
          cartes. À la fin, recommence la même série ou tires-en une nouvelle.
        </Li>
        <Li>Un peu chaque jour vaut mieux que beaucoup une fois par semaine.</Li>
        <Li>
          Raccourcis sur ordinateur : <kbd>Espace</kbd> pour retourner, <kbd>→</kbd> et <kbd>←</kbd>{' '}
          pour passer d’une carte à l’autre.
        </Li>
      </ul>
    ),
  },
  {
    id: 'jouer',
    icon: Gamepad2,
    title: 'Jouer',
    text: 'jeu examen entraînement minuteur temps points série modes phrase à trou utilise-le',
    body: (
      <ul className="space-y-2">
        <Li>
          <b>Examen du jour</b> : un seul par jour, il rapporte des points. Son mode se règle dans
          Paramètres › Jeu. Le suivant se débloque à minuit.
        </Li>
        <Li>
          <b>Entraînement libre</b> : autant de parties que tu veux, sans points.
        </Li>
        <Li>
          <b>Utilise-le</b> : glisse une de tes phrases dans un passage de discours, l’IA le corrige
          et te propose une version plus élégante.
        </Li>
        <Li>
          Chaque carte a un <b>minuteur</b> (réglable dans Paramètres › Jeu). Sans réponse à temps,
          c’est raté.
        </Li>
        <Li>
          Après ta réponse, la carte se retourne sur la bonne réponse. <b>Glisse</b> quand tu veux
          pour la suivante.
        </Li>
        <Li>
          Points : base + rapidité + série. Le jeu nourrit aussi ta révision : les phrases ratées
          reviendront plus tôt.
        </Li>
        <Li>
          Les exercices sont préparés par l’IA à l’avance : le jeu marche <b>sans connexion</b>.
        </Li>
      </ul>
    ),
  },
  {
    id: 'consigne-ia',
    icon: Sparkles,
    title: 'Préparer des cartes avec une autre IA',
    text: 'consigne prompt chatgpt gemini claude excel csv importer règles longueurs',
    body: (
      <div className="space-y-3">
        <p>Prépare des cartes avec ChatGPT, Gemini ou Claude, aux règles exactes de Rhetor III :</p>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Copie la consigne ci-dessous et colle-la dans l’IA.</li>
          <li>
            À la fin, réponds aux questions de <b>« MA DEMANDE »</b>, juste après chaque deux-points
            : tes phrases, ou une occasion, le nombre, le type, le ton, un dossier. Laisse vide ce
            qui ne t’intéresse pas : sans phrases ni thème, l’IA choisit 10 fiches variées pour toi.
          </li>
          <li>
            Dans sa réponse, touche l’icône <b>Copier</b> du bloc de code CSV, puis colle-le dans{' '}
            <b>Ajouter › Importer › Code CSV</b>. Pas besoin de télécharger de fichier.
          </li>
        </ol>
        <p className="text-[13.5px] text-muted">
          Les longueurs de la consigne suivent tes réglages (Paramètres › Règles de contenu).
        </p>
        <PromptCard compact />
      </div>
    ),
  },
  {
    id: 'progression',
    icon: Trophy,
    title: 'Points, niveaux et badges',
    text: 'points niveaux badges vitrine progression statistiques série objectif partager image rappel notification',
    body: (
      <ul className="space-y-2">
        <Li>
          Points du jour : l’examen, +2 par carte révisée, +5 par carte du jour gardée, +50 quand
          l’objectif est atteint, et un bonus de série (+10 par jour, jusqu’à +100).
        </Li>
        <Li>
          Six niveaux : Apprenti, Curieux, Lettré, Érudit, Orateur, Rhéteur. Neuf badges, du bronze
          au trophée Rhetor : certains se perdent si tu relâches, puis se reconquièrent. Sous chaque
          badge à gagner, gris argenté, ta progression (par exemple « 12 / 50 cartes »).
        </Li>
        <Li>
          Sur la carte de niveau, un rond plein marque chaque niveau atteint. Tout est dans{' '}
          <b>Statistiques</b>. Touche un badge, ou « Voir la vitrine », pour les voir en grand avec
          leurs critères. Badges, niveaux, résultats d’examen et cartes se partagent en image (carré
          ou story) ou s’enregistrent sur ton appareil.
        </Li>
        <Li>
          Rappel quotidien : Paramètres › Rappel quotidien (compte connecté ; sur iPhone, app
          installée sur l’écran d’accueil).
        </Li>
      </ul>
    ),
  },
  {
    id: 'horsligne',
    icon: CloudOff,
    title: 'Compte, hors ligne et synchronisation',
    text: 'hors ligne connexion synchronisation compte google appareils téléphone ordinateur déconnexion synchroniser maintenant',
    body: (
      <ul className="space-y-2">
        <Li>
          Sans connexion, tout marche : collection, révision, jeu, ajout à la main. Seules les
          fonctions IA attendent le retour du réseau.
        </Li>
        <Li>
          Avec ton compte Google, tes cartes se synchronisent entre ton téléphone et ton ordinateur
          dès que tu es en ligne.
        </Li>
        <Li>
          Le menu de <b>ton compte</b> montre l’état de la synchronisation et propose « Synchroniser
          maintenant » et « Se déconnecter » (tes cartes restent sur l’appareil).
        </Li>
        <Li>
          Les cartes ajoutées hors ligne sont complétées automatiquement au retour de la connexion.
        </Li>
      </ul>
    ),
  },
  {
    id: 'securite',
    icon: ShieldCheck,
    title: 'Sauvegarde et sécurité',
    text: 'sauvegarde export import json code chiffrement données privées remettre à zéro statistiques repartir de zéro effacer supprimer compte',
    body: (
      <ul className="space-y-2">
        <Li>
          <b>Exporte</b> régulièrement ta collection (Paramètres › Données) : un fichier que tu
          gardes au chaud.
        </Li>
        <Li>
          Ton <b>code</b> chiffre tes clés IA. Ne l’oublie pas : sans lui, il faudra ressaisir tes
          clés.
        </Li>
        <Li>Tes cartes ne sont visibles que par toi.</Li>
        <Li>
          <b>Remettre les statistiques à zéro</b> (Paramètres › Données) : points, niveau, séries et
          badges repartent de zéro. Tes cartes et leur calendrier de révision restent.
        </Li>
        <Li>
          <b>Repartir de zéro</b> : efface toutes tes cartes et tes statistiques, partout. Ton
          compte, tes clés et tes réglages restent. Une fenêtre te montre ce qui sera supprimé ;
          coche « J’ai compris les risques », puis « Je confirme ». Exporte une sauvegarde avant.
        </Li>
        <Li>
          « Effacer cet appareil » et « Supprimer mon compte » sont dans <b>Options avancées</b>.
        </Li>
      </ul>
    ),
  },
  {
    id: 'astuces',
    icon: Lightbulb,
    title: 'Astuces',
    text: 'astuces couleurs palette mode sombre installer application',
    body: (
      <ul className="space-y-2">
        <Li>
          Installe Rhetor III depuis le bloc en haut de <b>Paramètres</b> : elle s’ouvre comme une
          vraie application, même hors ligne.
        </Li>
        <Li>
          <b>Appui long</b> sur une carte, partout : favori, partager, « Utilise-le », modifier.
        </Li>
        <Li>
          Change la palette, le mode sombre et la couleur des phrases dans Paramètres › Apparence.
        </Li>
        <Li>Dans la collection, le filtre « À réviser » montre ce qui t’attend aujourd’hui.</Li>
      </ul>
    ),
  },
];

export function GuidePage() {
  const [q, setQ] = useState('');
  const showTour = useTour((t) => t.show);
  const [open, setOpen] = useState<Set<string>>(new Set(['demarrer']));
  const nq = normalizeTerm(q);
  const shown = useMemo(
    () =>
      nq ? SECTIONS.filter((s) => normalizeTerm(`${s.title} ${s.text}`).includes(nq)) : SECTIONS,
    [nq],
  );
  const toggle = (id: string) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-6">
        <Link to="/" className="mb-2 inline-block rounded-xl" aria-label="Accueil">
          <Logo tagline className="h-16" />
        </Link>
        <p className="mb-6 text-[15px] font-medium text-ink">{PURPOSE}</p>
        <h1 className="section-title">Guide</h1>
        <p className="mt-1 text-[15px] text-muted">Bonnes pratiques, mode d’emploi et astuces.</p>
        <button className="btn-soft mt-4" onClick={showTour}>
          <PlayCircle size={17} /> Revoir la visite guidée
        </button>
      </header>
      <div className="relative mb-5">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          className="input pl-11"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher : clé, dossier, minuteur…"
          aria-label="Rechercher dans le guide"
        />
      </div>
      <div className="space-y-3">
        {shown.map((s) => {
          const isOpen = !!nq || open.has(s.id);
          return (
            <section key={s.id} className="card-surface overflow-hidden">
              <button
                className="flex min-h-[60px] w-full items-center gap-3 px-5 text-left"
                aria-expanded={isOpen}
                onClick={() => toggle(s.id)}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <s.icon size={18} />
                </span>
                <span className="flex-1 text-[16px] font-semibold">{s.title}</span>
                <ChevronDown
                  size={18}
                  className={`text-muted transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`}
                />
              </button>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={spring}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 text-[15px] leading-relaxed text-ink/90 [&_kbd]:rounded-md [&_kbd]:bg-ink/5 [&_kbd]:px-1.5 [&_kbd]:py-0.5 [&_kbd]:text-[13px]">
                      {s.body}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          );
        })}
        {!shown.length && (
          <p className="py-10 text-center text-[15px] text-muted">
            Rien trouvé. Essaie un autre terme.
          </p>
        )}
      </div>
    </div>
  );
}
