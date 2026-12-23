import type { Card } from '@/db/types';

/**
 * Exercice « Utilise-le » : l'utilisateur place la citation ou la formule dans une phrase de discours ;
 * l'IA juge l'emploi, corrige au minimum et propose une version plus élégante.
 */
export function exerciseItPrompt(
  card: Pick<Card, 'term' | 'kind' | 'pos' | 'definition'>,
  sentence: string,
) {
  const user = `Exercice d'art oratoire. ${
    card.kind === 'technique'
      ? `L'utilisateur doit appliquer la technique de prise de parole pour la situation « ${card.term} » (clé : ${card.definition}) dans une courte réplique de son invention. Pour cette technique, « employée dans le bon sens » veut dire : la clé est bien appliquée.`
      : `L'utilisateur doit placer ${card.kind === 'citation' ? 'la citation' : 'la formule'} « ${card.term} » dans une phrase de discours de son invention${card.kind === 'citation' ? ' (en l’introduisant naturellement, comme on le ferait à l’oral)' : ''}.`
  }
Sens attendu : ${card.definition}

Sa phrase :
"""${sentence}"""

Ta mission, comme un professeur bienveillant qui tutoie son élève :
1. "verdict" :
   - "juste" si la phrase est employée dans le bon sens et au bon moment, dans une phrase correcte ;
   - "presque" si le sens est bon mais qu'il y a des fautes (accord, conjugaison, orthographe, construction) ou un emploi maladroit ;
   - "faux" si la citation ou la formule est absente, employée dans un autre sens, ou si la phrase n'a pas de sens.
2. "feedback" : 1 à 2 phrases courtes, simples et encourageantes, qui expliquent le verdict (ce qui va, ce qui ne va pas et pourquoi). Tutoie. Pas de jargon grammatical compliqué.
3. "corrected" : sa phrase corrigée avec des retouches MINIMALES (garde ses mots et son idée). Si elle est déjà parfaite, recopie-la à l'identique. Si le verdict est "faux", donne une version de son idée où la phrase est bien employée.
4. "better" : une version plus élégante et plus oratoire de la même idée, où la phrase est parfaitement placée (40 mots maximum).
5. "tip" : facultatif, une astuce très courte pour bien la placer (comment l'introduire, à quel moment du discours…).
Ne commente que la langue : ne juge jamais les opinions ou le contenu personnel de la phrase. Si la phrase contient des propos choquants, reste neutre et propose simplement une autre phrase d'exemple dans "better".

Schéma JSON :
{
  "verdict": "juste" | "presque" | "faux",
  "feedback": "string",
  "corrected": "string",
  "better": "string",
  "tip": "string"
}`;
  return {
    system: `Tu es un professeur de français bienveillant et précis. Tu réponds TOUJOURS par un unique objet JSON valide, sans texte avant ni après, sans bloc de code.`,
    user,
    temperature: 0.3,
    maxTokens: 1200,
  };
}
