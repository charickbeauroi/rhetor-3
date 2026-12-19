/**
 * Consigne sur mesure à copier dans une IA externe (ChatGPT, Gemini, Claude…) pour préparer
 * des cartes au format exact de Rhetor : tableau à coller dans le modèle Excel, et CSV prêt
 * à importer. Les longueurs viennent des réglages de l'utilisateur.
 */
import type { Limits } from '@/db/types';
import { DEFAULT_LIMITS } from '@/lib/limits';

/** Longueur maximale de chaque colonne du modèle (en caractères). */
export function columnLimits(l: Limits = DEFAULT_LIMITS) {
  return {
    term: l.term,
    kind: 10,
    level: 12,
    definition: l.definition,
    context: l.definition,
    ex1: l.example,
    ex2: l.example,
    functions: 80,
    author: 60,
    work: 80,
    anecdote: l.definition * 2,
    synonyms: Math.max(20, l.synonymsCount * 60),
    folder: 30,
    tags: 80,
    d1: l.definition,
    d2: l.definition,
    d3: l.definition,
    t1: l.term,
    t2: l.term,
    t3: l.term,
  } as const;
}

export const COLUMN_TITLES = [
  'Phrase*',
  'Type',
  'Ton',
  'Sens*',
  'Contexte d’emploi',
  'Exemple 1',
  'Exemple 2',
  'Moments du discours',
  'Auteur',
  'Œuvre ou source',
  'Anecdote',
  'Variantes',
  'Dossier',
  'Étiquettes',
  'Faux sens 1',
  'Faux sens 2',
  'Faux sens 3',
  'Phrase piège 1',
  'Phrase piège 2',
  'Phrase piège 3',
];

export function externalPrompt(l: Limits = DEFAULT_LIMITS): string {
  const c = columnLimits(l);
  const ex2 =
    l.examplesCount >= 2
      ? `- Exemple 2 : un second emploi, dans une autre occasion (${c.ex2} caractères max).`
      : '- Exemple 2 : laisse vide.';
  const syn =
    l.synonymsCount === 0
      ? '- Variantes : laisse vide.'
      : `- Variantes : pour une formule, ${l.synonymsCount} formule(s) proche(s) au plus, séparées par « ; ». Vide pour une citation.`;
  return `Tu es un spécialiste de l'art oratoire et de la langue française (professeur de rhétorique, plume de discours, grand lecteur). Prépare des fiches pour retenir des citations et des formules utiles dans un discours, en respectant EXACTEMENT les règles ci-dessous.

VÉRITÉ DES SOURCES (règle absolue) :
- Ne donne QUE des citations réellement attestées, recopiées fidèlement. N'invente jamais une citation.
- Auteur : le vrai auteur seulement si l'attribution est sûre. Si la citation est attribuée à plusieurs personnes, d'origine populaire ou douteuse, écris exactement « Auteur inédit ».
- Œuvre ou source et Anecdote : seulement si tu es sûr des faits ; sinon laisse vide. Jamais d'anecdote inventée.

COLONNES (dans cet ordre exact, avec ces titres) :
${COLUMN_TITLES.join(' | ')}

RÈGLES PAR COLONNE (longueurs maximales, espaces compris) :
- Phrase* : la citation entre guillemets « », ou la formule (connecteur, tournure, locution) sans guillemets. ${c.term} caractères max.
- Type : « Citation » (phrase d'un auteur, d'un livre, d'un discours) ou « Formule » (connecteur, tournure, sans auteur).
- Ton : « Courant », « Soutenu », « Solennel » ou « Littéraire ».
- Sens* : ce que la phrase veut dire et l'idée qu'elle fait passer, en 1 à 2 phrases simples. Pour une formule : son sens et sa nuance. ${c.definition} caractères max.
- Contexte d'emploi : quand et dans quel type de discours l'utiliser. ${c.context} caractères max.
- Exemple 1 : une phrase de discours naturelle où la phrase est employée telle quelle (une citation est introduite comme à l'oral : « Comme le disait… »). ${c.ex1} caractères max.
${ex2}
- Moments du discours : 1 à 3 parmi Ouvrir, Parler de quelqu’un, Enchaîner, Illustrer, Renforcer, Nuancer, Contredire, Émouvoir, Conclure ; séparés par « ; ».
- Auteur : pour une citation seulement (voir VÉRITÉ DES SOURCES). Vide pour une formule. ${c.author} caractères max.
- Œuvre ou source : livre, discours, film… avec l'année si tu la connais, seulement si sûr. ${c.work} caractères max.
- Anecdote : facultatif, un fait réel et célèbre sur l'emploi de cette phrase (qui, où, quand, pourquoi elle a marqué). ${c.anecdote} caractères max.
${syn}
- Dossier : reprends le dossier indiqué dans MA DEMANDE (${c.folder} caractères max) ; s'il n'y en a pas, laisse vide.
- Étiquettes : 0 à 3 mots-clés en minuscules, séparés par « ; » (ex. « mariage ; amitié »). ${c.tags} caractères max.
- Faux sens 1, 2, 3 : trois sens FAUX mais plausibles, de même longueur et de même style que le vrai (aucun ne doit pouvoir être jugé correct). ${c.d1} caractères max chacun.
- Phrase piège 1, 2, 3 : trois AUTRES citations ou formules réelles, de même allure, mais de sens différent. ${c.t1} caractères max chacune.

RÈGLES GÉNÉRALES :
- Français correct ; guillemets français « » et apostrophes typographiques (’) bienvenus.
- Pas de doublon : une phrase n'apparaît qu'une fois.
- Respecte strictement les longueurs : une case trop longue est refusée par l'application.
- N'utilise jamais de point-virgule à l'intérieur d'un texte (le point-virgule sépare les colonnes du CSV et les listes) : remplace-le par une virgule.

RENDS DEUX CHOSES, dans cet ordre :
1. Un TABLEAU (lignes et colonnes) avec les ${COLUMN_TITLES.length} colonnes ci-dessus, prêt à être copié puis collé dans la feuille « Cartes » du modèle Excel Rhetor III, à partir de la cellule A2.
2. Un bloc de code CSV contenant les mêmes données : séparateur point-virgule (;), première ligne = les ${COLUMN_TITLES.length} titres exacts, une ligne par fiche, chaque valeur entre guillemets doubles. Je l'enregistrerai dans un fichier « rhetor.csv » (encodage UTF-8) pour l'importer directement.
N'ajoute aucun autre commentaire.

MA DEMANDE
Les phrases que je veux (citations, formules ou phrases entendues), séparées par des barres « | » [ex. : en dépit de | « Le cœur a ses raisons que la raison ne connaît point. »] :
Ou bien une occasion, un moment du discours ou un thème [ex. : pour conclure un discours de mariage, contredire avec tact, le courage] :
Nombre de fiches à préparer [ex. : 15] :
Des citations, des formules, ou un mélange [ex. : un mélange] :
Ton [ex. : courant, soutenu, solennel ou littéraire] :
Dossier où ranger toutes ces cartes, facultatif [ex. : Mariage] :

(Note pour l'IA : chaque ligne de MA DEMANDE est une question. Le texte entre crochets [ ] est un exemple destiné à l'utilisateur : ne le prends JAMAIS en compte. Ne tiens compte que de ce qui est écrit après les deux-points « : ». Une ligne laissée vide ne compte pas.
Si je n'ai donné ni phrases ni thème, choisis toi-même une sélection variée et vraiment utile à l'oral, couvrant plusieurs moments du discours. Respecte quand même les autres lignes que j'ai remplies. Sans nombre précisé, prépare 10 fiches.)
`;
}
