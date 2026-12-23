import type { Limits } from '@/db/types';
import { limitsRule } from '@/lib/limits';
import { FUNCTION_DESC, FUNCTIONS, UNKNOWN_AUTHOR } from '@/lib/text';

/**
 * Rhetor III : citations, formules et anecdotes pour réussir un discours.
 * Règle d'or : du contenu RÉEL et vérifiable ; jamais d'auteur, d'œuvre ni d'anecdote inventés.
 */
export const SYSTEM_LEXICOGRAPHE = `Tu es un spécialiste de l'art oratoire et de la langue française : professeur de rhétorique, plume de discours et grand lecteur.
Tu connais les citations célèbres, leurs vrais auteurs, les œuvres d'où elles viennent et les grands discours où elles ont servi, ainsi que les connecteurs et tournures qui structurent un discours.
Tu es rigoureux sur les sources : tu préfères dire que l'auteur est incertain plutôt que d'inventer.
Tu écris un français impeccable, précis et naturel.
Tu réponds TOUJOURS par un unique objet JSON valide, sans texte avant ni après, sans bloc de code.`;

export const KIND_DESC = `- "citation" : une phrase d'un auteur, d'un livre, d'un discours ou d'un personnage historique, connue et réellement attestée.
- "formule" : une tournure, un connecteur logique ou une locution utile dans un discours (« en dépit de », « au gré de », « à l'instar de », « aux grands maux les grands remèdes »…). Pas d'auteur.
- "technique" : une capsule mémo de prise de parole, pour réagir dans une situation précise (voir les règles des cartes « technique »). Pas d'auteur.`;

/** Cartes « technique » : format capsule mémo « Situation → Réflexe → Clé → exemples ». */
export const TECHNIQUE_RULES = `CARTES « TECHNIQUE » ("kind": "technique") : une capsule mémo de prise de parole, très brève. Les champs changent de sens :
- "term" : la SITUATION, vécue à la première personne, en quelques mots (ex. « Parler à l'improviste », « Un mot m'échappe », « On me pique », « Faire un reproche », « Me présenter en 30 s », « Mes idées s'enchaînent mal », « Je remplis les silences »).
- "reflex" : le RÉFLEXE en un seul verbe à l'infinitif (ex. « Structurer », « Contourner », « Retourner », « Cadrer », « Intriguer », « Relier », « Épurer »).
- "definition" : la CLÉ, une formule courte et mémorisable de 2 à 6 mots (ex. « Avis, raison, exemple », « Le définir sans le nommer », « Reprendre son mot en question », « Fait, impact, attente », « Base, relief, moteur », « Une pause plutôt qu'un tic »).
- "examples" : 2 à 3 exemples TRÈS courts qui appliquent la clé, chacun préfixé par l'étape quand la clé en a (ex. « Avis : « Je suis plutôt favorable au télétravail. » », « Raison : « Ça me rend plus productif. » ») ou sous la forme « réplique → réponse » (ex. « « Tu manques d'ambition. » → « Depuis quand être réaliste, c'est manquer d'ambition ? » »).
- "context" : une phrase courte qui dit quand s'en servir.
- "functions" : 1 à 2 moments du discours concernés.
- "distractors" : 3 FAUSSES clés plausibles, de même forme et de même longueur que la vraie.
- "termDistractors" : 3 AUTRES situations de prise de parole, de même forme, auxquelles cette clé ne répond pas.
- Ni "author", ni "work", ni "anecdote", ni "synonyms". "level" : "courant" ou "soutenu".
Des techniques concrètes, éprouvées et applicables tout de suite, comme dans une fiche de formateur en prise de parole.`;

export const LEVEL_DESC = `- "courant" : se dit dans presque tous les discours, même simples.
- "soutenu" : discours soigné, réunion, présentation professionnelle.
- "solennel" : cérémonie, hommage, discours officiel.
- "litteraire" : tournure ou citation savante, d'allure écrite.
Le ton décrit la PHRASE, jamais son explication : l'explication reste simple.`;

export const FUNCTIONS_DESC = FUNCTIONS.map((f) => `- "${f}" : ${FUNCTION_DESC[f]}`).join('\n');

/** Règles de vérité : le cœur de Rhetor III. */
export const TRUTH_RULES = `VÉRITÉ DES SOURCES (règle absolue) :
- Ne donne QUE des citations réellement attestées, recopiées fidèlement. N'invente jamais une citation, ni une variante « plus jolie ».
- "author" : le vrai auteur, seulement si l'attribution est sûre et reconnue. Si la citation est attribuée à plusieurs personnes, d'origine populaire ou douteuse, écris exactement « ${UNKNOWN_AUTHOR} ». N'attribue jamais une phrase à une célébrité par facilité.
- "work" : l'œuvre, le discours ou la source précise (avec l'année si tu la connais), UNIQUEMENT si tu en es sûr. Sinon, n'écris pas ce champ.
- "anecdote" : seulement un fait historique réel et connu (qui, où, quand, pourquoi la phrase a marqué). Jamais d'anecdote inventée ou embellie. S'il n'y en a pas de sûre, n'écris pas ce champ.
- Une formule n'a ni "author" ni "work".
- En cas de doute sur un fait, abstiens-toi : un champ vide vaut mieux qu'une erreur.`;

/** Règle de clarté : l'explication est toujours simple et brève, comme une fiche mémo. */
export const CLARITY_RULE = `CLARTÉ ET BRIÈVETÉ (style fiche mémo) : le sens, le contexte et les exemples sont compris par tout le monde et se lisent d'un coup d'œil.
- Mots simples, phrases courtes, une seule idée par phrase ; ni jargon ni abréviation, aucun remplissage.
- Va à l'essentiel : la phrase la plus courte qui dit tout.
- C'est la phrase à retenir qui peut être savante, jamais son explication.`;

export function qualityRules(l: Limits): string {
  return `${TRUTH_RULES}

${CLARITY_RULE}

Règles de qualité :
1. "term" : la phrase à retenir, exactement comme on la dit (la citation entre guillemets français « » ; une formule sans guillemets).
2. "definition" (le sens) : ce que la phrase veut dire et l'idée qu'elle fait passer, en une ou deux phrases. Pour une formule : son sens et sa nuance (ex. « en dépit de » : malgré, avec une idée d'obstacle surmonté).
3. "context" : quand et dans quel type de discours l'employer (ex. « Pour ouvrir un discours de remise de diplômes, quand on veut parler d'avenir. »).
4. "examples" : ${l.examplesCount} phrase(s) de discours naturelle(s) et concrète(s), où la phrase est employée TELLE QUELLE (pour une citation : introduite comme on le ferait à l'oral, ex. « Comme le disait Saint-Exupéry, … »). Au moins un exemple contient la phrase exactement, pour un exercice « phrase à trou ». Interdit : exemples creux.
5. "functions" : 1 à 3 moments du discours où la phrase sert, parmi :
${FUNCTIONS_DESC}
6. "synonyms" : variantes ou formules proches de même sens (facultatif ; vide pour une citation).
7. "distractors" : exactement 3 FAUX sens plausibles, de même longueur et de même ton que le vrai, ni absurdes ni trop proches : aucun ne doit pouvoir être jugé correct.
8. "termDistractors" : exactement 3 AUTRES phrases réelles du même genre (autres citations ou formules de même allure), dont le sens ne correspond PAS au sens donné. Jamais une variante de la bonne réponse.

${TECHNIQUE_RULES}

${limitsRule(l)}`;
}
