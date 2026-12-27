import { db } from '@/db/db';
import type { Card, CardKind } from '@/db/types';
import { getSettings } from '@/db/repo';
import { askJSON } from './client';
import { exerciseItPrompt } from './prompts/useItCheck';
import {
  completeSchemaFor,
  generateSchemaFor,
  improveSchemaFor,
  kitBatchSchemaFor,
  sortSchemaFor,
  termsBatchSchemaFor,
  type AICard,
  type ImproveResponse,
  type KitItem,
  type TermItem,
  useItSchema,
  type UseItResult,
} from './schemas';
import { generateCardsPrompt, type GenerateInput } from './prompts/generateCards';
import { completeCardPrompt, missingFields } from './prompts/completeCard';
import { improveCardPrompt } from './prompts/improveCard';
import { cardsFromTermsPrompt } from './prompts/cardsFromTerms';
import { kitBatchPrompt } from './prompts/kitBatch';
import { sortFoldersPrompt } from './prompts/sortFolders';
import { dedupe } from '@/lib/normalize';
import { withAIPurpose } from './serverAI';

export interface GenerateResult {
  cards: AICard[];
  interpretation?: string;
  tag?: string;
}

/** Nombre de cartes que l'IA demande réellement (marge pour les doublons filtrés). */
export const askedFor = (count: number) => Math.min(12, count + 2);

export async function generateCards(
  input: Omit<GenerateInput, 'known' | 'limits'>,
  extraKnown: string[] = [],
  onText?: (soFar: string) => void,
  signal?: AbortSignal,
): Promise<GenerateResult> {
  const { limits } = await getSettings();
  const known = [...(await db.cards.toArray()).map((c) => c.term), ...extraKnown];
  const { data } = await withAIPurpose('cards', input.count, () =>
    askJSON(
      {
        ...generateCardsPrompt({ ...input, count: askedFor(input.count), known, limits }),
        onText,
        signal,
      },
      generateSchemaFor(limits),
    ),
  );
  // Avec une demande libre, l'IA peut mélanger mots et expressions si la demande l'exige.
  const allowedKinds = new Set<string>(
    input.request?.trim() && !(input.kinds.length === 1 && input.kinds[0] === 'technique')
      ? [...input.kinds, 'formule', 'citation']
      : input.kinds,
  );
  const filtered = dedupe(data.cards, known).filter((c) => allowedKinds.has(c.kind));
  const tag =
    data.tag
      ?.toLowerCase()
      .replace(/[^\p{L}\p{N} -]/gu, '')
      .trim() || undefined;
  return { cards: filtered.slice(0, input.count), interpretation: data.interpretation, tag };
}

/** Complète uniquement les champs vides ; ne touche jamais à ce que l'utilisateur a écrit. */
export async function completeCard(card: Card): Promise<Card> {
  const { limits } = await getSettings();
  const fields = missingFields(card, limits);
  if (fields.length === 0) return { ...card, pendingCompletion: false };
  const { data } = await withAIPurpose('cards', 1, () =>
    askJSON(completeCardPrompt(card, fields, limits), completeSchemaFor(limits)),
  );
  const out: Card = { ...card };
  const want = new Set(fields);
  if (want.has('definition') && data.definition) out.definition = data.definition;
  if (want.has('context') && data.context) out.context = data.context;
  if (want.has('examples') && data.examples?.length) out.examples = data.examples;
  if (want.has('functions') && data.functions?.length) out.functions = data.functions;
  if (want.has('author') && data.author) out.author = data.author;
  if (want.has('work') && data.work) out.work = data.work;
  if (want.has('anecdote') && data.anecdote) out.anecdote = data.anecdote;
  if (want.has('synonyms') && data.synonyms?.length) out.synonyms = data.synonyms;
  if (want.has('reflex') && data.reflex) out.reflex = data.reflex;
  if (want.has('distractors') && (data.distractors?.length ?? 0) >= 3)
    out.distractors = data.distractors!.slice(0, 3);
  if (want.has('termDistractors') && (data.termDistractors?.length ?? 0) >= 3)
    out.termDistractors = data.termDistractors!.slice(0, 3);
  if (data.note) out.note = data.note;
  out.pendingCompletion = !out.definition;
  if (card.source === 'manuel') out.source = 'manuel-ia';
  if (out.distractors.length >= 3 && (out.termDistractors?.length ?? 0) >= 3) out.kitPlays = 0;
  return out;
}

/** Relecture d'une fiche saisie à la main : orthographe du terme, retouches minimales, champs vides remplis. */
export async function improveCard(card: Card): Promise<ImproveResponse> {
  const { limits } = await getSettings();
  const { data } = await withAIPurpose('cards', 1, () =>
    askJSON(improveCardPrompt(card, limits), improveSchemaFor(limits)),
  );
  return data;
}

/** Fiches pour un lot de termes (import). Une fiche par entrée, dans l'ordre. */
export async function cardsFromTerms(
  terms: string[],
  kind?: CardKind,
  onText?: (soFar: string) => void,
): Promise<TermItem[]> {
  const { limits } = await getSettings();
  const { data } = await withAIPurpose('cards', terms.length, () =>
    askJSON(
      { ...cardsFromTermsPrompt({ terms, kind, limits }), onText },
      termsBatchSchemaFor(limits, terms.length),
    ),
  );
  return data.cards;
}

export const KIT_BATCH = 10;

/** Kits d'exercices pour un lot de cartes (≤ 10) en UN seul appel. */
export async function fetchKits(cards: Card[], renew = false): Promise<KitItem[]> {
  if (!cards.length) return [];
  const { limits } = await getSettings();
  const { data } = await askJSON(
    kitBatchPrompt(cards, limits, renew),
    kitBatchSchemaFor(
      limits,
      cards.map((c) => c.id),
    ),
  );
  return data.kits;
}

/** Applique un kit à une carte : pièges remplacés, exemple ajouté si nécessaire. */
export function applyKit(card: Card, kit: KitItem): Card {
  const examples =
    kit.example && !card.examples.some((e) => e.toLowerCase().includes(card.term.toLowerCase()))
      ? [...card.examples, kit.example]
      : card.examples;
  return {
    ...card,
    distractors: kit.distractors,
    termDistractors: kit.termDistractors,
    examples,
    kitPlays: 0,
  };
}

/** Rangement thématique : renvoie, pour chaque carte, le nom du dossier (existant ou nouveau). */
export async function sortIntoFolders(
  cards: { id: string; term: string; definition: string }[],
  folders: string[],
  onText?: (soFar: string) => void,
): Promise<{ id: string; folder: string }[]> {
  if (!cards.length) return [];
  const { data } = await askJSON(
    { ...sortFoldersPrompt(cards, folders), onText },
    sortSchemaFor(cards.map((c) => c.id)),
  );
  return data.assignments;
}

/** Exercice « Utilise-le » : correction de la phrase de l'utilisateur. */
export async function checkUseIt(card: Card, sentence: string): Promise<UseItResult> {
  const { data } = await withAIPurpose('useit', 1, () =>
    askJSON(exerciseItPrompt(card, sentence), useItSchema),
  );
  return data;
}
