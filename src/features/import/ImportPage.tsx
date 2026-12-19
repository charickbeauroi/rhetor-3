import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Copy,
  Eye,
  ListPlus,
  Pencil,
  RotateCw,
  SpellCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ExcelImport } from './ExcelImport';
import { db } from '@/db/db';
import { Card3D, KindBadge } from '@/components/Card3D';
import { Sheet } from '@/components/Sheet';
import { AIButton } from '@/components/AIButton';
import { AIErrorPanel } from '@/components/AIErrorPanel';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { spring, useSettings } from '@/app/hooks';
import { normalizeTerm } from '@/lib/normalize';
import { plural } from '@/lib/text';
import { haptic } from '@/lib/haptics';
import { applyForm, lengthProblems, toForm } from '@/features/editor/cardForm';
import { useCardEditor } from '@/features/editor/useCardEditor';
import { AIActions, CardFields, EditorNotes, SuggestionPanel } from '@/features/editor/CardEditor';
import { MAX_IMPORT, parseTerms } from './parse';
import { useImport, type Draft } from './importStore';
import { AddHeader } from '@/features/add/AddTabs';

const EXAMPLE = `éphémère
tirer les marons du feu
à brûle-pourpoint
sérendipité`;

function InputStep() {
  const start = useImport((s) => s.start);
  const [text, setText] = useState('');
  const [tag, setTag] = useState('');
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const terms = useMemo(() => parseTerms(text), [text]);
  const known = useMemo(() => new Set((cards ?? []).map((c) => normalizeTerm(c.term))), [cards]);
  const already = terms.filter((t) => known.has(normalizeTerm(t)));
  const todo = terms.filter((t) => !known.has(normalizeTerm(t))).slice(0, MAX_IMPORT);
  const over = terms.length - already.length > MAX_IMPORT;

  const go = () => {
    if (!todo.length) return toast('Aucune nouvelle phrase à préparer.');
    start(todo, {
      tag: tag.trim().replace(/^#/, '') || undefined,
    });
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div>
        <label className="label flex items-center" htmlFor="list">
          Tes citations et formules, une par ligne
          <span className="ml-auto font-normal text-muted/70">
            {plural(terms.length, 'entrée')}
          </span>
        </label>
        <textarea
          id="list"
          rows={12}
          className="input py-3 font-[inherit] leading-relaxed"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={EXAMPLE}
          spellCheck={false}
        />
        <p className="mt-2 text-[13px] text-muted">
          Pas besoin d’être parfait : l’IA corrige l’orthographe et retrouve la forme exacte des
          expressions.
        </p>
      </div>
      <aside className="space-y-5">
        <div>
          <label className="label" htmlFor="itag">
            Tag pour toute la liste (facultatif)
          </label>
          <input
            id="itag"
            className="input"
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="ex. roman en cours"
          />
        </div>
        <div className="space-y-1.5 rounded-2xl bg-ink/[0.03] p-4 text-[14px]" aria-live="polite">
          <div className="flex justify-between">
            <span className="text-muted">À préparer</span>
            <b className="tabular-nums">{todo.length}</b>
          </div>
          {already.length > 0 && (
            <div className="flex justify-between text-muted">
              <span>Déjà dans la collection</span>
              <span className="tabular-nums">{already.length}</span>
            </div>
          )}
          {over && (
            <p className="pt-1 text-[13px] text-amber-600 dark:text-amber-300">
              Maximum {MAX_IMPORT} par import : les suivants seront ignorés.
            </p>
          )}
        </div>
        <AIButton className="btn-primary w-full" onClick={go} disabled={!todo.length}>
          Préparer {todo.length ? plural(todo.length, 'carte') : 'les cartes'}
        </AIButton>
      </aside>
    </div>
  );
}

function Progress() {
  const { total, done, streamed, drafts, cancel, cancelRequested } = useImport();
  const got = Math.min(total, done + streamed);
  const pct = total ? Math.round(3 + (got / total) * 95) : 0;
  return (
    <div className="card-surface p-5" role="status">
      <div className="flex items-center justify-between text-[14px]">
        <span className="font-medium">
          {cancelRequested ? 'Arrêt après ce lot…' : 'L’IA prépare tes cartes…'}
        </span>
        <span className="tabular-nums text-muted">
          {pct} % · {got} / {total}
        </span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink/10">
        <motion.div
          className="h-full rounded-full bg-accent"
          animate={{ width: `${Math.max(4, pct)}%` }}
          transition={spring}
        />
      </div>
      <div className="mt-3 flex items-center justify-between text-[13px] text-muted">
        <span>
          {drafts.length
            ? `${plural(drafts.length, 'carte prête', 'cartes prêtes')} : tu peux déjà les vérifier.`
            : 'Par lots de 5 termes.'}
        </span>
        {!cancelRequested && (
          <button className="btn-ghost min-h-[32px] px-2 text-[13px]" onClick={cancel}>
            Arrêter
          </button>
        )}
      </div>
    </div>
  );
}

function DraftEditor({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const { limits } = useSettings();
  const update = useImport((s) => s.update);
  const ed = useCardEditor(draft.card);
  const validate = async () => {
    if (!ed.form.term.trim()) return toast('La phrase est obligatoire.', { tone: 'erreur' });
    const over = lengthProblems(ed.form, limits);
    if (over) return toast(over, { tone: 'erreur', duration: 5000 });
    await update(draft.id, applyForm(ed.base, ed.form), ed.note);
    haptic(8);
    onClose();
  };
  return (
    <Sheet
      open
      onClose={onClose}
      title="Modifier la carte"
      wide
      footer={
        <div className="flex gap-3">
          <button className="btn-ghost flex-1 bg-ink/5" onClick={onClose}>
            Annuler
          </button>
          <button className="btn-primary flex-1" onClick={validate}>
            <Check size={18} /> Valider
          </button>
        </div>
      }
    >
      {draft.input !== ed.form.term && (
        <p className="mb-4 text-[13px] text-muted">
          Tu avais écrit : <span className="text-ink">« {draft.input} »</span>
        </p>
      )}
      <div className="space-y-5">
        <CardFields ed={ed} limits={limits} />
        <EditorNotes ed={ed} />
        <SuggestionPanel ed={ed} />
        <AIActions ed={ed} />
      </div>
    </Sheet>
  );
}

function DraftRow({
  d,
  index,
  onPreview,
  onEdit,
}: {
  d: Draft;
  index: number;
  onPreview: () => void;
  onEdit: () => void;
}) {
  const { remove, restore, save } = useImport();
  const { limits } = useSettings();
  const problem = d.unknown && !d.card.definition ? null : lengthProblems(toForm(d.card), limits);
  const del = () => {
    const removed = remove(d.id);
    haptic(4);
    if (removed)
      toast(`« ${removed.card.term} » retirée`, {
        action: { label: 'Annuler', run: () => restore(removed, index) },
      });
  };
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -40 }}
      transition={spring}
      className="card-surface p-5"
    >
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge kind={d.card.kind} />
        {d.corrected && (
          <span
            className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2.5 py-1 text-[12px] text-amber-700 dark:text-amber-300"
            title="Orthographe corrigée par l’IA"
          >
            <SpellCheck size={13} /> corrigé de « {d.input} »
          </span>
        )}
        {d.duplicate && (
          <span className="inline-flex items-center gap-1 rounded-full bg-ink/5 px-2.5 py-1 text-[12px] text-muted">
            <Copy size={12} /> déjà dans la collection
          </span>
        )}
      </div>
      <div className="term-font mt-2 text-[22px] font-medium leading-tight text-term">
        {d.card.term}
      </div>
      {d.unknown && !d.card.definition ? (
        <p className="mt-2 flex gap-2 text-[14px] text-amber-700 dark:text-amber-300">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          {d.card.note ??
            'Phrase non reconnue. Corrige-la puis utilise « Améliorer avec l’IA », ou supprime-la.'}
        </p>
      ) : (
        <>
          <p className="mt-1.5 line-clamp-2 text-[15px] leading-relaxed text-definition">
            {d.card.definition}
          </p>
          {d.card.note && !d.corrected && (
            <p className="mt-1.5 text-[13px] text-meta">{d.card.note}</p>
          )}
        </>
      )}
      {problem && (
        <p className="mt-2 flex items-center gap-1.5 text-[13px] text-danger">
          <AlertTriangle size={14} /> {problem}
        </p>
      )}
      <div className="mt-4 flex items-center gap-1 border-t border-line/70 pt-3">
        <button
          className="btn-ghost min-h-[40px] px-3 text-[14px]"
          onClick={onPreview}
          aria-label={`Aperçu de ${d.card.term}`}
          disabled={!d.card.definition}
        >
          <Eye size={17} /> <span className="hidden sm:inline">Aperçu</span>
        </button>
        <button
          className="btn-ghost min-h-[40px] px-3 text-[14px]"
          onClick={onEdit}
          aria-label={`Modifier ${d.card.term}`}
        >
          <Pencil size={17} /> <span className="hidden sm:inline">Modifier</span>
        </button>
        <button
          className="btn-ghost min-h-[40px] px-3 text-[14px] text-danger"
          onClick={del}
          aria-label={`Supprimer ${d.card.term}`}
        >
          <Trash2 size={17} /> <span className="hidden sm:inline">Supprimer</span>
        </button>
        <button
          className="btn-soft ml-auto min-h-[40px] px-4 text-[14px]"
          onClick={async () => {
            if (await save(d.id)) {
              haptic([6, 30, 6]);
              toast(`« ${d.card.term} » enregistrée`, { tone: 'succes' });
            }
          }}
          disabled={!!problem || (d.unknown && !d.card.definition)}
        >
          <Check size={17} /> Enregistrer
        </button>
      </div>
    </motion.li>
  );
}

function Review() {
  const { drafts, failed, error, phase, saveAll, clear, retryFailed } = useImport();
  const [preview, setPreview] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<Draft | null>(null);
  const [flipped, setFlipped] = useState(true);
  const corrected = drafts.filter((d) => d.corrected).length;
  const unknown = drafts.filter((d) => d.unknown && !d.card.definition).length;
  const dups = drafts.filter((d) => d.duplicate).length;

  const doSaveAll = async () => {
    const r = await saveAll();
    if (r.saved)
      toast(
        `${plural(r.saved, 'carte enregistrée', 'cartes enregistrées')}${r.skipped ? ` · ${r.skipped} à revoir` : ''}`,
        { tone: 'succes' },
      );
    else if (r.skipped)
      toast(`${plural(r.skipped, 'carte', 'cartes')} à revoir avant d’enregistrer.`, {
        tone: 'erreur',
      });
  };
  const doClear = async () => {
    if (
      drafts.length &&
      !(await confirmDialog({
        title: 'Abandonner ces cartes ?',
        message:
          `${plural(drafts.length, 'carte non enregistrée', 'cartes non enregistrées')} sera perdue.`.replace(
            'sera',
            drafts.length > 1 ? 'seront' : 'sera',
          ),
        confirmLabel: 'Abandonner',
        danger: true,
      }))
    )
      return;
    clear();
  };

  return (
    <div>
      {drafts.length > 0 && (
        <div className="mb-4 space-y-3">
          <div className="text-[14px] text-muted" aria-live="polite">
            <b className="text-ink">
              {plural(drafts.length, 'carte à vérifier', 'cartes à vérifier')}
            </b>
            {corrected > 0 && ` · ${plural(corrected, 'correction', 'corrections')}`}
            {unknown > 0 && ` · ${unknown} non reconnu${unknown > 1 ? 's' : ''}`}
            {dups > 0 && ` · ${plural(dups, 'doublon')}`}
          </div>
          <div className="flex gap-2">
            {phase !== 'running' && (
              <button
                className="btn-ghost min-h-[44px] flex-1 bg-ink/5 px-3 text-[14px] sm:flex-none"
                onClick={doClear}
              >
                <X size={16} /> Tout abandonner
              </button>
            )}
            <button
              className="btn-primary min-h-[44px] flex-1 px-4 text-[14px] sm:flex-none"
              onClick={doSaveAll}
              disabled={phase === 'running'}
            >
              <CheckCheck size={17} /> Tout enregistrer
            </button>
          </div>
        </div>
      )}
      {(dups > 0 || unknown > 0) && drafts.length > 0 && (
        <p className="mb-4 text-[13px] text-muted">
          « Tout enregistrer » laisse de côté les doublons et les cartes à corriger.
        </p>
      )}

      {failed.length > 0 && phase !== 'running' && (
        <div className="mb-5 rounded-2xl bg-danger/5 p-4">
          <div className="flex items-center gap-3 text-[14px]">
            <AlertTriangle size={18} className="shrink-0 text-danger" />
            <span className="flex-1">
              {plural(failed.length, 'phrase non traitée', 'phrases non traitées')} :{' '}
              {failed.slice(0, 6).join(', ')}
              {failed.length > 6 ? '…' : ''}
            </span>
            <AIButton className="btn-soft min-h-[36px] px-3 text-[13px]" onClick={retryFailed}>
              <RotateCw size={15} /> Réessayer
            </AIButton>
          </div>
          <div className="mt-3">
            <AIErrorPanel error={error} />
          </div>
        </div>
      )}

      <ul className="grid gap-3 lg:grid-cols-2">
        <AnimatePresence initial={false}>
          {drafts.map((d, i) => (
            <DraftRow
              key={d.id}
              d={d}
              index={i}
              onPreview={() => {
                setFlipped(true);
                setPreview(d);
              }}
              onEdit={() => setEditing(d)}
            />
          ))}
        </AnimatePresence>
      </ul>

      {phase === 'review' && drafts.length === 0 && failed.length === 0 && (
        <div className="py-12 text-center">
          <p className="text-[15px] text-muted">Tout est rangé.</p>
          <div className="mt-4 flex justify-center gap-3">
            <button className="btn-soft" onClick={clear}>
              <ListPlus size={17} /> Préparer une autre liste
            </button>
            <Link className="btn-primary" to="/collection">
              Voir la collection
            </Link>
          </div>
        </div>
      )}

      <Sheet open={!!preview} onClose={() => setPreview(null)} title="Aperçu">
        {preview && (
          <div className="mx-auto max-w-[320px] pb-2">
            <Card3D card={preview.card} flipped={flipped} onFlip={setFlipped} />
          </div>
        )}
      </Sheet>
      {editing && <DraftEditor key={editing.id} draft={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

/** « Ma liste » (dans Générer) : on écrit des phrases, l'IA prépare une carte pour chacun. */
export function ListImport() {
  const phase = useImport((s) => s.phase);
  const count = useImport((s) => s.drafts.length);

  useEffect(() => {
    if (!count && phase !== 'running') return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [count, phase]);

  return (
    <div>
      {phase === 'idle' && <InputStep />}
      {phase === 'running' && (
        <div className="mb-6">
          <Progress />
        </div>
      )}
      {phase !== 'idle' && <Review />}
    </div>
  );
}

/** Onglet Importer : coller le code CSV d'une IA, ou un fichier Excel. */
export function ImportPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('onglet') === 'excel' ? 'excel' : 'csv';

  return (
    <div>
      <AddHeader>
        {tab === 'excel'
          ? 'Importe un fichier Excel déjà rempli : pas besoin d’IA ni de connexion.'
          : 'Colle le code CSV préparé par une IA (ChatGPT, Gemini, Claude…) : tes cartes sont prêtes en un instant.'}
      </AddHeader>
      <div className="mb-6 inline-flex rounded-full bg-ink/[0.05] p-1" role="tablist">
        {(
          [
            ['csv', 'Code CSV'],
            ['excel', 'Fichier Excel'],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => setParams(k === 'excel' ? { onglet: 'excel' } : {}, { replace: true })}
            className={`min-h-[36px] rounded-full px-4 text-[14px] font-medium transition ${
              tab === k ? 'bg-surface text-ink shadow-soft' : 'text-muted'
            }`}
          >
            {l}
          </button>
        ))}
      </div>
      <ExcelImport key={tab} source={tab} />
    </div>
  );
}
