import { guessKind } from '@/lib/normalize';
import { countKey } from '@/components/AIProgress';
import { create } from 'zustand';
import { db } from '@/db/db';
import { newCard } from '@/db/defaults';
import { getSettings, saveCard } from '@/db/repo';
import type { Card, CardKind } from '@/db/types';
import { cardsFromTerms } from '@/ai/services';
import { AllProvidersFailed } from '@/ai/router';
import type { TermItem } from '@/ai/schemas';
import { normalizeTerm } from '@/lib/normalize';
import { uid } from '@/lib/id';
import { toast } from '@/app/toastStore';
import { lengthProblems, toForm } from '@/features/editor/cardForm';
import { chunk } from './parse';

const BATCH = 5;

export interface Draft {
  id: string;
  /** Ce que l'utilisateur avait écrit. */
  input: string;
  card: Card;
  corrected: boolean;
  unknown: boolean;
  /** Terme déjà présent dans la collection. */
  duplicate: boolean;
}

interface ImportState {
  phase: 'idle' | 'running' | 'review';
  total: number;
  done: number;
  /** Cartes du lot en cours déjà reçues (flux). */
  streamed: number;
  drafts: Draft[];
  failed: string[];
  error: unknown;
  cancelRequested: boolean;
  options: { kind?: CardKind; tag?: string };
  start(terms: string[], options: { kind?: CardKind; tag?: string }): Promise<void>;
  retryFailed(): Promise<void>;
  cancel(): void;
  update(id: string, card: Card, note?: string | null): Promise<void>;
  remove(id: string): Draft | undefined;
  restore(d: Draft, index: number): void;
  save(id: string): Promise<boolean>;
  saveAll(): Promise<{ saved: number; skipped: number }>;
  clear(): void;
}

const loose = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

async function knownTerms(): Promise<Set<string>> {
  return new Set((await db.cards.toArray()).map((c) => normalizeTerm(c.term)));
}

export function toDraft(
  item: TermItem,
  input: string,
  opts: ImportState['options'],
  known: Set<string>,
): Draft {
  const card = newCard({
    term: item.term || input,
    kind: item.kind ?? opts.kind ?? guessKind(item.term || input),
    level: item.level ?? 'courant',
    definition: item.unknown ? '' : (item.definition ?? ''),
    examples: item.unknown ? [] : (item.examples ?? []),
    context: item.context,
    functions: item.functions,
    author: item.author,
    work: item.work,
    anecdote: item.anecdote,
    synonyms: item.synonyms,
    termDistractors: item.termDistractors,
    distractors: item.distractors ?? [],
    tags: opts.tag ? [opts.tag] : [],
    source: 'manuel-ia',
    note: item.note,
  });
  return {
    id: uid(),
    input,
    card,
    // Toute différence autre que la casse ou les espaces (accents, traits d'union, lettres) est montrée.
    corrected: !item.unknown && loose(item.term) !== loose(input),
    unknown: !!item.unknown,
    duplicate: known.has(normalizeTerm(card.term)),
  };
}

/** Problème bloquant l'enregistrement d'un brouillon, ou null. */
export async function draftProblem(d: Draft): Promise<string | null> {
  if (d.unknown && !d.card.definition)
    return 'Terme non reconnu : corrige-le ou supprime la carte.';
  if (!d.card.definition) return 'Définition manquante.';
  const { limits } = await getSettings();
  return lengthProblems(toForm(d.card), limits);
}

export const useImport = create<ImportState>((set, get) => {
  const run = async (terms: string[]) => {
    const opts = get().options;
    const known = await knownTerms();
    const batches = chunk(terms, BATCH);
    for (let b = 0; b < batches.length; b++) {
      const batch = batches[b];
      if (get().cancelRequested) {
        set({ failed: [...get().failed, ...batches.slice(b).flat()] });
        break;
      }
      try {
        const base = get().done;
        const items = await cardsFromTerms(batch, opts.kind, (t) =>
          set({ streamed: Math.min(batch.length, countKey(t, '"termDistractors"')), done: base }),
        );
        const drafts = batch.map((input, i) => toDraft(items[i], input, opts, known));
        // Doublons à l'intérieur de l'import
        const inList = new Set(get().drafts.map((d) => normalizeTerm(d.card.term)));
        for (const d of drafts) {
          const n = normalizeTerm(d.card.term);
          if (inList.has(n)) d.duplicate = true;
          inList.add(n);
        }
        set({ drafts: [...get().drafts, ...drafts] });
      } catch (e) {
        set({ failed: [...get().failed, ...batch], error: e });
        if (e instanceof AllProvidersFailed) {
          set({ failed: [...get().failed, ...batches.slice(b + 1).flat()] });
          break;
        }
      } finally {
        set({ done: Math.min(get().total, get().done + batch.length), streamed: 0 });
      }
    }
    set({ phase: 'review', cancelRequested: false });
    const n = get().drafts.length;
    if (!location.pathname.startsWith('/generer') && n)
      toast(`${n} carte${n > 1 ? 's' : ''} prête${n > 1 ? 's' : ''} à vérifier`, {
        action: {
          label: 'Voir',
          run: () =>
            void import('@/app/router').then((m) => m.router.navigate('/generer?mode=liste')),
        },
        duration: 8000,
      });
  };

  return {
    phase: 'idle',
    total: 0,
    done: 0,
    streamed: 0,
    drafts: [],
    failed: [],
    error: null,
    cancelRequested: false,
    options: {},

    start: async (terms, options) => {
      if (get().phase === 'running') return;
      set({
        phase: 'running',
        total: terms.length,
        done: 0,
        failed: [],
        error: null,
        options,
        cancelRequested: false,
      });
      await run(terms);
    },

    retryFailed: async () => {
      const terms = get().failed;
      if (!terms.length || get().phase === 'running') return;
      set({
        phase: 'running',
        total: terms.length,
        done: 0,
        failed: [],
        error: null,
        cancelRequested: false,
      });
      await run(terms);
    },

    cancel: () => set({ cancelRequested: true }),

    update: async (id, card, note) => {
      const known = await knownTerms();
      const others = new Set(
        get()
          .drafts.filter((d) => d.id !== id)
          .map((d) => normalizeTerm(d.card.term)),
      );
      const n = normalizeTerm(card.term);
      set({
        drafts: get().drafts.map((d) =>
          d.id === id
            ? {
                ...d,
                card: { ...card, note: note ?? undefined },
                unknown: d.unknown && !card.definition,
                duplicate: known.has(n) || others.has(n),
                corrected: d.corrected && loose(d.input) !== loose(card.term),
              }
            : d,
        ),
      });
    },

    remove: (id) => {
      const d = get().drafts.find((x) => x.id === id);
      set({ drafts: get().drafts.filter((x) => x.id !== id) });
      return d;
    },

    restore: (d, index) => {
      const drafts = get().drafts.slice();
      drafts.splice(Math.min(index, drafts.length), 0, d);
      set({ drafts });
    },

    save: async (id) => {
      const d = get().drafts.find((x) => x.id === id);
      if (!d) return false;
      const problem = await draftProblem(d);
      if (problem) {
        toast(problem, { tone: 'erreur' });
        return false;
      }
      await saveCard({ ...d.card, pendingCompletion: false }, true);
      set({ drafts: get().drafts.filter((x) => x.id !== id) });
      return true;
    },

    saveAll: async () => {
      let saved = 0;
      let skipped = 0;
      for (const d of get().drafts.slice()) {
        if (d.duplicate || (await draftProblem(d))) {
          skipped++;
          continue;
        }
        await saveCard({ ...d.card, pendingCompletion: false }, true);
        set({ drafts: get().drafts.filter((x) => x.id !== d.id) });
        saved++;
      }
      return { saved, skipped };
    },

    clear: () => set({ phase: 'idle', drafts: [], failed: [], total: 0, done: 0, error: null }),
  };
});
