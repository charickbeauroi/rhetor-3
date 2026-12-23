import type { Card, Limits } from '@/db/types';
import { qualityRules, SYSTEM_LEXICOGRAPHE } from './shared';

export type CompletableField =
  | 'definition'
  | 'context'
  | 'examples'
  | 'functions'
  | 'author'
  | 'work'
  | 'anecdote'
  | 'synonyms'
  | 'reflex'
  | 'distractors'
  | 'termDistractors';

export function missingFields(c: Partial<Card>, l?: Limits): CompletableField[] {
  const out: CompletableField[] = [];
  if (!c.definition?.trim()) out.push('definition');
  if (!c.context?.trim()) out.push('context');
  if (!c.examples?.filter(Boolean).length) out.push('examples');
  if (!c.functions?.length) out.push('functions');
  if (c.kind === 'citation') {
    if (!c.author?.trim()) out.push('author');
    if (!c.work?.trim()) out.push('work');
  }
  if (c.kind === 'technique') {
    if (!c.reflex?.trim()) out.push('reflex');
  } else {
    if (!c.anecdote?.trim()) out.push('anecdote');
    if (!c.synonyms?.filter(Boolean).length && (l?.synonymsCount ?? 1) > 0 && c.kind !== 'citation')
      out.push('synonyms');
  }
  if ((c.distractors?.length ?? 0) < 3) out.push('distractors');
  if ((c.termDistractors?.length ?? 0) < 3) out.push('termDistractors');
  return out;
}

/** Champs facultatifs : leur absence ne rend pas la fiche « incomplète ». */
export const OPTIONAL_FIELDS: CompletableField[] = ['work', 'anecdote', 'synonyms'];

export function completeCardPrompt(
  card: Partial<Card> & { term: string },
  fields: CompletableField[],
  limits: Limits,
) {
  const given: Record<string, unknown> = { term: card.term, kind: card.kind, level: card.level };
  if (card.definition) given.definition = card.definition;
  if (card.context) given.context = card.context;
  if (card.examples?.length) given.examples = card.examples;
  if (card.functions?.length) given.functions = card.functions;
  if (card.author) given.author = card.author;
  if (card.work) given.work = card.work;
  if (card.anecdote) given.anecdote = card.anecdote;
  if (card.synonyms?.length) given.synonyms = card.synonyms;
  if (card.reflex) given.reflex = card.reflex;

  const user = `Voici une fiche partiellement remplie par l'utilisateur, pour retenir une phrase utile dans un discours :
${JSON.stringify(given, null, 2)}

Complète UNIQUEMENT les champs suivants : ${fields.join(', ')}.
Ne renvoie AUCUN autre champ et ne reformule jamais ce que l'utilisateur a écrit : ses champs font foi, et tes ajouts restent cohérents avec eux.
La phrase peut être une citation célèbre, une formule de discours, ou une phrase informelle entendue dans la vie courante : explique-la telle qu'elle est.
"work" et "anecdote" : remplis-les SEULEMENT si tu es sûr des faits ; sinon, ne renvoie pas ces champs.
"author" (citation) : le vrai auteur si l'attribution est sûre, sinon « Auteur inédit ».
Si la phrase est ambiguë, choisis le sens le plus courant et précise-le dans un champ "note" (une phrase).

${qualityRules(limits)}

Schéma JSON (n'inclure que les champs demandés, plus "note" si utile) :
{
  "definition": "string",
  "context": "string",
  "examples": ["string"],
  "functions": ["string"],
  "author": "string",
  "work": "string",
  "anecdote": "string",
  "synonyms": ["string"],
  "reflex": "string (technique)",
  "distractors": ["string", "string", "string"],
  "termDistractors": ["string", "string", "string"],
  "note": "string"
}`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: 0.4 };
}
