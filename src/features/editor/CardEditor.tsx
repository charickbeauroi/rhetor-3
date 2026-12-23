import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Check, Info, Plus, Trash2, Wand2 } from 'lucide-react';
import { useEffect, useId, useState, type ReactNode } from 'react';
import type { Level, Limits } from '@/db/types';
import { Segmented } from '@/components/Segmented';
import {
  FUNCTION_LABEL,
  FUNCTIONS,
  KIND_LABEL,
  KINDS,
  LEVEL_LABEL,
  LEVELS,
  UNKNOWN_AUTHOR,
} from '@/lib/text';
import { AIButton } from '@/components/AIButton';
import { AIErrorPanel } from '@/components/AIErrorPanel';
import { spring } from '@/app/hooks';
import { list, type FormField } from './cardForm';
import type { CardEditorState } from './useCardEditor';

/** Caractères restants : discret, ambre sous 10 %, rouge en cas de dépassement. */
export function Remaining({ n, max, noun }: { n: number; max: number; noun?: [string, string] }) {
  const left = max - n;
  const cls = left < 0 ? 'text-danger' : left <= max * 0.1 ? 'text-amber-500' : 'text-muted/70';
  const [one, many] = noun ?? ['caractère', 'caractères'];
  const word = (k: number) => (Math.abs(k) > 1 ? many : one);
  return (
    <span
      className={`ml-auto shrink-0 text-[12px] font-normal tabular-nums ${cls}`}
      aria-live="polite"
    >
      {left >= 0
        ? `${left} ${word(left)} ${left > 1 ? 'restants' : 'restant'}`
        : `${-left} ${word(left)} en trop`}
    </span>
  );
}

function Label({
  htmlFor,
  children,
  count,
}: {
  htmlFor?: string;
  children: ReactNode;
  count?: ReactNode;
}) {
  return (
    <label className="label flex items-center gap-2" htmlFor={htmlFor}>
      <span>{children}</span>
      {count}
    </label>
  );
}

/** Champs d'une carte, avec compteurs de caractères restants. */
export function CardFields({ ed, limits }: { ed: CardEditorState; limits: Limits }) {
  const { form, set, aiMarks } = ed;
  const uid = useId();
  const id = (k: string) => `${uid}-${k}`;
  const mark = (k: FormField) =>
    aiMarks.has(k) ? (
      <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
        IA
      </span>
    ) : null;

  const tech = form.kind === 'technique';
  return (
    <div className="space-y-5">
      <div>
        <Label htmlFor={id('term')} count={<Remaining n={form.term.length} max={limits.term} />}>
          {tech ? 'Situation *' : 'Phrase à retenir *'} {mark('term')}
        </Label>
        <textarea
          id={id('term')}
          rows={2}
          className="input term-font py-3 text-[19px] leading-snug"
          value={form.term}
          onChange={(e) => set('term', e.target.value)}
          placeholder={
            tech
              ? 'ex. On me pique, Parler à l’improviste, Un mot m’échappe'
              : 'ex. « Le cœur a ses raisons que la raison ne connaît point. », en dépit de, une phrase entendue…'
          }
          autoComplete="off"
          maxLength={limits.term}
          required
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <span className="label">Type {mark('kind')}</span>
          <Segmented
            label="Type"
            value={form.kind}
            onChange={(v) => set('kind', v)}
            options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
          />
        </div>
        <div>
          <span className="label">Ton</span>
          <select
            className="input"
            aria-label="Ton"
            value={form.level}
            onChange={(e) => set('level', e.target.value as Level)}
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABEL[l]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="card-surface space-y-4 p-5">
        <div>
          <Label
            htmlFor={id('def')}
            count={<Remaining n={form.definition.length} max={limits.definition} />}
          >
            {tech ? 'Clé' : 'Sens'} {mark('definition')}
          </Label>
          <textarea
            id={id('def')}
            rows={3}
            className="input py-3 leading-relaxed"
            value={form.definition}
            onChange={(e) => set('definition', e.target.value)}
            placeholder={
              tech ? 'ex. Avis, raison, exemple' : 'Ce que la phrase veut dire, simplement.'
            }
            maxLength={limits.definition}
          />
        </div>
        <div>
          <Label
            htmlFor={id('ctx')}
            count={<Remaining n={form.context.length} max={limits.definition} />}
          >
            Contexte d’emploi {mark('context')}
          </Label>
          <textarea
            id={id('ctx')}
            rows={2}
            className="input py-3 leading-relaxed"
            value={form.context}
            onChange={(e) => set('context', e.target.value)}
            placeholder="Quand et dans quel discours l’utiliser."
            maxLength={limits.definition}
          />
        </div>
        <div>
          <span className="label flex items-center gap-2">
            <span>Exemples {mark('examples')}</span>
            <span className="ml-auto text-[12px] font-normal text-muted/70">
              {limits.examplesCount + (tech ? 1 : 0)} au plus
            </span>
          </span>
          <div className="space-y-2">
            {form.examples.map((ex, i) => {
              const left = limits.example - ex.length;
              return (
                <div key={i} className="flex gap-2">
                  <div className="relative flex-1">
                    <input
                      className="input pr-14"
                      aria-label={`Exemple ${i + 1}, ${left} caractères restants`}
                      value={ex}
                      onChange={(e) =>
                        set(
                          'examples',
                          form.examples.map((x, j) => (j === i ? e.target.value : x)),
                        )
                      }
                      placeholder="La phrase employée dans un discours"
                      maxLength={limits.example}
                    />
                    <span
                      className={`pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[12px] tabular-nums ${
                        left < 0
                          ? 'text-danger'
                          : left <= limits.example * 0.1
                            ? 'text-amber-500'
                            : 'text-muted/60'
                      }`}
                      aria-hidden
                    >
                      {left}
                    </span>
                  </div>
                  {form.examples.length > 1 && (
                    <button
                      type="button"
                      className="btn-icon shrink-0"
                      aria-label="Retirer l’exemple"
                      onClick={() =>
                        set(
                          'examples',
                          form.examples.filter((_, j) => j !== i),
                        )
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  )}
                </div>
              );
            })}
            {form.examples.length < limits.examplesCount + (tech ? 1 : 0) && (
              <button
                type="button"
                className="btn-ghost min-h-[36px] px-2 text-[14px] text-accent"
                onClick={() => set('examples', [...form.examples, ''])}
              >
                <Plus size={16} /> Ajouter un exemple
              </button>
            )}
          </div>
        </div>
        <div>
          <span className="label">Moments du discours {mark('functions')}</span>
          <div className="flex flex-wrap gap-2">
            {FUNCTIONS.map((f) => {
              const on = form.functions.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  aria-pressed={on}
                  className={`chip ${on ? 'chip-on' : ''}`}
                  onClick={() =>
                    set(
                      'functions',
                      on ? form.functions.filter((x) => x !== f) : [...form.functions, f],
                    )
                  }
                >
                  {FUNCTION_LABEL[f]}
                </button>
              );
            })}
          </div>
        </div>
        {form.kind === 'citation' && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor={id('author')}>
                Auteur {mark('author')}
              </label>
              <input
                id={id('author')}
                className="input"
                value={form.author}
                onChange={(e) => set('author', e.target.value)}
                placeholder={`ex. Victor Hugo, ou « ${UNKNOWN_AUTHOR} »`}
                maxLength={60}
              />
            </div>
            <div>
              <label className="label" htmlFor={id('work')}>
                Œuvre ou source {mark('work')}
              </label>
              <input
                id={id('work')}
                className="input"
                value={form.work}
                onChange={(e) => set('work', e.target.value)}
                placeholder="ex. Les Misérables (1862)"
                maxLength={80}
              />
            </div>
          </div>
        )}
        {tech && (
          <div>
            <label className="label" htmlFor={id('reflex')}>
              Réflexe (un verbe) {mark('reflex')}
            </label>
            <input
              id={id('reflex')}
              className="input term-font text-[17px]"
              value={form.reflex}
              onChange={(e) => set('reflex', e.target.value)}
              placeholder="ex. Structurer, Retourner, Cadrer"
              maxLength={40}
            />
          </div>
        )}
        <div className={tech ? 'hidden' : ''}>
          <Label
            htmlFor={id('anec')}
            count={<Remaining n={form.anecdote.length} max={limits.definition * 2} />}
          >
            Anecdote {mark('anecdote')}
          </Label>
          <textarea
            id={id('anec')}
            rows={2}
            className="input py-3 leading-relaxed"
            value={form.anecdote}
            onChange={(e) => set('anecdote', e.target.value)}
            placeholder="Facultatif : un fait célèbre où cette phrase a été employée."
            maxLength={limits.definition * 2}
          />
        </div>
        {limits.synonymsCount > 0 && (
          <div>
            <Label
              htmlFor={id('syn')}
              count={
                <Remaining
                  n={list(form.synonyms).length}
                  max={limits.synonymsCount}
                  noun={['variante', 'variantes']}
                />
              }
            >
              Variantes {mark('synonyms')}
            </Label>
            <input
              id={id('syn')}
              className="input"
              value={form.synonyms}
              onChange={(e) => set('synonyms', e.target.value)}
              placeholder="séparés par des virgules"
            />
          </div>
        )}
        <div>
          <label className="label" htmlFor={id('tags')}>
            Tags
          </label>
          <input
            id={id('tags')}
            className="input"
            value={form.tags}
            onChange={(e) => set('tags', e.target.value)}
            placeholder="ex. lecture, travail"
          />
        </div>
      </div>
    </div>
  );
}

/** Boutons IA : compléter les champs vides, ou faire relire et améliorer la fiche. */
export function AIActions({ ed }: { ed: CardEditorState }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <AIButton
        className="btn-soft"
        onClick={ed.complete}
        loading={ed.loading === 'complete'}
        disabled={!!ed.loading}
      >
        Compléter les vides
      </AIButton>
      <AIButton
        className="btn-soft"
        onClick={ed.improve}
        loading={ed.loading === 'improve'}
        disabled={!!ed.loading}
      >
        Améliorer avec l’IA
      </AIButton>
    </div>
  );
}

/** Note de l'IA et erreurs. */
export function EditorNotes({ ed }: { ed: CardEditorState }) {
  return (
    <>
      {ed.note && (
        <div className="flex gap-2 rounded-2xl bg-accent-soft/60 px-4 py-3 text-[14px]">
          <Info size={17} className="mt-0.5 shrink-0 text-accent" />
          <span>{ed.note}</span>
        </div>
      )}
      <AIErrorPanel error={ed.error} />
    </>
  );
}

/** Suggestions de l'IA, champ par champ : l'utilisateur garde la main. */
export function SuggestionPanel({ ed }: { ed: CardEditorState }) {
  const s = ed.suggestion;
  const [accepted, setAccepted] = useState<Set<FormField>>(new Set());
  useEffect(() => {
    setAccepted(new Set(s?.items.map((i) => i.field) ?? []));
  }, [s]);

  return (
    <AnimatePresence>
      {s && (s.unknown || s.items.length > 0) && (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={spring}
          className="rounded-3xl border border-accent/30 bg-surface p-5 shadow-float"
          aria-label="Suggestions de l’IA"
        >
          {s.unknown ? (
            <div className="flex gap-3">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-500" />
              <div className="flex-1">
                <div className="text-[15px] font-semibold">Phrase non reconnue</div>
                <p className="mt-1 text-[14px] text-muted">
                  {s.note ?? 'L’IA ne reconnaît pas cette phrase. Vérifie-la et réessaie.'}
                </p>
                <button
                  className="btn-ghost mt-3 min-h-[36px] px-3 text-[14px]"
                  onClick={ed.dismissSuggestion}
                >
                  Fermer
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <Wand2 size={18} className="text-accent" />
                <h3 className="text-[16px] font-semibold">Suggestions de l’IA</h3>
              </div>
              {s.note && <p className="mt-1 text-[14px] text-muted">{s.note}</p>}
              <ul className="mt-4 space-y-2">
                {s.items.map((it) => {
                  const on = accepted.has(it.field);
                  return (
                    <li key={it.field}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() =>
                          setAccepted((a) => {
                            const n = new Set(a);
                            if (n.has(it.field)) n.delete(it.field);
                            else n.add(it.field);
                            return n;
                          })
                        }
                        className={`flex w-full gap-3 rounded-2xl p-3 text-left transition ${on ? 'bg-accent-soft/50' : 'bg-ink/[0.03] opacity-70'}`}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface'}`}
                        >
                          {on && <Check size={13} strokeWidth={3} />}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
                            {it.label}
                            {it.field === 'term' && (
                              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 normal-case tracking-normal text-amber-600 dark:text-amber-300">
                                orthographe
                              </span>
                            )}
                            {!it.before && (
                              <span className="normal-case tracking-normal text-accent">ajout</span>
                            )}
                          </span>
                          {it.before && (
                            <span className="mt-1 block whitespace-pre-line text-[14px] text-muted line-through decoration-muted/50">
                              {it.before}
                            </span>
                          )}
                          <span
                            className={`mt-0.5 block whitespace-pre-line text-[14.5px] ${it.field === 'term' ? 'term-font text-[18px] text-term' : 'text-ink'}`}
                          >
                            {it.after}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="btn-ghost flex-1 bg-ink/5"
                  onClick={ed.dismissSuggestion}
                >
                  Ignorer
                </button>
                <button
                  type="button"
                  className="btn-primary flex-1"
                  onClick={() => ed.applySuggestion(accepted)}
                  disabled={!accepted.size}
                >
                  Appliquer ({accepted.size})
                </button>
              </div>
            </>
          )}
        </motion.section>
      )}
    </AnimatePresence>
  );
}
