import type { Card, Limits } from '@/db/types';
import { KIND_DESC, LEVEL_DESC, qualityRules, SYSTEM_LEXICOGRAPHE } from './shared';
import { cardJsonShape } from './generateCards';

/** Relecture d'une fiche écrite par l'utilisateur : corrige, vérifie la source, complète. */
export function improveCardPrompt(card: Partial<Card> & { term: string }, limits: Limits) {
  const given = {
    term: card.term,
    kind: card.kind,
    level: card.level,
    definition: card.definition ?? '',
    context: card.context ?? '',
    examples: card.examples ?? [],
    functions: card.functions ?? [],
    author: card.author ?? '',
    work: card.work ?? '',
    anecdote: card.anecdote ?? '',
    synonyms: card.synonyms ?? [],
    reflex: card.reflex ?? '',
  };
  const user = `Voici une fiche rédigée par l'utilisateur pour retenir une phrase utile dans un discours. Relis-la comme un correcteur bienveillant et rigoureux :
${JSON.stringify(given, null, 2)}

Consignes :
1. "term" : corrige l'orthographe et rétablis la forme EXACTE et attestée d'une citation connue (sans la réécrire si elle est déjà juste). Une phrase entendue dans la vie courante, informelle ou personnelle, est acceptée telle quelle : corrige seulement les fautes.
2. "kind" et "level" : garde ceux de l'utilisateur, sauf s'ils sont manifestement faux.
${KIND_DESC}
${LEVEL_DESC}
3. "author" et "work" : vérifie l'attribution. Si l'auteur indiqué est faux ou douteux, corrige-le, ou remplace-le par « Auteur inédit » si personne n'est sûr. Ne laisse jamais une fausse attribution.
4. Champs remplis par l'utilisateur : retouches MINIMALES (fautes, clarté) ; garde ses mots et son sens quand ils sont justes.
5. Champs vides : remplis-les, sauf "work" et "anecdote" si tu n'es pas sûr.
6. Si la phrase est incompréhensible et que tu ne peux pas deviner l'intention, mets "unknown": true et ne remplis rien d'autre.
7. "note" : une phrase courte qui résume ce que tu as changé (ex. « Citation rétablie dans sa forme exacte ; auteur corrigé. »). Omets-la si rien n'a changé.

${qualityRules(limits)}

Schéma JSON :
{
  "unknown": false,
  ${cardJsonShape(limits)
    .replace(/^\{\n/, '')
    .replace(/\n\s*\}$/, '')},
  "note": "string"
}`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: 0.2 };
}
