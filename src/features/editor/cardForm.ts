import type { Card, CardKind, Level, Limits, SpeechFunction } from '@/db/types';

/** État de formulaire d'une carte (listes saisies sous forme de texte). */
export interface CardForm {
  term: string;
  kind: CardKind;
  level: Level;
  pos: string;
  definition: string;
  examples: string[];
  context: string;
  author: string;
  work: string;
  anecdote: string;
  functions: SpeechFunction[];
  synonyms: string;
  tags: string;
  /** Technique : le réflexe en un mot. */
  reflex: string;
}

export type FormField = keyof CardForm;

export const list = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const emptyForm: CardForm = {
  term: '',
  kind: 'formule',
  level: 'courant',
  pos: '',
  definition: '',
  examples: ['', ''],
  context: '',
  author: '',
  work: '',
  anecdote: '',
  reflex: '',
  functions: [],
  synonyms: '',
  tags: '',
};

export const blankForm = (l: Limits): CardForm => ({
  ...emptyForm,
  examples: Array.from({ length: Math.min(2, l.examplesCount) }, () => ''),
});

export function toForm(c: Card): CardForm {
  return {
    term: c.term,
    kind: c.kind,
    level: c.level,
    pos: c.pos ?? '',
    definition: c.definition,
    examples: c.examples.length ? [...c.examples] : [''],
    context: c.context ?? '',
    author: c.author ?? '',
    work: c.work ?? '',
    anecdote: c.anecdote ?? '',
    reflex: c.reflex ?? '',
    functions: [...(c.functions ?? [])],
    synonyms: (c.synonyms ?? []).join(', '),
    tags: c.tags.join(', '),
  };
}

export function applyForm(base: Card, f: CardForm): Card {
  return {
    ...base,
    term: f.term.trim(),
    kind: f.kind,
    level: f.level,
    pos: f.pos.trim() || undefined,
    definition: f.definition.trim(),
    examples: f.examples.map((e) => e.trim()).filter(Boolean),
    context: f.context.trim() || undefined,
    author: f.kind === 'citation' ? f.author.trim() || undefined : undefined,
    work: f.kind === 'citation' ? f.work.trim() || undefined : undefined,
    anecdote: f.kind === 'technique' ? undefined : f.anecdote.trim() || undefined,
    reflex: f.kind === 'technique' ? f.reflex.trim() || undefined : undefined,
    functions: f.functions.length ? [...f.functions] : undefined,
    synonyms: list(f.synonyms),
    tags: list(f.tags),
  };
}

export function isEmptyField(f: CardForm, k: FormField): boolean {
  const v = f[k];
  return Array.isArray(v) ? !v.some((x) => x.trim()) : !String(v).trim();
}

/** Premier dépassement des règles de longueur, ou null. */
export function lengthProblems(f: CardForm, l: Limits): string | null {
  if (f.term.trim().length > l.term) return `La phrase dépasse ${l.term} caractères.`;
  if (f.definition.trim().length > l.definition)
    return `Le sens dépasse ${l.definition} caractères.`;
  const ex = f.examples.filter((e) => e.trim());
  const maxEx = l.examplesCount + (f.kind === 'technique' ? 1 : 0);
  if (ex.length > maxEx) return `${maxEx} exemple(s) au plus.`;
  if (ex.some((e) => e.trim().length > l.example))
    return `Un exemple dépasse ${l.example} caractères.`;
  if (list(f.synonyms).length > l.synonymsCount) return `${l.synonymsCount} variante(s) au plus.`;
  return null;
}
