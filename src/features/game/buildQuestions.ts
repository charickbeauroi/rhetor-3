import type { Card, GameContent, GameMode } from '@/db/types';
import { findTermSpan, normalizeTerm } from '@/lib/normalize';
import { shuffle } from '@/lib/shuffle';

export interface Question {
  card: Card;
  mode: GameMode;
  prompt: string;
  /** Pour le mode « phrase à trou » : la phrase avec le blanc. */
  blank?: { before: string; after: string };
  options: string[];
  answer: string;
  /** Pièges pris dans la collection (kit IA pas encore reçu). */
  provisional: boolean;
}

function uniqueAdd(target: string[], candidates: string[], n: number) {
  const seen = new Set(target.map(normalizeTerm));
  for (const c of candidates) {
    if (target.length >= n) break;
    const k = normalizeTerm(c);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    target.push(c);
  }
}

/** Candidats de secours pris dans la collection : même type d'abord, longueur proche, jamais un synonyme. */
function fallbackPool(card: Card, pool: Card[], pick: (c: Card) => string): string[] {
  const syn = new Set([card.term, ...(card.synonyms ?? [])].map(normalizeTerm));
  const target = pick(card).length;
  const others = pool.filter(
    (c) =>
      c.id !== card.id &&
      c.definition &&
      !syn.has(normalizeTerm(c.term)) &&
      !(c.synonyms ?? []).some((x) => syn.has(normalizeTerm(x))),
  );
  const score = (c: Card) =>
    (c.kind === card.kind ? 0 : 1) * 1000 + Math.abs(pick(c).length - target) + Math.random() * 15;
  return others.sort((a, b) => score(a) - score(b)).map(pick);
}

/** Construit une question 100 % hors ligne. Renvoie null si la carte n'est pas jouable. */
export function buildQuestion(card: Card, mode: GameMode, pool: Card[]): Question | null {
  if (!card.definition) return null;

  if (mode === 'terme-def') {
    const opts = [card.definition];
    uniqueAdd(opts, shuffle(card.distractors), 4);
    const provisional = opts.length < 4;
    uniqueAdd(
      opts,
      fallbackPool(card, pool, (c) => c.definition),
      4,
    );
    if (opts.length < 4) return null;
    return {
      card,
      mode,
      prompt: card.term,
      options: shuffle(opts),
      answer: card.definition,
      provisional,
    };
  }

  const termOpts = [card.term];
  uniqueAdd(termOpts, shuffle(card.termDistractors ?? []), 4);
  const provisional = termOpts.length < 4;
  uniqueAdd(
    termOpts,
    fallbackPool(card, pool, (c) => c.term),
    4,
  );
  if (termOpts.length < 4) return null;

  if (mode === 'def-terme') {
    return {
      card,
      mode,
      prompt: card.definition,
      options: shuffle(termOpts),
      answer: card.term,
      provisional,
    };
  }

  // Phrase à trou
  for (const ex of shuffle(card.examples)) {
    const span = findTermSpan(ex, card.term);
    if (!span) continue;
    return {
      card,
      mode,
      prompt: ex,
      blank: { before: ex.slice(0, span[0]), after: ex.slice(span[1]) },
      options: shuffle(termOpts),
      answer: card.term,
      provisional,
    };
  }
  return null;
}

const ALL_MODES: GameMode[] = ['def-terme', 'terme-def', 'trou'];

/** `mode` « melange » : chaque question prend un mode au hasard (avec repli si impossible). */
export function buildGame(
  cards: Card[],
  content: GameContent,
  mode: GameMode | 'melange',
  length: number,
): Question[] {
  const playable = cards.filter((c) => c.definition && !c.pendingCompletion);
  const subset = content === 'melange' ? playable : playable.filter((c) => c.kind === content);
  // Priorité aux cartes dues et aux points faibles, avec une part de hasard.
  const now = Date.now();
  const weighted = shuffle(subset).sort((a, b) => {
    const wa =
      (a.srs.dueAt <= now ? 2 : 0) + a.stats.wrong - a.stats.correct * 0.5 + Math.random() * 2;
    const wb =
      (b.srs.dueAt <= now ? 2 : 0) + b.stats.wrong - b.stats.correct * 0.5 + Math.random() * 2;
    return wb - wa;
  });
  const out: Question[] = [];
  for (const c of weighted) {
    if (out.length >= length) break;
    const modes = mode === 'melange' ? shuffle(ALL_MODES) : [mode];
    for (const m of modes) {
      const q = buildQuestion(c, m, playable);
      if (q) {
        out.push(q);
        break;
      }
    }
  }
  return shuffle(out);
}
