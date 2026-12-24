/**
 * Pack de départ : citations, formules et techniques de prise de parole prêtes (avec leurs pièges d'examen).
 * Citations : uniquement des phrases attestées, auteur et œuvre vérifiés.
 */
import { db } from '@/db/db';
import { newCard } from '@/db/defaults';
import type { CardKind, Level, SpeechFunction } from '@/db/types';
import { normalizeTerm } from '@/lib/normalize';
import { createFolder } from '@/features/collection/folders';

interface Entry {
  term: string;
  kind: CardKind;
  level: Level;
  definition: string;
  context: string;
  examples: string[];
  /** Technique : le réflexe en un mot. */
  reflex?: string;
  functions: SpeechFunction[];
  author?: string;
  work?: string;
  anecdote?: string;
  synonyms?: string[];
  distractors: [string, string, string];
  traps: [string, string, string];
}

interface Pack {
  folder: string;
  color: string;
  cards: Entry[];
}

export const STARTER: Pack[] = [
  {
    folder: 'Ouvrir et conclure',
    color: '#D9849F',
    cards: [
      {
        term: '« Ce qui se conçoit bien s’énonce clairement, et les mots pour le dire arrivent aisément. »',
        kind: 'citation',
        level: 'soutenu',
        definition:
          'Une idée bien comprise s’exprime sans peine ; un discours confus trahit une pensée confuse.',
        context:
          'Pour ouvrir une prise de parole sur la clarté, la pédagogie ou l’art d’expliquer.',
        examples: [
          'Boileau l’a dit mieux que moi : « Ce qui se conçoit bien s’énonce clairement, et les mots pour le dire arrivent aisément. » Je serai donc bref et clair.',
          'Avant de vous présenter ce projet, je garde en tête la leçon de Boileau : « Ce qui se conçoit bien s’énonce clairement… »',
        ],
        functions: ['ouvrir', 'renforcer'],
        author: 'Nicolas Boileau',
        work: 'L’Art poétique (1674)',
        distractors: [
          'Les plus belles idées naissent toujours d’un long silence.',
          'Il vaut mieux se taire que de parler sans être certain.',
          'Un discours réussi doit surprendre plus qu’il n’explique.',
        ],
        traps: [
          '« Le style est l’homme même. »',
          '« Je pense, donc je suis. »',
          '« Rien ne sert de courir ; il faut partir à point. »',
        ],
      },
      {
        term: '« Je pense, donc je suis. »',
        kind: 'citation',
        level: 'courant',
        definition:
          'Le fait même de penser prouve que l’on existe : c’est la seule certitude qui résiste au doute.',
        context:
          'Pour ouvrir un propos sur la réflexion, le doute ou la liberté de penser, souvent avec un clin d’œil.',
        examples: [
          'Descartes disait : « Je pense, donc je suis. » Ce soir, je vous propose de penser ensemble.',
          'À l’heure où tout va trop vite, rappelons-nous Descartes : « Je pense, donc je suis. »',
        ],
        functions: ['ouvrir', 'illustrer'],
        author: 'René Descartes',
        work: 'Discours de la méthode (1637)',
        anecdote:
          'Descartes l’écrit d’abord en français ; la forme latine « Cogito, ergo sum » paraît plus tard, dans les Principes de la philosophie (1644).',
        distractors: [
          'Celui qui agit compte davantage que celui qui réfléchit.',
          'Il faut douter de tout, même de sa propre existence.',
          'On devient ce que les autres pensent de nous.',
        ],
        traps: [
          '« L’homme n’est qu’un roseau, le plus faible de la nature ; mais c’est un roseau pensant. »',
          '« Il faut cultiver notre jardin. »',
          '« Le cœur a ses raisons que la raison ne connaît point. »',
        ],
      },
      {
        term: '« L’homme n’est qu’un roseau, le plus faible de la nature ; mais c’est un roseau pensant. »',
        kind: 'citation',
        level: 'litteraire',
        definition: 'L’être humain est fragile, mais sa capacité de penser fait sa grandeur.',
        context: 'Pour un discours sur la dignité humaine, la fragilité ou la force de l’esprit.',
        examples: [
          'Pascal nous le rappelle : « L’homme n’est qu’un roseau, le plus faible de la nature ; mais c’est un roseau pensant. » Notre force, c’est notre réflexion.',
          'Face à l’épreuve, souvenons-nous que nous sommes, selon Pascal, des roseaux pensants.',
        ],
        functions: ['ouvrir', 'renforcer'],
        author: 'Blaise Pascal',
        work: 'Pensées (1670)',
        distractors: [
          'L’homme doit plier devant la nature, car il ne peut rien contre elle.',
          'La pensée rend l’homme plus fragile que les autres êtres.',
          'Seuls les plus forts méritent d’être écoutés.',
        ],
        traps: [
          '« Je pense, donc je suis. »',
          '« Le cœur a ses raisons que la raison ne connaît point. »',
          '« Il faut imaginer Sisyphe heureux. »',
        ],
      },
      {
        term: '« Rien ne sert de courir ; il faut partir à point. »',
        kind: 'citation',
        level: 'courant',
        definition:
          'Mieux vaut commencer à temps et avancer avec régularité que se presser au dernier moment.',
        context: 'Pour lancer un projet, encourager la constance ou parler de préparation.',
        examples: [
          'Comme dans la fable, « rien ne sert de courir ; il faut partir à point » : c’est pourquoi nous commençons dès aujourd’hui.',
          'La Fontaine avait raison : rien ne sert de courir, il faut partir à point.',
        ],
        functions: ['ouvrir', 'illustrer'],
        author: 'Jean de La Fontaine',
        work: 'Fables, « Le Lièvre et la Tortue » (1668)',
        distractors: [
          'La victoire revient toujours au plus rapide.',
          'Il ne faut jamais entreprendre ce qu’on ne peut finir.',
          'La patience est la vertu de ceux qui ont peur.',
        ],
        traps: [
          '« Il faut cultiver notre jardin. »',
          '« À vaincre sans péril, on triomphe sans gloire. »',
          '« Ce qui se conçoit bien s’énonce clairement, et les mots pour le dire arrivent aisément. »',
        ],
      },
      {
        term: '« Il faut cultiver notre jardin. »',
        kind: 'citation',
        level: 'soutenu',
        definition:
          'Plutôt que de spéculer sans fin, chacun doit agir concrètement, à son échelle, pour améliorer sa vie.',
        context:
          'Pour conclure sur un appel à l’action modeste et concrète, après de grands débats.',
        examples: [
          'Après tant de discussions, je conclurai avec Voltaire : « Il faut cultiver notre jardin. » Au travail !',
          'Les grands discours passent ; reste, comme disait Voltaire, à cultiver notre jardin.',
        ],
        functions: ['conclure'],
        author: 'Voltaire',
        work: 'Candide (1759)',
        anecdote:
          'C’est la toute dernière phrase de Candide, réponse de Candide aux raisonnements sans fin de Pangloss.',
        distractors: [
          'Il faut revenir à la nature et quitter la ville.',
          'Chacun doit protéger ce qu’il possède contre les autres.',
          'Le bonheur se trouve dans les voyages lointains.',
        ],
        traps: [
          '« Il faut imaginer Sisyphe heureux. »',
          '« Rien ne sert de courir ; il faut partir à point. »',
          '« Le style est l’homme même. »',
        ],
      },
      {
        term: '« Il faut imaginer Sisyphe heureux. »',
        kind: 'citation',
        level: 'litteraire',
        definition:
          'On peut trouver un sens et une joie dans l’effort lui-même, même quand la tâche semble sans fin.',
        context: 'Pour conclure sur la persévérance, le travail quotidien ou une épreuve longue.',
        examples: [
          'Notre tâche est immense et toujours à recommencer. Mais, comme l’écrit Camus, « il faut imaginer Sisyphe heureux ».',
          'Je vous laisse avec ces mots de Camus : il faut imaginer Sisyphe heureux.',
        ],
        functions: ['conclure', 'emouvoir'],
        author: 'Albert Camus',
        work: 'Le Mythe de Sisyphe (1942)',
        distractors: [
          'Le bonheur n’est possible que lorsque le travail est terminé.',
          'Il faut se méfier de ceux qui semblent toujours heureux.',
          'Toute punition finit par devenir une récompense.',
        ],
        traps: [
          '« Il faut cultiver notre jardin. »',
          '« Rien ne sert de courir ; il faut partir à point. »',
          '« À vaincre sans péril, on triomphe sans gloire. »',
        ],
      },
      {
        term: '« À vaincre sans péril, on triomphe sans gloire. »',
        kind: 'citation',
        level: 'soutenu',
        definition:
          'Une victoire facile n’a pas de valeur ; c’est la difficulté surmontée qui fait le mérite.',
        context: 'Pour saluer une réussite obtenue de haute lutte ou encourager avant un défi.',
        examples: [
          'Ce trophée n’a pas été facile à gagner, et tant mieux : « à vaincre sans péril, on triomphe sans gloire ».',
          'Le défi est rude, je le sais. Mais, comme dit Corneille, à vaincre sans péril, on triomphe sans gloire.',
        ],
        functions: ['renforcer', 'conclure'],
        author: 'Pierre Corneille',
        work: 'Le Cid (1637)',
        distractors: [
          'Il vaut mieux éviter le combat que risquer la défaite.',
          'La gloire revient à ceux qui gagnent sans effort.',
          'Le danger rend souvent les hommes imprudents.',
        ],
        traps: [
          '« Va, je ne te hais point. »',
          '« Il faut imaginer Sisyphe heureux. »',
          '« Rien ne sert de courir ; il faut partir à point. »',
        ],
      },
      {
        term: '« Le style est l’homme même. »',
        kind: 'citation',
        level: 'soutenu',
        definition:
          'La manière d’écrire ou de parler révèle la personnalité de celui qui s’exprime.',
        context: 'Pour ouvrir un propos sur l’écriture, l’éloquence ou l’art de se présenter.',
        examples: [
          'Buffon affirmait : « Le style est l’homme même. » Votre façon de parler dit qui vous êtes.',
          'Si, comme le disait Buffon, le style est l’homme même, alors soignons nos mots.',
        ],
        functions: ['ouvrir', 'illustrer'],
        author: 'Buffon',
        work: 'Discours sur le style (1753)',
        anecdote:
          'Buffon prononce ce discours lors de sa réception à l’Académie française, en 1753.',
        distractors: [
          'L’élégance vestimentaire compte plus que les paroles.',
          'Chaque homme doit imiter le style des grands auteurs.',
          'Le fond d’un discours importe plus que sa forme.',
        ],
        traps: [
          '« Ce qui se conçoit bien s’énonce clairement, et les mots pour le dire arrivent aisément. »',
          '« Je pense, donc je suis. »',
          '« Il faut cultiver notre jardin. »',
        ],
      },
      {
        term: '« Je n’ai à offrir que du sang, du labeur, des larmes et de la sueur. »',
        kind: 'citation',
        level: 'solennel',
        definition:
          'Je ne promets rien de facile : seulement l’effort et les sacrifices nécessaires pour réussir.',
        context: 'Pour annoncer avec franchise une période difficile et mobiliser une équipe.',
        examples: [
          'Je ne vous promets pas une année facile. Comme Churchill, « je n’ai à offrir que du sang, du labeur, des larmes et de la sueur » — au sens figuré, bien sûr !',
          'À la manière de Churchill, je ne vous offre que du labeur et de la sueur, mais je vous offre aussi ma confiance.',
        ],
        functions: ['ouvrir', 'renforcer'],
        author: 'Winston Churchill',
        work: 'Discours à la Chambre des communes, 13 mai 1940',
        anecdote:
          'C’est son premier discours comme Premier ministre, trois jours après sa nomination, en pleine offensive allemande.',
        distractors: [
          'Je n’ai rien à donner, car j’ai déjà tout perdu.',
          'La victoire est certaine, il suffit d’attendre.',
          'Seuls les plus courageux recevront une récompense.',
        ],
        traps: [
          '« À vaincre sans péril, on triomphe sans gloire. »',
          '« Paris outragé ! Paris brisé ! Paris martyrisé ! mais Paris libéré ! »',
          '« Il faut imaginer Sisyphe heureux. »',
        ],
      },
      {
        term: 'Permettez-moi, pour conclure, de…',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'Formule qui annonce poliment la fin du discours et attire l’attention sur le dernier message.',
        context: 'Juste avant la dernière idée, le remerciement ou la citation finale.',
        examples: [
          'Permettez-moi, pour conclure, de remercier chacun d’entre vous pour son engagement.',
          'Permettez-moi, pour conclure, de vous livrer cette pensée de Voltaire.',
        ],
        functions: ['conclure'],
        synonyms: ['En guise de conclusion', 'Pour terminer'],
        distractors: [
          'Formule qui demande la parole au début d’une réunion.',
          'Formule qui interrompt poliment un autre orateur.',
          'Formule qui introduit une objection au discours précédent.',
        ],
        traps: ['En dépit de', 'Il n’en demeure pas moins que', 'Force est de constater que'],
      },
    ],
  },
  {
    folder: 'Enchaîner et nuancer',
    color: '#C98BB9',
    cards: [
      {
        term: 'En dépit de',
        kind: 'formule',
        level: 'soutenu',
        definition: 'Malgré, sans tenir compte de ce qui pourrait faire obstacle.',
        context: 'Pour montrer qu’on a avancé malgré une difficulté.',
        examples: [
          'En dépit de la crise, notre équipe a tenu ses engagements.',
          'Ils se sont mariés en dépit des doutes de leur entourage.',
        ],
        functions: ['enchainer', 'renforcer'],
        synonyms: ['Malgré', 'Nonobstant'],
        distractors: [
          'À cause de, en raison de.',
          'Grâce à, avec l’aide de.',
          'Au moment de, juste avant.',
        ],
        traps: ['Au gré de', 'À l’instar de', 'Au demeurant'],
      },
      {
        term: 'Au gré de',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'Selon les variations de, en se laissant porter par ; ou selon le goût de quelqu’un.',
        context:
          'Pour évoquer un parcours qui suit les circonstances, les rencontres ou les envies.',
        examples: [
          'Au gré de ses voyages, il a tissé des amitiés sur trois continents.',
          'Ce projet a évolué au gré des idées de chacun.',
        ],
        functions: ['enchainer', 'presenter'],
        synonyms: ['Selon', 'Au fil de'],
        distractors: [
          'Contre la volonté de, en s’opposant à.',
          'À la place de, en remplacement de.',
          'Avec la permission officielle de.',
        ],
        traps: ['En dépit de', 'À l’instar de', 'A fortiori'],
      },
      {
        term: 'À l’instar de',
        kind: 'formule',
        level: 'soutenu',
        definition: 'À l’exemple de, de la même manière que.',
        context: 'Pour rapprocher une personne ou une action d’un modèle connu.',
        examples: [
          'À l’instar de ses parents, elle a choisi de servir les autres.',
          'À l’instar de nombreuses villes, nous misons sur le vélo.',
        ],
        functions: ['illustrer', 'presenter'],
        synonyms: ['À l’exemple de', 'Comme'],
        distractors: [
          'Contrairement à, à l’opposé de.',
          'En l’absence de, sans.',
          'Au détriment de, au préjudice de.',
        ],
        traps: ['Au gré de', 'En dépit de', 'Toutes proportions gardées'],
      },
      {
        term: 'Force est de constater que',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'On est obligé de reconnaître que ; introduit un constat qui s’impose, souvent à regret.',
        context: 'Pour présenter un fait indiscutable avant d’en tirer une conclusion.',
        examples: [
          'Force est de constater que nos efforts ont porté leurs fruits.',
          'Force est de constater que la situation n’a guère changé.',
        ],
        functions: ['renforcer', 'enchainer'],
        synonyms: ['Il faut bien reconnaître que'],
        distractors: [
          'Il est interdit de dire que.',
          'On peut librement imaginer que.',
          'Il serait exagéré de penser que.',
        ],
        traps: ['Il n’en demeure pas moins que', 'Loin de moi l’idée de', 'Qui plus est'],
      },
      {
        term: 'Il n’en demeure pas moins que',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'Malgré ce qui vient d’être dit, il reste vrai que ; introduit une restriction.',
        context: 'Après avoir reconnu un point, pour maintenir une idée importante.',
        examples: [
          'Le budget est serré. Il n’en demeure pas moins que la sécurité reste notre priorité.',
          'Ce fut une belle saison ; il n’en demeure pas moins que des progrès restent à faire.',
        ],
        functions: ['nuancer', 'contredire'],
        synonyms: ['Toujours est-il que', 'Il reste que'],
        distractors: [
          'Par conséquent, il devient évident que.',
          'Il ne reste plus rien de ce qui précède.',
          'Il est désormais inutile de rappeler que.',
        ],
        traps: ['Force est de constater que', 'Au demeurant', 'A fortiori'],
      },
      {
        term: 'A fortiori',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'À plus forte raison ; ce qui est vrai dans un cas l’est encore plus dans un autre.',
        context: 'Pour renforcer un argument en l’étendant à un cas plus évident.',
        examples: [
          'Si nous devons respecter les règles en temps normal, a fortiori devons-nous le faire en temps de crise.',
          'Chaque voix compte, a fortiori dans une si petite commune.',
        ],
        functions: ['renforcer'],
        synonyms: ['À plus forte raison'],
        distractors: [
          'Après coup, une fois les faits connus.',
          'Avant toute expérience, par principe.',
          'De force, contre la volonté de chacun.',
        ],
        traps: ['Au demeurant', 'Qui plus est', 'Toutes proportions gardées'],
      },
      {
        term: 'Au demeurant',
        kind: 'formule',
        level: 'soutenu',
        definition: 'Du reste, d’ailleurs, tout bien considéré.',
        context: 'Pour ajouter une remarque qui complète ou atténue ce qui précède.',
        examples: [
          'Le projet est ambitieux ; au demeurant, il est parfaitement réalisable.',
          'Un homme exigeant, au demeurant très attentif aux autres.',
        ],
        functions: ['nuancer', 'enchainer'],
        synonyms: ['Du reste', 'D’ailleurs'],
        distractors: [
          'À la maison, chez soi.',
          'Pour toujours, de manière définitive.',
          'En attendant une décision.',
        ],
        traps: ['A fortiori', 'En dépit de', 'Il n’en demeure pas moins que'],
      },
      {
        term: 'Toutes proportions gardées',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'En tenant compte de la différence d’échelle entre les choses que l’on compare.',
        context: 'Pour faire une comparaison audacieuse sans paraître prétentieux.',
        examples: [
          'Toutes proportions gardées, notre petit club a vécu son propre « exploit olympique ».',
          'C’est, toutes proportions gardées, notre révolution industrielle.',
        ],
        functions: ['nuancer', 'illustrer'],
        synonyms: ['Sans vouloir comparer'],
        distractors: [
          'En respectant exactement les mêmes mesures.',
          'Sans rien garder pour soi.',
          'Dans la plus grande discrétion.',
        ],
        traps: ['À l’instar de', 'Loin de moi l’idée de', 'Au gré de'],
      },
      {
        term: 'Loin de moi l’idée de',
        kind: 'formule',
        level: 'soutenu',
        definition: 'Je n’ai pas l’intention de ; écarte d’avance un reproche avant une critique.',
        context: 'Pour contredire ou critiquer avec tact, en désamorçant la tension.',
        examples: [
          'Loin de moi l’idée de remettre en cause votre travail, mais un point m’interroge.',
          'Loin de moi l’idée de vous faire la leçon.',
        ],
        functions: ['contredire', 'nuancer'],
        synonyms: ['Je ne voudrais pas'],
        distractors: [
          'Je suis tout à fait d’accord pour.',
          'J’ai longtemps rêvé de.',
          'Il m’est impossible de comprendre.',
        ],
        traps: ['Force est de constater que', 'Toutes proportions gardées', 'Qui plus est'],
      },
      {
        term: 'Qui plus est',
        kind: 'formule',
        level: 'soutenu',
        definition: 'De plus, en outre ; ajoute un argument qui renforce le précédent.',
        context: 'Pour enchaîner un second argument encore plus convaincant.',
        examples: [
          'Cette solution est économique ; qui plus est, elle respecte l’environnement.',
          'Il est compétent et, qui plus est, d’une grande bienveillance.',
        ],
        functions: ['enchainer', 'renforcer'],
        synonyms: ['De surcroît', 'En outre'],
        distractors: [
          'Celui qui possède le plus.',
          'Bien au contraire, à l’inverse.',
          'Pour résumer ce qui précède.',
        ],
        traps: ['A fortiori', 'Au demeurant', 'En dépit de'],
      },
    ],
  },
  {
    folder: 'Hommages et émotion',
    color: '#E3A6B8',
    cards: [
      {
        term: '« Le cœur a ses raisons que la raison ne connaît point. »',
        kind: 'citation',
        level: 'soutenu',
        definition:
          'Nos sentiments obéissent à une logique que l’intelligence seule ne peut expliquer.',
        context: 'Pour un mariage, un discours sur l’amour ou un choix guidé par le cœur.',
        examples: [
          'Pourquoi eux deux ? Pascal a déjà répondu : « Le cœur a ses raisons que la raison ne connaît point. »',
          'Ce choix n’était pas le plus raisonnable, mais le cœur a ses raisons que la raison ne connaît point.',
        ],
        functions: ['emouvoir', 'illustrer'],
        author: 'Blaise Pascal',
        work: 'Pensées (1670)',
        distractors: [
          'Il faut toujours écouter sa raison plutôt que son cœur.',
          'L’amour finit toujours par devenir raisonnable.',
          'On ne peut aimer que ce que l’on comprend.',
        ],
        traps: [
          '« On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux. »',
          '« Je pense, donc je suis. »',
          '« Parce que c’était lui, parce que c’était moi. »',
        ],
      },
      {
        term: '« On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux. »',
        kind: 'citation',
        level: 'courant',
        definition:
          'Les choses les plus importantes, comme l’amour ou l’amitié, se sentent plus qu’elles ne se voient.',
        context: 'Pour un hommage, un mariage ou un discours sur l’amitié, au-delà des apparences.',
        examples: [
          'Comme l’écrivait Saint-Exupéry : « On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux. »',
          'Ce que tu as fait pour nous ne se voyait pas toujours ; mais l’essentiel est invisible pour les yeux.',
        ],
        functions: ['emouvoir', 'conclure'],
        author: 'Antoine de Saint-Exupéry',
        work: 'Le Petit Prince (1943)',
        anecdote:
          'C’est le secret que le renard confie au petit prince au moment de leur séparation.',
        distractors: [
          'Il faut toujours vérifier ce que l’on voit avant de le croire.',
          'Les yeux trompent souvent ceux qui sont trop pressés.',
          'Ce qui compte vraiment, c’est ce que l’on montre aux autres.',
        ],
        traps: [
          '« Le cœur a ses raisons que la raison ne connaît point. »',
          '« Un seul être vous manque, et tout est dépeuplé. »',
          '« Il faut cultiver notre jardin. »',
        ],
      },
      {
        term: '« Parce que c’était lui, parce que c’était moi. »',
        kind: 'citation',
        level: 'litteraire',
        definition:
          'Une véritable amitié ne s’explique pas : elle tient à ce que sont les deux personnes.',
        context: 'Pour rendre hommage à un ami ou parler d’une amitié profonde.',
        examples: [
          'Pourquoi cette amitié de trente ans ? Montaigne l’a dit : « Parce que c’était lui, parce que c’était moi. »',
          'Je ne saurais expliquer notre complicité, sinon par ces mots de Montaigne : parce que c’était lui, parce que c’était moi.',
        ],
        functions: ['emouvoir', 'presenter'],
        author: 'Michel de Montaigne',
        work: 'Essais, « De l’amitié » (1580)',
        anecdote: 'Montaigne parle ainsi de son ami Étienne de La Boétie, mort en 1563.',
        distractors: [
          'Chacun ne pense qu’à soi, même en amitié.',
          'Une amitié se mérite par des services rendus.',
          'On choisit ses amis selon leur rang et leur fortune.',
        ],
        traps: [
          '« Un seul être vous manque, et tout est dépeuplé. »',
          '« Le cœur a ses raisons que la raison ne connaît point. »',
          '« Va, je ne te hais point. »',
        ],
      },
      {
        term: '« Un seul être vous manque, et tout est dépeuplé. »',
        kind: 'citation',
        level: 'litteraire',
        definition: 'L’absence d’une personne aimée suffit à rendre le monde entier vide.',
        context: 'Pour un éloge funèbre ou un hommage à une personne disparue ou absente.',
        examples: [
          'Depuis ton départ, nous comprenons les mots de Lamartine : « Un seul être vous manque, et tout est dépeuplé. »',
          'Ce bureau paraît bien vide aujourd’hui : un seul être vous manque, et tout est dépeuplé.',
        ],
        functions: ['emouvoir', 'presenter'],
        author: 'Alphonse de Lamartine',
        work: 'Méditations poétiques, « L’Isolement » (1820)',
        distractors: [
          'Il suffit d’une personne pour remplir toute une maison.',
          'La solitude est le meilleur remède à la tristesse.',
          'Le monde se vide quand les villes se dépeuplent.',
        ],
        traps: [
          '« Parce que c’était lui, parce que c’était moi. »',
          '« On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux. »',
          '« Il faut imaginer Sisyphe heureux. »',
        ],
      },
      {
        term: '« Entre ici, Jean Moulin, avec ton terrible cortège. »',
        kind: 'citation',
        level: 'solennel',
        definition:
          'Invitation solennelle faite à un héros disparu d’entrer au Panthéon, accompagné de tous ceux qui ont souffert avec lui.',
        context:
          'Pour s’inspirer d’un hommage national très solennel, en le citant ou en l’adaptant.',
        examples: [
          'Malraux, accueillant Jean Moulin au Panthéon, lança : « Entre ici, Jean Moulin, avec ton terrible cortège. »',
          'Il y a des hommages qui marquent une nation, comme celui de Malraux : « Entre ici, Jean Moulin… »',
        ],
        functions: ['presenter', 'emouvoir'],
        author: 'André Malraux',
        work: 'Discours au Panthéon, 19 décembre 1964',
        anecdote:
          'Prononcé lors du transfert des cendres de Jean Moulin au Panthéon, devant le général de Gaulle ; c’est l’un des discours les plus célèbres de la Ve République.',
        distractors: [
          'Ordre donné à un prisonnier d’entrer dans sa cellule.',
          'Accueil joyeux d’un invité à une fête de famille.',
          'Reproche adressé à un homme qui arrive en retard.',
        ],
        traps: [
          '« Paris outragé ! Paris brisé ! Paris martyrisé ! mais Paris libéré ! »',
          '« Je n’ai à offrir que du sang, du labeur, des larmes et de la sueur. »',
          '« Un seul être vous manque, et tout est dépeuplé. »',
        ],
      },
      {
        term: '« Paris outragé ! Paris brisé ! Paris martyrisé ! mais Paris libéré ! »',
        kind: 'citation',
        level: 'solennel',
        definition:
          'Après de grandes souffrances vient la délivrance ; une gradation qui exalte la victoire.',
        context:
          'Pour célébrer une victoire après une épreuve, ou étudier la force d’une gradation.',
        examples: [
          'Comme de Gaulle à l’Hôtel de Ville : « Paris outragé ! Paris brisé ! Paris martyrisé ! mais Paris libéré ! »',
          'Notre ville a été éprouvée, blessée, découragée… mais, comme Paris en 1944, elle s’est relevée.',
        ],
        functions: ['emouvoir', 'renforcer'],
        author: 'Charles de Gaulle',
        work: 'Discours de l’Hôtel de Ville de Paris, 25 août 1944',
        anecdote:
          'Prononcé le jour même de la libération de Paris, de manière improvisée, devant une foule en liesse.',
        distractors: [
          'Paris doit être reconstruit avant toute célébration.',
          'Les Parisiens ont refusé de se battre.',
          'Paris restera à jamais une ville blessée.',
        ],
        traps: [
          '« Entre ici, Jean Moulin, avec ton terrible cortège. »',
          '« Je n’ai à offrir que du sang, du labeur, des larmes et de la sueur. »',
          '« À vaincre sans péril, on triomphe sans gloire. »',
        ],
      },
      {
        term: '« Va, je ne te hais point. »',
        kind: 'citation',
        level: 'litteraire',
        definition:
          'Je t’aime encore, dit avec retenue : la litote suggère beaucoup plus qu’elle ne dit.',
        context:
          'Pour exprimer un attachement avec pudeur, ou illustrer l’art de dire peu pour signifier beaucoup.',
        examples: [
          'Tu m’as fait enrager toute l’année… mais, comme Chimène, « va, je ne te hais point ».',
          'C’est la litote parfaite : Chimène dit « Va, je ne te hais point » pour avouer son amour.',
        ],
        functions: ['emouvoir', 'nuancer'],
        author: 'Pierre Corneille',
        work: 'Le Cid (1637)',
        anecdote: 'Chimène l’adresse à Rodrigue, qui vient pourtant de tuer son père en duel.',
        distractors: [
          'Va-t’en, je ne veux plus jamais te revoir.',
          'Je te pardonne, mais je ne t’aime plus.',
          'Je te déteste autant que tu me détestes.',
        ],
        traps: [
          '« À vaincre sans péril, on triomphe sans gloire. »',
          '« Parce que c’était lui, parce que c’était moi. »',
          '« Le cœur a ses raisons que la raison ne connaît point. »',
        ],
      },
      {
        term: 'Permettez-moi de rendre hommage à',
        kind: 'formule',
        level: 'solennel',
        definition: 'Formule qui introduit avec respect l’éloge d’une personne.',
        context:
          'Dans un discours officiel, une cérémonie, un départ à la retraite ou un éloge funèbre.',
        examples: [
          'Permettez-moi de rendre hommage à Marie, qui a porté ce projet pendant dix ans.',
          'Permettez-moi de rendre hommage à tous les bénévoles présents ce soir.',
        ],
        functions: ['presenter', 'emouvoir'],
        synonyms: ['Je tiens à saluer', 'Qu’il me soit permis de saluer'],
        distractors: [
          'Formule qui annonce une critique sévère envers quelqu’un.',
          'Formule qui demande la permission de quitter la salle.',
          'Formule qui introduit une plaisanterie sur quelqu’un.',
        ],
        traps: [
          'Je ne saurais conclure sans',
          'Loin de moi l’idée de',
          'Permettez-moi, pour conclure, de…',
        ],
      },
      {
        term: 'Je ne saurais conclure sans',
        kind: 'formule',
        level: 'soutenu',
        definition:
          'Il m’est impossible de terminer sans ; annonce un remerciement ou un hommage final.',
        context: 'À la fin d’un discours, pour remercier ou saluer quelqu’un.',
        examples: [
          'Je ne saurais conclure sans remercier nos familles pour leur patience.',
          'Je ne saurais conclure sans avoir une pensée pour ceux qui nous ont quittés.',
        ],
        functions: ['conclure', 'emouvoir'],
        synonyms: ['Je ne voudrais pas terminer sans'],
        distractors: [
          'Je ne sais vraiment pas comment terminer.',
          'Je refuse de tirer une conclusion.',
          'Je préfère laisser la conclusion à quelqu’un d’autre.',
        ],
        traps: [
          'Permettez-moi de rendre hommage à',
          'Il n’en demeure pas moins que',
          'Force est de constater que',
        ],
      },
      {
        term: 'C’est avec une émotion toute particulière que',
        kind: 'formule',
        level: 'soutenu',
        definition: 'Formule d’ouverture qui exprime l’émotion de l’orateur face à l’occasion.',
        context: 'Pour ouvrir un discours de mariage, d’anniversaire, de départ ou d’hommage.',
        examples: [
          'C’est avec une émotion toute particulière que je prends la parole pour le mariage de ma sœur.',
          'C’est avec une émotion toute particulière que nous saluons aujourd’hui ton départ.',
        ],
        functions: ['ouvrir', 'emouvoir'],
        synonyms: ['C’est avec une grande joie que', 'C’est un honneur pour moi de'],
        distractors: [
          'Formule qui exprime l’ennui de l’orateur.',
          'Formule qui annonce une mauvaise nouvelle à l’assemblée.',
          'Formule qui s’excuse d’un long retard.',
        ],
        traps: [
          'Permettez-moi de rendre hommage à',
          'Je ne saurais conclure sans',
          'Toutes proportions gardées',
        ],
      },
    ],
  },
];

/** Capsules mémo de prise de parole : Situation → Réflexe → Clé. */
STARTER.push({
  folder: 'Prendre la parole',
  color: '#B07CC6',
  cards: [
    {
      term: 'Parler à l’improviste',
      kind: 'technique',
      level: 'courant',
      reflex: 'Structurer',
      definition: 'Avis, raison, exemple',
      context: 'Quand on vous demande votre avis sans prévenir.',
      examples: [
        'Avis : « Je suis plutôt favorable au télétravail. »',
        'Raison : « Ça me permet d’être plus productif. »',
        'Exemple : « Sans deux heures de transport, je suis moins fatigué et plus efficace. »',
      ],
      functions: ['ouvrir', 'renforcer'],
      distractors: [
        'Question, silence, réponse',
        'Chiffre, citation, conclusion',
        'Thèse, antithèse, synthèse',
      ],
      traps: ['Faire un reproche', 'Me présenter en 30 s', 'On me pique'],
    },
    {
      term: 'Un mot m’échappe',
      kind: 'technique',
      level: 'courant',
      reflex: 'Contourner',
      definition: 'Le définir sans le nommer',
      context: 'Quand le mot juste ne vient pas au milieu d’une phrase.',
      examples: [
        'Parapluie : « l’objet que j’ouvre au-dessus de ma tête quand il pleut ».',
        'Procuration : « l’autorisation que je donne pour qu’on agisse en mon nom ».',
      ],
      functions: ['illustrer'],
      distractors: [
        'S’arrêter et chercher le mot',
        'Le remplacer par « truc »',
        'Changer de sujet aussitôt',
      ],
      traps: ['Je remplis les silences', 'Parler à l’improviste', 'Faire un reproche'],
    },
    {
      term: 'On me pique',
      kind: 'technique',
      level: 'courant',
      reflex: 'Retourner',
      definition: 'Reprendre son mot en question',
      context: 'Face à une remarque blessante ou une attaque en public.',
      examples: [
        '« Tu manques d’ambition. » → « Depuis quand être réaliste, c’est manquer d’ambition ? »',
        '« Tu es prétentieux. » → « En quoi défendre mon point de vue est-il prétentieux ? »',
      ],
      functions: ['contredire'],
      distractors: [
        'Répondre par une autre pique',
        'Ignorer et sourire',
        'S’excuser tout de suite',
      ],
      traps: ['Un mot m’échappe', 'Me présenter en 30 s', 'Mes idées s’enchaînent mal'],
    },
    {
      term: 'Faire un reproche',
      kind: 'technique',
      level: 'courant',
      reflex: 'Cadrer',
      definition: 'Fait, impact, attente',
      context: 'Pour dire ce qui ne va pas sans blesser ni accuser.',
      examples: [
        'Fait : « C’est la troisième fois que tu annules au dernier moment. »',
        'Impact : « J’ai le sentiment que ton temps compte plus que le mien. »',
        'Attente : « Je voudrais que tu me préviennes plus tôt. »',
      ],
      functions: ['nuancer'],
      distractors: ['Faute, colère, punition', 'Avis, raison, exemple', 'Excuse, détour, silence'],
      traps: ['On me pique', 'Parler à l’improviste', 'Je parle trop familièrement'],
    },
    {
      term: 'Me présenter en 30 s',
      kind: 'technique',
      level: 'courant',
      reflex: 'Intriguer',
      definition: 'Base, relief, moteur',
      context: 'Entretien, réseau, jury : quand on vous dit « présentez-vous ».',
      examples: [
        'Base (qui je suis) : « Je suis formateur à la prise de parole. »',
        'Relief (ce qui me distingue) : « J’ai été journaliste radio pendant 20 ans. »',
        'Moteur (ce qui m’anime) : « J’aide les gens à être écoutés, pas seulement entendus. »',
      ],
      functions: ['presenter'],
      distractors: ['Nom, âge, diplômes', 'Passé, présent, futur', 'Qualités, défauts, loisirs'],
      traps: ['Parler à l’improviste', 'Faire un reproche', 'Un mot m’échappe'],
    },
    {
      term: 'Je répète toujours les mêmes mots',
      kind: 'technique',
      level: 'courant',
      reflex: 'Préciser',
      definition: 'Un verbe ou un adjectif juste',
      context: 'Quand « faire », « bien » ou « très » reviennent sans cesse.',
      examples: [
        '« faire une étude » → « réaliser une étude »',
        '« très content » → « ravi » ; « c’est bien » → « c’est judicieux »',
      ],
      functions: ['renforcer'],
      distractors: ['Parler plus lentement', 'Ajouter des adverbes', 'Répéter pour insister'],
      traps: ['Je remplis les silences', 'Je parle trop familièrement', 'Un mot m’échappe'],
    },
    {
      term: 'Mes idées s’enchaînent mal',
      kind: 'technique',
      level: 'courant',
      reflex: 'Relier',
      definition: 'Le bon connecteur',
      context: 'Quand le discours ressemble à une liste sans fil.',
      examples: [
        'Ajouter : de plus, en outre ; opposer : cependant, en revanche',
        'Expliquer : en effet, puisque ; conclure : par conséquent, en somme',
      ],
      functions: ['enchainer'],
      distractors: [
        'Une pause entre chaque idée',
        'Une idée par minute',
        'Répéter l’idée précédente',
      ],
      traps: ['Parler à l’improviste', 'Je remplis les silences', 'On me pique'],
    },
    {
      term: 'Je parle trop familièrement',
      kind: 'technique',
      level: 'courant',
      reflex: 'Ajuster',
      definition: 'Adapter le registre à la personne',
      context: 'Réunion, client, jury : quand le ton doit monter d’un cran.',
      examples: [
        '« J’ai pas pigé. » → « Ce point m’échappe. »',
        '« Ça marche. » → « C’est entendu. »',
      ],
      functions: ['nuancer'],
      distractors: ['Parler plus fort', 'Employer des mots anglais', 'Toujours vouvoyer'],
      traps: ['Je répète toujours les mêmes mots', 'Faire un reproche', 'Me présenter en 30 s'],
    },
    {
      term: 'Je remplis les silences',
      kind: 'technique',
      level: 'courant',
      reflex: 'Épurer',
      definition: 'Une pause plutôt qu’un tic',
      context: 'Quand « euh », « du coup » ou « genre » envahissent la phrase.',
      examples: [
        '« Du coup » → donc, par conséquent ; « genre » → par exemple',
        '« Euh », « en fait », « voilà » → une courte pause',
      ],
      functions: ['enchainer'],
      distractors: [
        'Parler plus vite',
        'Un mot de liaison à chaque phrase',
        'Une blague pour combler',
      ],
      traps: ['Un mot m’échappe', 'Mes idées s’enchaînent mal', 'On me pique'],
    },
    {
      term: 'Je veux progresser durablement',
      kind: 'technique',
      level: 'courant',
      reflex: 'S’entraîner',
      definition: '10 minutes par jour, à voix haute',
      context: 'La régularité compte plus que la durée.',
      examples: [
        'Lire un article à voix haute et noter 3 mots nouveaux.',
        'S’enregistrer 1 minute et compter les « euh » et les « du coup ».',
      ],
      functions: ['renforcer'],
      distractors: ['2 heures le dimanche', 'Un livre par semaine', 'Une formation par an'],
      traps: [
        'Je répète toujours les mêmes mots',
        'Parler à l’improviste',
        'Je remplis les silences',
      ],
    },
  ],
});

export const STARTER_COUNT = STARTER.reduce((n, p) => n + p.cards.length, 0);

/** Ajoute le pack (doublons ignorés, dossiers réutilisés s'ils existent). Renvoie le nombre ajouté. */
export async function installStarterPack(only?: string[]): Promise<number> {
  const known = new Set((await db.cards.toArray()).map((c) => normalizeTerm(c.term)));
  const folders = new Map((await db.folders.toArray()).map((f) => [normalizeTerm(f.name), f]));
  let added = 0;
  for (const p of STARTER) {
    if (only && !only.includes(p.folder)) continue;
    const fresh = p.cards.filter((e) => !known.has(normalizeTerm(e.term)));
    if (!fresh.length) continue;
    const key = normalizeTerm(p.folder);
    const folder = folders.get(key) ?? (await createFolder(p.folder, p.color));
    folders.set(key, folder);
    await db.cards.bulkPut(
      fresh.map(({ traps, ...e }) =>
        newCard({
          ...e,
          termDistractors: traps,
          folderId: folder.id,
          tags: ['départ'],
          source: 'manuel',
        }),
      ),
    );
    added += fresh.length;
  }
  return added;
}

/** Dossier présent par défaut chez tout le monde, même sans le pack de départ. */
export const DEFAULT_FOLDERS = ['Prendre la parole'];
const DEFAULT_KEY = 'rhetor3-capsules-defaut-v1';

/** Une seule fois par appareil : ajoute les capsules « Prendre la parole » si elles manquent. */
export async function ensureDefaultCards(): Promise<number> {
  try {
    if (localStorage.getItem(DEFAULT_KEY)) return 0;
    const n = await installStarterPack(DEFAULT_FOLDERS);
    localStorage.setItem(DEFAULT_KEY, String(Date.now()));
    return n;
  } catch {
    return 0;
  }
}
