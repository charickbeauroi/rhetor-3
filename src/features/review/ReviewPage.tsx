import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  BookOpen,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { db } from '@/db/db';
import { bumpDaily } from '@/db/repo';
import type { Card, CardKind } from '@/db/types';
import { Card3D } from '@/components/Card3D';
import { CardStack, type SwipeDir } from '@/components/CardStack';
import { EmptyState } from '@/components/EmptyState';
import { shuffle } from '@/lib/shuffle';
import { KIND_CHOICE_LABEL, plural } from '@/lib/text';
import { haptic } from '@/lib/haptics';
import { spring } from '@/app/hooks';
import { POINTS } from '@/lib/score';

type KindChoice = CardKind | 'melange';
/** Valeur spéciale du filtre Dossiers : les cartes sans dossier. */
const UNSORTED = '__non-rangees__';
const MIN = 10;
const MAX = 50;

interface Filters {
  kind: KindChoice;
  tags: Set<string>;
  folders: Set<string>;
  imports: Set<string>;
}

function matches(c: Card, f: Filters) {
  if (f.kind !== 'melange' && c.kind !== f.kind) return false;
  if (f.tags.size && !c.tags.some((t) => f.tags.has(t))) return false;
  if (f.folders.size && !f.folders.has(c.folderId ?? UNSORTED)) return false;
  if (f.imports.size && !(c.importId && f.imports.has(c.importId))) return false;
  return true;
}

const toggle = (s: Set<string>, v: string) => {
  const n = new Set(s);
  if (n.has(v)) n.delete(v);
  else n.add(v);
  return n;
};

export function ReviewPage() {
  const [params, setParams] = useSearchParams();
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const folders = useLiveQuery(() => db.folders.orderBy('order').toArray(), []);
  const imports = useLiveQuery(() => db.imports.orderBy('number').toArray(), []);
  const [filters, setFilters] = useState<Filters>({
    kind: 'melange',
    tags: new Set(),
    folders: new Set(),
    imports: new Set(),
  });
  const [count, setCount] = useState(20);
  /** La série en cours (ordre figé) ; null = écran de choix. */
  const [series, setSeries] = useState<Card[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [exitDir, setExitDir] = useState<SwipeDir>('left');
  const [note, setNote] = useState<string | null>(null);
  const [seen, setSeen] = useState<Set<string>>(new Set());

  const live = useMemo(() => new Map((cards ?? []).map((c) => [c.id, c])), [cards]);
  const usable = useMemo(() => (cards ?? []).filter((c) => c.definition), [cards]);
  const tags = useMemo(
    () => [...new Set(usable.flatMap((c) => c.tags))].sort((a, b) => a.localeCompare(b, 'fr')),
    [usable],
  );
  const hasUnsorted = usable.some((c) => !c.folderId);
  const pool = useMemo(() => usable.filter((c) => matches(c, filters)), [usable, filters]);

  const begin = useCallback((list: Card[], message: string | null) => {
    setSeries(list);
    setIdx(0);
    setFlipped(false);
    setSeen(new Set());
    setNote(message);
  }, []);

  const start = () => {
    const n = Math.min(count, pool.length);
    begin(
      shuffle(pool).slice(0, n),
      pool.length < count
        ? `Seulement ${plural(pool.length, 'carte correspond', 'cartes correspondent')} : je les prends toutes.`
        : null,
    );
  };

  // Lancement direct depuis « Réviser les ratées » (?ids=…).
  useEffect(() => {
    const ids = params.get('ids');
    if (!ids || !cards || series) return;
    const set = new Set(ids.split(','));
    const list = usable.filter((c) => set.has(c.id));
    if (list.length) begin(shuffle(list), null);
    setParams({}, { replace: true });
  }, [params, cards, usable, series, begin, setParams]);

  // Une carte retournée pour la première fois compte comme révisée (objectif du jour).
  useEffect(() => {
    const c = series?.[idx];
    if (!flipped || !c || seen.has(c.id)) return;
    setSeen((s) => new Set(s).add(c.id));
    void bumpDaily('reviewed').then(() => bumpDaily('points', POINTS.reviewed));
  }, [flipped, series, idx, seen]);

  const next = useCallback(
    (dir: SwipeDir = 'left') => {
      if (!series) return;
      setExitDir(dir);
      setFlipped(false);
      haptic(6);
      setIdx((i) => Math.min(series.length, i + 1));
    },
    [series],
  );
  const prev = useCallback(() => {
    setFlipped(false);
    setIdx((i) => Math.max(0, i - 1));
  }, []);

  useEffect(() => {
    if (!series || idx >= series.length) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select, button')) return;
      if (e.key === ' ') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') next('left');
      else if (e.key === 'ArrowLeft') prev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [series, idx, next, prev]);

  if (cards && usable.length === 0)
    return (
      <EmptyState
        icon={<BookOpen size={28} />}
        title="Rien à réviser"
        text="Ajoute des cartes à ta collection pour commencer."
        action={
          <Link className="btn-primary" to="/generer">
            Générer des cartes
          </Link>
        }
      />
    );

  // Fin de série : on s'arrête et on propose de recommencer.
  if (series && idx >= series.length) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-md py-10 text-center"
      >
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Trophy size={28} />
        </div>
        <h1 className="section-title">Série terminée</h1>
        <p className="mt-2 text-[15px] text-muted">
          {plural(series.length, 'carte parcourue', 'cartes parcourues')}
          {seen.size ? ` · ${plural(seen.size, 'retournée', 'retournées')}` : ''}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button className="btn-soft" onClick={() => begin(series, null)}>
            <RotateCcw size={17} /> Recommencer au début
          </button>
          <button className="btn-primary" onClick={() => setSeries(null)}>
            <Shuffle size={17} /> Nouvelle série
          </button>
        </div>
      </motion.div>
    );
  }

  // Série en cours
  if (series) {
    const rest = series.slice(idx).map((c, i) => ({ c, k: `${idx + i}-${c.id}` }));
    return (
      <div className="flex flex-col items-center">
        <div className="mb-6 flex w-full max-w-[340px] items-center gap-3">
          <button
            className="btn-icon -ml-2"
            onClick={() => setSeries(null)}
            aria-label="Quitter la série"
          >
            <X size={18} />
          </button>
          <div
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
            aria-valuenow={idx + 1}
            aria-valuemax={series.length}
            aria-label="Progression"
          >
            <motion.div
              className="h-full rounded-full bg-accent"
              animate={{ width: `${((idx + 1) / series.length) * 100}%` }}
              transition={spring}
            />
          </div>
          <span className="text-[13px] tabular-nums text-muted" aria-live="polite">
            {idx + 1} / {series.length}
          </span>
        </div>
        {note && idx === 0 && <p className="mb-4 text-center text-[13px] text-muted">{note}</p>}
        <CardStack
          items={rest}
          getKey={(x) => x.k}
          exitDir={exitDir}
          onSwipe={(_, d) => next(d)}
          render={(x, isTop) => (
            <Card3D
              card={live.get(x.c.id) ?? x.c}
              flipped={isTop && flipped}
              onFlip={setFlipped}
              interactive={isTop}
              menu={isTop ? { card: x.c, savedId: x.c.id } : undefined}
            />
          )}
        />
        <div className="mt-8 flex w-full max-w-[340px] items-center justify-between">
          <button
            className="btn-ghost min-h-[44px] px-3 text-[14px]"
            onClick={prev}
            disabled={idx === 0}
          >
            <ChevronLeft size={17} /> Précédente
          </button>
          <button className="btn-soft min-h-[44px] px-4 text-[14px]" onClick={() => next('left')}>
            {idx + 1 === series.length ? 'Terminer' : 'Suivante'} <ChevronRight size={17} />
          </button>
        </div>
        <p className="mt-3 text-center text-[12px] text-muted/80">
          Touche pour retourner · glisse pour passer
          <span className="hidden lg:inline"> · Espace et flèches au clavier</span>
        </p>
      </div>
    );
  }

  // Choix de la série
  const folderOpts = [
    ...(folders ?? []).map((f) => ({ id: f.id, name: f.name, color: f.color })),
    ...(hasUnsorted ? [{ id: UNSORTED, name: 'Non rangées', color: '' }] : []),
  ];
  const n = Math.min(count, pool.length);
  return (
    <div className="max-w-2xl">
      <header className="mb-6">
        <h1 className="section-title">Réviser</h1>
        <p className="mt-1 text-[15px] text-muted">
          Choisis ce que tu veux revoir : les cartes sont tirées au hasard. Retourne-les, puis
          glisse pour passer à la suivante.
        </p>
      </header>

      <div className="space-y-6">
        <section>
          <span className="label">Types</span>
          <div className="flex flex-wrap gap-2">
            {(['melange', 'formule', 'citation', 'technique'] as const).map((k) => (
              <button
                key={k}
                className="chip"
                aria-pressed={filters.kind === k}
                onClick={() => setFilters((f) => ({ ...f, kind: k }))}
              >
                {KIND_CHOICE_LABEL[k]}
              </button>
            ))}
          </div>
        </section>

        {folderOpts.length > 0 && (
          <section>
            <span className="label flex items-center">
              Dossiers
              {filters.folders.size > 0 && (
                <button
                  className="ml-auto text-[13px] font-normal text-accent"
                  onClick={() => setFilters((f) => ({ ...f, folders: new Set() }))}
                >
                  Tous
                </button>
              )}
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                className="chip"
                aria-pressed={filters.folders.size === 0}
                onClick={() => setFilters((f) => ({ ...f, folders: new Set() }))}
              >
                Tout
              </button>
              {folderOpts.map((f) => (
                <button
                  key={f.id}
                  className="chip"
                  aria-pressed={filters.folders.has(f.id)}
                  onClick={() => setFilters((x) => ({ ...x, folders: toggle(x.folders, f.id) }))}
                >
                  {f.color && (
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: f.color }} />
                  )}
                  {f.name}
                </button>
              ))}
            </div>
          </section>
        )}

        {!!imports?.length && (
          <section>
            <span className="label">Imports</span>
            <div className="flex flex-wrap gap-2">
              <button
                className="chip"
                aria-pressed={filters.imports.size === 0}
                onClick={() => setFilters((f) => ({ ...f, imports: new Set() }))}
              >
                Tout
              </button>
              {imports.map((im) => (
                <button
                  key={im.id}
                  className="chip"
                  aria-pressed={filters.imports.has(im.id)}
                  onClick={() => setFilters((x) => ({ ...x, imports: toggle(x.imports, im.id) }))}
                >
                  <FileSpreadsheet size={14} /> {im.name}
                </button>
              ))}
            </div>
          </section>
        )}

        {tags.length > 0 && (
          <section>
            <span className="label">Étiquettes</span>
            <div className="flex flex-wrap gap-2">
              <button
                className="chip"
                aria-pressed={filters.tags.size === 0}
                onClick={() => setFilters((f) => ({ ...f, tags: new Set() }))}
              >
                Tout
              </button>
              {tags.map((t) => (
                <button
                  key={t}
                  className="chip"
                  aria-pressed={filters.tags.has(t)}
                  onClick={() => setFilters((x) => ({ ...x, tags: toggle(x.tags, t) }))}
                >
                  #{t}
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <label className="label flex items-center" htmlFor="rcount">
            Nombre de cartes
            <span className="ml-auto text-[15px] font-semibold tabular-nums text-ink">{count}</span>
          </label>
          <input
            id="rcount"
            type="range"
            min={MIN}
            max={MAX}
            step={5}
            value={count}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-full accent-[rgb(var(--accent))]"
          />
          <div className="mt-1 flex justify-between text-[12px] text-muted">
            <span>{MIN}</span>
            <span>{MAX}</span>
          </div>
        </section>

        <div className="rounded-2xl bg-ink/[0.03] p-4 text-[14px] text-muted" aria-live="polite">
          {pool.length === 0
            ? 'Aucune carte ne correspond à ces filtres.'
            : pool.length < count
              ? `${plural(pool.length, 'carte correspond', 'cartes correspondent')} : la série les reprendra toutes.`
              : `${plural(pool.length, 'carte correspond', 'cartes correspondent')} · ${n} tirées au hasard.`}
        </div>

        <button className="btn-primary w-full" onClick={start} disabled={!pool.length}>
          Commencer {pool.length ? `(${n})` : ''}
        </button>
      </div>
    </div>
  );
}
