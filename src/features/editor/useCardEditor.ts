import { useCallback, useMemo, useState } from 'react';
import type { Card, SpeechFunction } from '@/db/types';
import { completeCard, improveCard } from '@/ai/services';
import { missingFields } from '@/ai/prompts/completeCard';
import { toast } from '@/app/toastStore';
import { haptic } from '@/lib/haptics';
import { FUNCTION_LABEL, KIND_LABEL } from '@/lib/text';
import { applyForm, isEmptyField, list, toForm, type CardForm, type FormField } from './cardForm';

export interface SuggestionItem {
  field: FormField;
  label: string;
  before: string;
  after: string;
  value: CardForm[FormField];
}

export interface Suggestion {
  unknown: boolean;
  items: SuggestionItem[];
  note?: string;
  distractors?: string[];
  termDistractors?: string[];
}

const LABELS: Partial<Record<FormField, string>> = {
  term: 'Phrase',
  kind: 'Type',
  definition: 'Sens',
  examples: 'Exemples',
  context: 'Contexte d’emploi',
  author: 'Auteur',
  work: 'Œuvre ou source',
  anecdote: 'Anecdote',
  functions: 'Moments du discours',
  synonyms: 'Variantes',
  reflex: 'Réflexe',
};

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Logique d'édition d'une carte, partagée par « Ajouter » et l'import en lot. */
export function useCardEditor(initial: Card, opts: { onFilled?: () => void } = {}) {
  const [base, setBase] = useState<Card>(initial);
  const [form, setForm] = useState<CardForm>(() => toForm(initial));
  const [aiMarks, setAiMarks] = useState<Set<FormField>>(new Set());
  const [note, setNote] = useState<string | null>(initial.note ?? null);
  const [loading, setLoading] = useState<'complete' | 'improve' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const { onFilled } = opts;

  const set = useCallback(<K extends FormField>(k: K, v: CardForm[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setAiMarks((s) => {
      if (!s.has(k) && !(k === 'term' && s.has('kind'))) return s;
      const n = new Set(s);
      n.delete(k);
      if (k === 'term') n.delete('kind');
      return n;
    });
  }, []);

  const reset = useCallback((card: Card, f?: CardForm) => {
    setBase(card);
    setForm(f ?? toForm(card));
    setAiMarks(new Set());
    setNote(card.note ?? null);
    setSuggestion(null);
    setError(null);
  }, []);

  const draft = useMemo(() => applyForm(base, form), [base, form]);

  /** Remplit uniquement les champs vides ; ne touche jamais à ce qui est saisi. */
  const complete = async () => {
    if (!form.term.trim()) return toast('Saisissez d’abord un terme.');
    setLoading('complete');
    setError(null);
    setSuggestion(null);
    try {
      const current = applyForm(base, form);
      const before = missingFields(current);
      const done = await completeCard(current);
      const patch: Partial<CardForm> = {};
      if (done.definition) patch.definition = done.definition;
      if (done.examples.length) patch.examples = [...done.examples];
      if (done.context) patch.context = done.context;
      if (done.author && form.kind === 'citation') patch.author = done.author;
      if (done.work && form.kind === 'citation') patch.work = done.work;
      if (done.anecdote) patch.anecdote = done.anecdote;
      if (done.functions?.length) patch.functions = [...done.functions];
      if (done.synonyms?.length) patch.synonyms = done.synonyms.join(', ');
      if (done.reflex && form.kind === 'technique') patch.reflex = done.reflex;
      const filled = new Set<FormField>(
        (Object.keys(patch) as FormField[]).filter((k) => isEmptyField(form, k)),
      );
      setForm((f) => {
        const n = { ...f };
        for (const k of Object.keys(patch) as FormField[])
          if (isEmptyField(f, k)) Object.assign(n, { [k]: patch[k] });
        return n;
      });
      setAiMarks(filled);
      setBase((b) => ({
        ...b,
        distractors: done.distractors,
        termDistractors: done.termDistractors,
        kitPlays: done.kitPlays,
        source: b.source === 'manuel' ? 'manuel-ia' : b.source,
        note: done.note,
      }));
      setNote(done.note ?? null);
      haptic(10);
      if (!before.length) toast('La fiche est déjà complète.');
      else if (!filled.size && done.distractors.length < 3)
        toast('L’IA n’a rien proposé. Réessayez ou complétez à la main.', { tone: 'erreur' });
      else onFilled?.();
    } catch (e) {
      setError(e);
    } finally {
      setLoading(null);
    }
  };

  /** Relecture complète : propose des corrections champ par champ, à accepter ou non. */
  const improve = async () => {
    if (!form.term.trim()) return toast('Saisissez d’abord un terme.');
    setLoading('improve');
    setError(null);
    setSuggestion(null);
    try {
      const r = await improveCard(applyForm(base, form));
      if (r.unknown) {
        setSuggestion({ unknown: true, items: [], note: r.note });
        return;
      }
      const next: Partial<CardForm> = {
        term: r.term,
        kind: r.kind ?? form.kind,
        definition: r.definition ?? '',
        examples: r.examples ?? [],
        context: r.context ?? '',
        author: (r.kind ?? form.kind) === 'citation' ? (r.author ?? '') : '',
        work: (r.kind ?? form.kind) === 'citation' ? (r.work ?? '') : '',
        anecdote: r.anecdote ?? '',
        functions: r.functions ?? [],
        synonyms: (r.synonyms ?? []).join(', '),
      };
      const items: SuggestionItem[] = [];
      for (const k of Object.keys(next) as FormField[]) {
        const after = next[k];
        if (after === undefined) continue;
        let a: string;
        let b: string;
        if (k === 'examples') {
          a = (after as string[]).map(norm).filter(Boolean).join('\n');
          b = form.examples.map(norm).filter(Boolean).join('\n');
        } else if (k === 'synonyms') {
          a = list(after as string).join(', ');
          b = list(form.synonyms).join(', ');
        } else if (k === 'functions') {
          a = (after as SpeechFunction[]).map((f) => FUNCTION_LABEL[f]).join(', ');
          b = form.functions.map((f) => FUNCTION_LABEL[f]).join(', ');
        } else if (k === 'kind') {
          a = KIND_LABEL[after as CardForm['kind']];
          b = KIND_LABEL[form.kind];
        } else {
          a = norm(after as string);
          b = norm(form[k] as string);
        }
        // Le terme : on ignore une simple différence de majuscule initiale.
        if (k === 'term' && a.toLowerCase() === b.toLowerCase()) continue;
        if (!a || a === b) continue;
        items.push({ field: k, label: LABELS[k] ?? k, before: b, after: a, value: after });
      }
      setSuggestion({
        unknown: false,
        items,
        note: r.note,
        distractors: r.distractors,
        termDistractors: r.termDistractors,
      });
      if (!items.length)
        toast('Rien à améliorer : la fiche est déjà correcte.', { tone: 'succes' });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(null);
    }
  };

  const applySuggestion = (accepted: Set<FormField>) => {
    if (!suggestion) return;
    setForm((f) => {
      const n = { ...f };
      for (const it of suggestion.items)
        if (accepted.has(it.field)) Object.assign(n, { [it.field]: it.value });
      return n;
    });
    setAiMarks(new Set(accepted));
    setBase((b) => ({
      ...b,
      distractors:
        (suggestion.distractors?.length ?? 0) >= 3 ? suggestion.distractors! : b.distractors,
      source: b.source === 'manuel' ? 'manuel-ia' : b.source,
    }));
    if (suggestion.note) setNote(suggestion.note);
    setSuggestion(null);
    haptic(10);
    if (accepted.size) onFilled?.();
  };

  return {
    base,
    setBase,
    form,
    set,
    reset,
    draft,
    aiMarks,
    note,
    setNote,
    loading,
    error,
    suggestion,
    complete,
    improve,
    applySuggestion,
    dismissSuggestion: () => setSuggestion(null),
  };
}

export type CardEditorState = ReturnType<typeof useCardEditor>;
