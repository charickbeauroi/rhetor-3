import type { CardKind, Level, Limits } from '@/db/types';
import { KIND_DESC, LEVEL_DESC, qualityRules, SYSTEM_LEXICOGRAPHE } from './shared';

export interface GenerateInput {
  kinds: CardKind[];
  levels: Level[];
  /** Demande libre de l'utilisateur (occasion, moment du discours, thème, auteur…). */
  request?: string;
  count: number;
  known: string[];
  limits: Limits;
}

const KIND_ASK: Record<CardKind, string> = {
  citation: 'citations réelles et attestées (auteurs, livres, discours célèbres)',
  formule:
    'formules sans auteur : connecteurs logiques, tournures et locutions utiles à l’oral (ex. « en dépit de », « au gré de », « à l’instar de »)',
  technique:
    'techniques de prise de parole en capsule mémo (cartes "technique" : situation, réflexe, clé, exemples courts)',
};

/** Schéma JSON d'une carte, commun à la génération et aux autres prompts. */
export function cardJsonShape(l: Limits) {
  return `{
      "kind": "citation" | "formule" | "technique",
      "reflex": "string (seulement si technique)",
      "term": "string",
      "level": "courant" | "soutenu" | "solennel" | "litteraire",
      "definition": "string",
      "context": "string",
      "examples": [${Array.from({ length: l.examplesCount }, () => '"string"').join(', ')}],
      "functions": ["ouvrir" | "presenter" | "enchainer" | "illustrer" | "renforcer" | "nuancer" | "contredire" | "emouvoir" | "conclure"],
      "author": "string (citations : vrai auteur, ou « Auteur inédit »)",
      "work": "string (seulement si sûr)",
      "anecdote": "string (seulement si fait réel et sûr)",
      "synonyms": ["string"],
      "distractors": ["string", "string", "string"],
      "termDistractors": ["string", "string", "string"]
    }`;
}

function requestBlock(input: GenerateInput) {
  const r = input.request?.trim();
  if (!r)
    return 'Thème libre : varie les moments du discours (ouvrir, enchaîner, contredire, conclure…) et les occasions.';
  return `DEMANDE DE L'UTILISATEUR (dans ses mots) : « ${r} »
Comprends-la intelligemment :
- une occasion (mariage, soutenance, hommage, réunion, débat…) → des phrases qui conviennent à cette occasion ;
- un moment du discours (« pour commencer », « pour contredire », « pour conclure »…) → des phrases qui servent à ce moment ;
- un thème ou une valeur (le courage, le travail, l'amitié…) → des citations et formules sur ce thème ;
- un auteur ou une œuvre → ses citations réellement attestées.
Chaque carte doit répondre directement à la demande.
Ajoute aussi à la racine du JSON :
- "interpretation" : comment tu as compris la demande, très court (ex. « Pour conclure un discours de mariage ») ;
- "tag" : une étiquette de 1 ou 2 mots en minuscules pour ranger ces cartes (ex. « mariage », « courage »).`;
}

export function generateCardsPrompt(input: GenerateInput) {
  const known = input.known.slice(0, 400);
  const user = `Propose ${input.count} carte(s) pour enrichir un discours en français.

Types acceptés : ${input.kinds.map((k) => KIND_ASK[k]).join(' ; ')}.${input.kinds.length > 1 ? ' Varie les types.' : ''}
${KIND_DESC}
Tons acceptés : ${input.levels.join(', ')}.
${LEVEL_DESC}
${requestBlock(input)}

Choisis des phrases VRAIMENT UTILES à l'oral, belles et percutantes, que l'on peut placer naturellement dans un vrai discours. Évite les banalités.
${known.length ? `Phrases DÉJÀ connues, à ne JAMAIS proposer (ni variante) :\n${known.join(' | ')}` : ''}

${qualityRules(input.limits)}

Schéma JSON exact attendu :
{${input.request?.trim() ? '\n  "interpretation": "string",\n  "tag": "string",' : ''}
  "cards": [
    ${cardJsonShape(input.limits)}
  ]
}`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: 0.8, maxTokens: 10000 };
}
