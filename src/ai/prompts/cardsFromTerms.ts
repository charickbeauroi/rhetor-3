import type { CardKind, Limits } from '@/db/types';
import { KIND_DESC, LEVEL_DESC, qualityRules, SYSTEM_LEXICOGRAPHE } from './shared';
import { cardJsonShape } from './generateCards';

/** Fiches complètes pour une liste de phrases fournie par l'utilisateur (import en lot). */
export function cardsFromTermsPrompt(input: { terms: string[]; kind?: CardKind; limits: Limits }) {
  const kindRule = input.kind
    ? `Toutes ces phrases sont de type "${input.kind}".`
    : `Détermine le type de chaque phrase :\n${KIND_DESC}`;
  const user = `L'utilisateur a saisi cette liste (une entrée par ligne) : citations, formules de discours ou phrases entendues dans la vie courante. Elle peut contenir des fautes ou des citations mal recopiées :
${input.terms.map((t, i) => `${i + 1}. ${t}`).join('\n')}

Rédige une fiche pour CHAQUE entrée, dans le MÊME ORDRE, exactement ${input.terms.length} fiche(s).
- "input" : recopie exacte de l'entrée.
- "term" : la forme correcte (orthographe) ; pour une citation connue, sa forme EXACTE attestée. Une phrase informelle est gardée telle quelle, fautes corrigées.
- "corrected" : true si tu as corrigé autre chose que la casse ou les espaces.
- "unknown" : true si l'entrée est incompréhensible et que tu ne peux pas deviner l'intention ; dans ce cas, ne remplis que "input", "term" et "note".
- "note" : facultatif, une phrase (ex. « Citation rétablie dans sa forme exacte »).
${kindRule}
Tons :
${LEVEL_DESC}

${qualityRules(input.limits)}

Schéma JSON exact :
{
  "cards": [
    {
      "input": "string",
      "corrected": false,
      "unknown": false,
      "note": "string",
      ${cardJsonShape(input.limits)
        .replace(/^\{\n/, '')
        .replace(/\n\s*\}$/, '')}
    }
  ]
}`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: 0.3, maxTokens: 9000 };
}
