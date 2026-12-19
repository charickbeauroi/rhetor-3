import type { Card, Limits } from '@/db/types';
import { CLARITY_RULE, SYSTEM_LEXICOGRAPHE } from './shared';

/** Kits d'exercices pour un lot de cartes (faux sens, phrases pièges, exemple pour la phrase à trou). */
export function kitBatchPrompt(cards: Card[], limits: Limits, renew = false) {
  const list = cards.map((c) => ({
    id: c.id,
    term: c.term,
    kind: c.kind,
    definition: c.definition,
    examples: c.examples,
    synonyms: c.synonyms ?? [],
    ...(renew
      ? { previousDistractors: c.distractors, previousTermDistractors: c.termDistractors ?? [] }
      : {}),
  }));
  const user = `Prépare un kit d'exercices (QCM) pour CHACUNE de ces cartes (citations et formules de discours) :
${JSON.stringify(list, null, 2)}

Pour chaque carte, renvoie :
- "id" : l'identifiant reçu, à l'identique.
- "distractors" : exactement 3 FAUX sens plausibles, écrits aussi simplement que le vrai (même longueur, même ton) : la bonne réponse ne doit pas se repérer à sa simplicité. Aucun ne doit pouvoir être jugé correct ; ils ne contiennent pas la phrase ; au plus ${limits.definition} caractères chacun.
- "termDistractors" : exactement 3 AUTRES phrases réelles du même genre (autres citations attestées ou formules de discours de même allure), dont le sens ne correspond PAS au sens donné. Jamais une des variantes listées. Au plus ${limits.term} caractères.
- "example" : SEULEMENT si aucun des exemples fournis ne contient la phrase exactement, une phrase de discours (au plus ${limits.example} caractères) qui la contient telle quelle ; sinon omets ce champ.
${renew ? '\nCe sont des RENOUVELLEMENTS : propose des pièges différents des précédents ("previousDistractors", "previousTermDistractors").\n' : ''}
${CLARITY_RULE}

Schéma JSON exact :
{ "kits": [ { "id": "string", "distractors": ["string","string","string"], "termDistractors": ["string","string","string"], "example": "string (facultatif)" } ] }`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: renew ? 0.9 : 0.6, maxTokens: 6000 };
}
