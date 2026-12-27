import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BellRing,
  CalendarClock,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  KeyRound,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { create } from 'zustand';
import type { Card, CardKind, Level } from '@/db/types';
import { db } from '@/db/db';
import { newCard } from '@/db/defaults';
import { generateCards } from '@/ai/services';
import { useSettings } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { Segmented } from '@/components/Segmented';
import { Sheet } from '@/components/Sheet';
import { Card3D } from '@/components/Card3D';
import { AIButton } from '@/components/AIButton';
import { AIErrorPanel } from '@/components/AIErrorPanel';
import { confirmDialog } from '@/components/Confirm';
import { analyze, downloadTemplate, readFile, readPasted, type Row } from '@/features/import/excel';
import { PromptCard } from '@/features/import/PromptCard';
import { periodEnd } from '@/features/inbox/inbox';
import { normalizeTerm } from '@/lib/normalize';
import { KIND_LABEL, KINDS, LEVEL_LABEL, LEVELS, plural } from '@/lib/text';
import { APP_NAME, STORAGE_PREFIX } from '@/sync/app';
import { currentUser } from '@/sync/cloud';
import { deleteSeries, listSeries, publishSeries, type SeriesInfo } from '@/sync/admin';
import { errorText } from './members';
import { contestApi, ContestError, THIS_APP, type AdminDaily } from '@/features/contest/contest';

/* ───────────── Brouillon de série (gardé sur l'appareil) ───────────── */

const DRAFT_KEY = `${STORAGE_PREFIX}-series-draft`;
const MAX_CARDS = 60;

interface Draft {
  title: string;
  publishAt: number;
  cards: Card[];
}

function loadDraft(): Draft {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Draft | null;
    if (d && Array.isArray(d.cards)) return d;
  } catch {
    /* brouillon illisible */
  }
  return { title: '', publishAt: Date.now(), cards: [] };
}

interface DraftState extends Draft {
  set(p: Partial<Draft>): void;
  /** Ajoute des cartes sans doublon ; renvoie le nombre ajouté. */
  add(cards: Card[]): number;
  remove(id: string): void;
  clear(): void;
}

const useDraft = create<DraftState>((set, get) => {
  const save = () => {
    const { title, publishAt, cards } = get();
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ title, publishAt, cards }));
    } catch {
      /* stockage plein */
    }
  };
  return {
    ...loadDraft(),
    set: (p) => {
      set(p);
      save();
    },
    add: (cards) => {
      const have = new Set(get().cards.map((c) => normalizeTerm(c.term)));
      const fresh: Card[] = [];
      for (const c of cards) {
        const n = normalizeTerm(c.term);
        if (!n || have.has(n)) continue;
        have.add(n);
        fresh.push(c);
      }
      const room = Math.max(0, MAX_CARDS - get().cards.length);
      set({ cards: [...get().cards, ...fresh.slice(0, room)] });
      save();
      return Math.min(fresh.length, room);
    },
    remove: (id) => {
      set({ cards: get().cards.filter((c) => c.id !== id) });
      save();
    },
    clear: () => {
      set({ title: '', publishAt: Date.now(), cards: [] });
      save();
    },
  };
});

const draftTerms = () => new Set(useDraft.getState().cards.map((c) => normalizeTerm(c.term)));

function added(n: number, skipped = 0) {
  const full = useDraft.getState().cards.length >= MAX_CARDS;
  if (!n) {
    toast(
      full ? `Une série compte ${MAX_CARDS} cartes au plus.` : 'Aucune nouvelle carte ajoutée.',
    );
    return;
  }
  toast(
    `${plural(n, 'carte ajoutée', 'cartes ajoutées')} à la série${
      skipped ? ` · ${plural(skipped, 'ignorée', 'ignorées')} (doublon ou incomplète)` : ''
    }`,
    { tone: 'succes' },
  );
}

/* ───────────── Dates ───────────── */

const pad = (n: number) => String(n).padStart(2, '0');
const toLocalInput = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** Prochain jour donné (1 = lundi … 4 = jeudi) à 8 h. */
function nextDay(weekday: number) {
  const d = new Date();
  d.setHours(8, 0, 0, 0);
  let diff = (weekday - d.getDay() + 7) % 7;
  if (diff === 0 && d.getTime() <= Date.now()) diff = 7;
  d.setDate(d.getDate() + diff);
  return d.getTime();
}
const longDate = (t: number) =>
  new Date(t).toLocaleString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/* ───────────── Sources de cartes ───────────── */

type Source = 'ia' | 'fichier' | 'coller' | 'collection';
type KindChoice = CardKind | 'melange';

const kindPlural = (k: CardKind) => `${KIND_LABEL[k]}s`;

function AISource() {
  const settings = useSettings();
  const [kind, setKind] = useState<KindChoice>('melange');
  const [levels, setLevels] = useState<Level[]>(settings.genDefaults.levels);
  const [request, setRequest] = useState('');
  const [count, setCount] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const add = useDraft((s) => s.add);

  const run = async () => {
    if (!levels.length) return toast('Choisis au moins un niveau.');
    setLoading(true);
    setError(null);
    try {
      const kinds: CardKind[] = kind === 'melange' ? [...KINDS] : [kind];
      const terms = useDraft.getState().cards.map((c) => c.term);
      const out = await generateCards({ kinds, levels, request: request.trim(), count }, terms);
      const tag = request.trim() ? out.tag : undefined;
      const cards = out.cards.map((c) =>
        newCard({ ...c, source: 'ia-aleatoire', tags: tag ? [tag] : [] }),
      );
      added(add(cards));
      if (!useDraft.getState().title && out.interpretation)
        useDraft.getState().set({ title: out.interpretation });
    } catch (e) {
      setError(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="label">Type</div>
        <div className="flex flex-wrap gap-1.5">
          {(['melange', ...KINDS] as KindChoice[]).map((k) => (
            <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'melange' ? 'Tout' : kindPlural(k)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="label">Niveau</div>
        <div className="flex flex-wrap gap-1.5">
          {LEVELS.map((l) => (
            <button
              key={l}
              className="chip"
              aria-pressed={levels.includes(l)}
              onClick={() =>
                setLevels((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]))
              }
            >
              {LEVEL_LABEL[l]}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="series-request">
          Thème ou demande (facultatif)
        </label>
        <input
          id="series-request"
          className="input"
          placeholder="Ex. le travail, les émotions, pour conclure un discours…"
          value={request}
          onChange={(e) => setRequest(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !loading && void run()}
        />
      </div>
      <div>
        <div className="label">Nombre de cartes</div>
        <div className="flex flex-wrap gap-1.5">
          {[5, 10].map((n) => (
            <button key={n} className="chip" aria-pressed={count === n} onClick={() => setCount(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <AIErrorPanel error={error} />
      <div className="flex flex-wrap items-center gap-2">
        <AIButton onClick={() => void run()} loading={loading}>
          <Sparkles size={18} /> Générer et ajouter
        </AIButton>
        <Link to="/parametres#ia" className="btn-ghost text-[14px]">
          <KeyRound size={16} /> Clés IA
        </Link>
      </div>
      <p className="text-[12.5px] text-muted">
        L’IA utilise les clés de cette app (Paramètres › Fournisseurs IA) et évite les cartes déjà
        dans la série ou dans ta collection.
      </p>
    </div>
  );
}

function useAddRows() {
  const { limits } = useSettings();
  const add = useDraft((s) => s.add);
  return (rows: Row[]) => {
    const res = analyze(rows, draftTerms(), limits);
    const n = add(res.ready.map((r) => r.card));
    added(n, res.duplicates.length + res.invalid.length);
    if (res.invalid.length)
      toast(
        `Ligne ${res.invalid[0].line} : ${res.invalid[0].reason}${
          res.invalid.length > 1 ? ` (et ${res.invalid.length - 1} autre(s))` : ''
        }`,
        { tone: 'erreur' },
      );
  };
}

function FileSource() {
  const input = useRef<HTMLInputElement>(null);
  const addRows = useAddRows();
  const { limits } = useSettings();
  const [busy, setBusy] = useState(false);
  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      addRows(await readFile(file));
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Lecture impossible.', { tone: 'erreur' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className="space-y-3">
      <p className="text-[14px] text-muted">
        Un fichier Excel (.xlsx) ou CSV au format du modèle de l’app : une ligne par carte. Les
        colonnes sont les mêmes que pour « Importer ».
      </p>
      <input
        ref={input}
        type="file"
        accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
        className="hidden"
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={() => input.current?.click()} disabled={busy}>
          <FileSpreadsheet size={18} /> {busy ? 'Lecture…' : 'Choisir un fichier'}
        </button>
        <button className="btn-ghost" onClick={() => void downloadTemplate(limits)}>
          <Download size={17} /> Modèle Excel
        </button>
      </div>
    </div>
  );
}

function PasteSource() {
  const addRows = useAddRows();
  const [text, setText] = useState('');
  const go = () => {
    if (!text.trim()) return toast('Colle d’abord le code CSV donné par l’IA.');
    try {
      addRows(readPasted(text));
      setText('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Lecture impossible.', { tone: 'erreur' });
    }
  };
  const fromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return toast('Le presse-papiers est vide.');
      setText(t);
    } catch {
      toast('Collage automatique refusé : appuie longuement dans la zone, puis « Coller ».');
    }
  };
  return (
    <div className="space-y-3">
      <PromptCard compact />
      <textarea
        className="input min-h-[140px] py-3 font-mono text-[13px]"
        placeholder="Colle ici le code CSV renvoyé par ChatGPT, Gemini, Claude…"
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-label="Code CSV"
      />
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={go}>
          Ajouter à la série
        </button>
        <button className="btn-ghost" onClick={() => void fromClipboard()}>
          <ClipboardPaste size={17} /> Coller
        </button>
      </div>
    </div>
  );
}

function CollectionSource() {
  const add = useDraft((s) => s.add);
  const data = useLiveQuery(async () => {
    const [folders, cards] = await Promise.all([db.folders.toArray(), db.cards.toArray()]);
    return { folders: folders.sort((a, b) => a.order - b.order), cards };
  }, []);
  const [folder, setFolder] = useState('');
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of data?.cards ?? []) m.set(c.folderId ?? '', (m.get(c.folderId ?? '') ?? 0) + 1);
    return m;
  }, [data]);
  const go = () => {
    if (!data) return;
    const list = data.cards.filter((c) =>
      folder === '*fav' ? c.favorite : (c.folderId ?? '') === folder,
    );
    const known = draftTerms();
    const n = add(list.filter((c) => !known.has(normalizeTerm(c.term))));
    added(n, list.length - n);
  };
  return (
    <div className="space-y-3">
      <p className="text-[14px] text-muted">
        Ajoute des cartes déjà prêtes dans ta collection de {APP_NAME}.
      </p>
      <select
        className="input"
        value={folder}
        onChange={(e) => setFolder(e.target.value)}
        aria-label="Dossier de ta collection"
      >
        <option value="">Non rangées ({counts.get('') ?? 0})</option>
        <option value="*fav">Favoris ({data?.cards.filter((c) => c.favorite).length ?? 0})</option>
        {data?.folders.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name} ({counts.get(f.id) ?? 0})
          </option>
        ))}
      </select>
      <button className="btn-primary" onClick={go}>
        Ajouter ces cartes
      </button>
    </div>
  );
}

/* ───────────── Onglet ───────────── */

export function SeriesTab() {
  const draft = useDraft();
  const [source, setSource] = useState<Source>('ia');
  const [preview, setPreview] = useState<Card | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<SeriesInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      setSent(await listSeries());
    } catch (e) {
      setError(errorText(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const publish = async () => {
    const title = draft.title.trim();
    if (!draft.cards.length) return toast('Ajoute d’abord des cartes à la série.');
    if (!title) return toast('Donne un titre à la série.');
    const at = draft.publishAt < Date.now() ? Date.now() : draft.publishAt;
    const ok = await confirmDialog({
      title: 'Publier la série ?',
      message: `« ${title} » · ${plural(draft.cards.length, 'carte', 'cartes')} pour tous les utilisateurs de ${APP_NAME}, ${
        at - Date.now() < 60_000 ? 'tout de suite' : `le ${longDate(at)}`
      }. Ils pourront les enregistrer jusqu’au ${periodEnd(new Date(at)).toLocaleDateString(
        'fr-FR',
        {
          day: 'numeric',
          month: 'long',
        },
      )}.`,
      confirmLabel: 'Publier',
    });
    if (!ok) return;
    setBusy(true);
    try {
      await publishSeries(
        title,
        at,
        draft.cards as unknown as Record<string, unknown>[],
        currentUser()?.email ?? '',
      );
      draft.clear();
      toast('Série publiée.', { tone: 'succes' });
      void refresh();
    } catch (e) {
      toast(errorText(e), { tone: 'erreur' });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s: SeriesInfo) => {
    const ok = await confirmDialog({
      title: `Supprimer « ${s.title} » ?`,
      message:
        'La série disparaît pour tout le monde. Les cartes déjà enregistrées par les utilisateurs restent chez eux.',
      confirmLabel: 'Supprimer',
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteSeries(s.id);
      setSent((xs) => xs?.filter((x) => x.id !== s.id) ?? null);
    } catch (e) {
      toast(errorText(e), { tone: 'erreur' });
    }
  };

  const now = Date.now();
  const end = periodEnd();

  return (
    <div className="space-y-5">
      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-1 text-[16px] font-semibold">Nouvelle série</h2>
        <p className="mb-4 text-[13.5px] text-muted">
          Ajoute des cartes comme dans l’app (IA, fichier, code d’une autre IA ou ta collection),
          vérifie-les, puis publie : elles arrivent chez les utilisateurs de {APP_NAME}.
        </p>
        <Segmented
          label="Source des cartes"
          value={source}
          onChange={setSource}
          options={[
            { value: 'ia', label: 'IA' },
            { value: 'fichier', label: 'Fichier' },
            { value: 'coller', label: 'Code' },
            { value: 'collection', label: 'Collection' },
          ]}
        />
        <div className="mt-4">
          {source === 'ia' && <AISource />}
          {source === 'fichier' && <FileSource />}
          {source === 'coller' && <PasteSource />}
          {source === 'collection' && <CollectionSource />}
        </div>
      </section>

      <section className="card-surface p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-3">
          <h2 className="flex-1 text-[16px] font-semibold">
            Cartes de la série · {draft.cards.length}
          </h2>
          {draft.cards.length > 0 && (
            <button
              className="btn-ghost min-h-[36px] px-3 text-[13.5px]"
              onClick={() =>
                void confirmDialog({
                  title: 'Vider la série ?',
                  message: 'Les cartes préparées seront retirées.',
                  confirmLabel: 'Vider',
                  danger: true,
                }).then((ok) => ok && draft.set({ cards: [] }))
              }
            >
              Vider
            </button>
          )}
        </div>
        {draft.cards.length === 0 ? (
          <p className="rounded-2xl bg-ink/[0.04] p-4 text-[14px] text-muted">
            Aucune carte pour l’instant. Conseil : 10 cartes par série, deux fois par semaine.
          </p>
        ) : (
          <ul className="divide-y divide-line/70">
            {draft.cards.map((c) => (
              <li key={c.id} className="flex items-center gap-2 py-2">
                <button
                  className="min-w-0 flex-1 rounded-xl py-1 text-left"
                  onClick={() => {
                    setFlipped(false);
                    setPreview(c);
                  }}
                >
                  <span className="term-font block truncate text-[16px] text-accent">{c.term}</span>
                  <span className="line-clamp-1 text-[13.5px] text-muted">{c.definition}</span>
                  <span className="text-[12px] text-muted/80">
                    {KIND_LABEL[c.kind]} · {LEVEL_LABEL[c.level]}
                  </span>
                </button>
                <button
                  className="btn-icon h-9 w-9 shrink-0"
                  onClick={() => draft.remove(c.id)}
                  aria-label={`Retirer « ${c.term} » de la série`}
                >
                  <X size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="series-title">
              Titre de la série
            </label>
            <input
              id="series-title"
              className="input"
              placeholder="Ex. Pour bien conclure"
              value={draft.title}
              onChange={(e) => draft.set({ title: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="series-date">
              Publication
            </label>
            <input
              id="series-date"
              type="datetime-local"
              className="input"
              value={toLocalInput(draft.publishAt)}
              onChange={(e) => {
                const t = Date.parse(e.target.value);
                if (!Number.isNaN(t)) draft.set({ publishAt: t });
              }}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(
                [
                  ['Maintenant', Date.now()],
                  ['Lundi 8 h', nextDay(1)],
                  ['Jeudi 8 h', nextDay(4)],
                ] as const
              ).map(([l, t]) => (
                <button
                  key={l}
                  className="chip text-[13px]"
                  onClick={() => draft.set({ publishAt: t })}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="mt-3 flex items-start gap-2 text-[12.5px] text-muted">
          <CalendarClock size={15} className="mt-0.5 shrink-0" />
          Les cartes non enregistrées disparaissent après le 30 de chaque mois (période en cours :
          jusqu’au {end.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}).
        </p>
        <button
          className="btn-primary mt-4 w-full sm:w-auto"
          onClick={() => void publish()}
          disabled={busy || !draft.cards.length}
        >
          <Send size={17} /> {busy ? 'Publication…' : `Publier pour ${APP_NAME}`}
        </button>
      </section>

      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-3 text-[16px] font-semibold">Séries publiées</h2>
        {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
        {!error && sent === null && <div className="h-[60px] animate-pulse rounded-2xl bg-ink/5" />}
        {sent?.length === 0 && (
          <p className="text-[14px] text-muted">Aucune série publiée pour {APP_NAME}.</p>
        )}
        <ul className="divide-y divide-line/70">
          {sent?.map((s) => {
            const state =
              s.publishAt > now
                ? 'Programmée'
                : periodEnd(new Date(s.publishAt)).getTime() + 86_400_000 <= now
                  ? 'Expirée'
                  : 'Visible';
            return (
              <li key={s.id} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{s.title}</span>
                  <span className="block text-[12.5px] text-muted">
                    {plural(s.count, 'carte', 'cartes')} · {longDate(s.publishAt)}
                    {s.createdBy ? ` · ${s.createdBy}` : ''}
                  </span>
                  {s.terms.length > 0 && (
                    <span className="line-clamp-1 text-[12.5px] text-muted/80">
                      {s.terms.join(' · ')}
                    </span>
                  )}
                </span>
                <span
                  className={`chip shrink-0 text-[12.5px] ${state === 'Visible' ? 'chip-on' : ''}`}
                >
                  {state}
                </span>
                <button
                  className="btn-icon h-9 w-9 shrink-0"
                  onClick={() => void remove(s)}
                  aria-label={`Supprimer la série « ${s.title} »`}
                >
                  <Trash2 size={17} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <Sheet open={!!preview} onClose={() => setPreview(null)} title="Aperçu">
        {preview && (
          <div className="py-2">
            <Card3D
              card={preview}
              flipped={flipped}
              onFlip={setFlipped}
              className="mx-auto aspect-[3/4] w-full max-w-[340px]"
            />
            <p className="mt-3 text-center text-[13px] text-muted">
              Touche la carte pour la retourner.
            </p>
          </div>
        )}
      </Sheet>
    </div>
  );
}

/* ───────────── Cartes du jour : file d'attente, historique, IA en relais ───────────── */

const shortDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });

/** Contenu d'une carte, sans ce qui est propre à l'appareil (révisions, dossiers…). */
function contentOf(c: Card): Record<string, unknown> {
  const {
    id: _id,
    srs: _srs,
    stats: _stats,
    createdAt: _c,
    updatedAt: _u,
    favorite: _f,
    tags: _t,
    folderId: _fo,
    pendingCompletion: _p,
    builtin: _b,
    source: _s,
    ...rest
  } = c as Card & { folderId?: string; builtin?: boolean; pendingCompletion?: boolean };
  void [_id, _srs, _stats, _c, _u, _f, _t, _fo, _p, _b, _s];
  return rest;
}

export function DailyTab() {
  const draft = useDraft();
  const [source, setSource] = useState<Source>('ia');
  const [preview, setPreview] = useState<Card | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [data, setData] = useState<AdminDaily | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'file' | 'historique'>('file');

  const refresh = useCallback(async () => {
    setError(null);
    try {
      setData(await contestApi.adminDaily(THIS_APP));
    } catch (e) {
      setError(e instanceof ContestError ? e.message : errorText(e));
    }
  }, []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const launch = async () => {
    if (!draft.cards.length) return toast('Ajoute d’abord des cartes.');
    const ok = await confirmDialog({
      title: 'Lancer ces cartes ?',
      message: `${plural(draft.cards.length, 'carte', 'cartes')} rejoignent la file d’attente de ${APP_NAME} : 10 partent chaque jour, pour tout le monde, à la suite des cartes déjà prévues par l’équipe.`,
      confirmLabel: 'Lancer',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const r = await contestApi.dailyAdd(THIS_APP, draft.cards.map(contentOf));
      draft.set({ cards: [] });
      toast(
        `${plural(r.added, 'carte ajoutée', 'cartes ajoutées')} à la file${r.skipped.length ? ` · ${plural(r.skipped.length, 'déjà envoyée ou prévue', 'déjà envoyées ou prévues')} : ${r.skipped.slice(0, 5).join(', ')}` : ''}.`,
        { tone: 'succes', duration: 6000 },
      );
      void refresh();
    } catch (e) {
      toast(e instanceof ContestError ? e.message : errorText(e), { tone: 'erreur' });
    } finally {
      setBusy(false);
    }
  };

  const removeOne = async (id: number, term: string) => {
    const ok = await confirmDialog({
      title: `Retirer « ${term} » de la file ?`,
      message: 'Elle ne sera pas envoyée. Le mot pourra revenir plus tard.',
      confirmLabel: 'Retirer',
      danger: true,
    });
    if (!ok) return;
    try {
      await contestApi.dailyRemove(THIS_APP, [id]);
      void refresh();
    } catch (e) {
      toast(e instanceof ContestError ? e.message : errorText(e), { tone: 'erreur' });
    }
  };

  const generate = async () => {
    setBusy(true);
    try {
      const r = await contestApi.dailyGenerate(THIS_APP);
      toast(
        r.added
          ? `L’IA a préparé ${plural(r.added, 'carte', 'cartes')}.`
          : 'L’IA prépare déjà des cartes : réessaie dans une minute.',
        { tone: r.added ? 'succes' : 'neutre' },
      );
      void refresh();
    } catch (e) {
      toast(e instanceof ContestError ? e.message : errorText(e), { tone: 'erreur' });
    } finally {
      setBusy(false);
    }
  };

  const alert =
    data &&
    (data.team === 0
      ? data.relay
        ? 'La file de l’équipe est vide : l’IA a pris le relais pour les cartes du jour. Lance de nouvelles cartes quand tu veux.'
        : 'La file de l’équipe est vide : l’IA prendra le relais. Lance des cartes pour garder la main.'
      : data.teamDaysLeft <= 3
        ? `Plus que ${plural(data.team, 'carte', 'cartes')} de l’équipe dans la file (${plural(Math.max(1, data.teamDaysLeft), 'jour', 'jours')}). Pense à en lancer d’autres.`
        : null);

  return (
    <div className="space-y-5">
      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-1 text-[16px] font-semibold">Cartes du jour · {APP_NAME}</h2>
        <p className="text-[13.5px] text-muted">
          Chaque jour, 10 cartes partent pour tout le monde, dans l’ordre de la file : d’abord les
          cartes de l’équipe, puis celles de l’IA quand la file de l’équipe est vide.
        </p>
        {error ? (
          <p className="mt-4 rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>
        ) : !data ? (
          <div className="mt-4 h-[72px] animate-pulse rounded-2xl bg-ink/5" />
        ) : (
          <>
            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-ink/[0.04] p-3">
                <div className="text-[22px] font-semibold tabular-nums">{data.count}</div>
                <div className="text-[12px] text-muted">cartes en file</div>
              </div>
              <div className="rounded-2xl bg-ink/[0.04] p-3">
                <div className="text-[22px] font-semibold tabular-nums">{data.team}</div>
                <div className="text-[12px] text-muted">de l’équipe</div>
              </div>
              <div className="rounded-2xl bg-ink/[0.04] p-3">
                <div className="text-[22px] font-semibold tabular-nums">{data.daysLeft}</div>
                <div className="text-[12px] text-muted">jours d’avance</div>
              </div>
            </div>
            {alert && (
              <p className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-400/15 p-3 text-[13.5px]">
                <BellRing size={16} className="mt-0.5 shrink-0 text-amber-600" /> {alert}
              </p>
            )}
          </>
        )}
      </section>

      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-1 text-[16px] font-semibold">Ajouter des cartes</h2>
        <p className="mb-4 text-[13.5px] text-muted">
          Comme dans l’app : IA, fichier Excel, code d’une autre IA ou ta collection. Vérifie-les,
          puis lance-les dans la file.
        </p>
        <Segmented
          label="Source des cartes"
          value={source}
          onChange={setSource}
          options={[
            { value: 'ia', label: 'IA' },
            { value: 'fichier', label: 'Fichier' },
            { value: 'coller', label: 'Code' },
            { value: 'collection', label: 'Collection' },
          ]}
        />
        <div className="mt-4">
          {source === 'ia' && <AISource />}
          {source === 'fichier' && <FileSource />}
          {source === 'coller' && <PasteSource />}
          {source === 'collection' && <CollectionSource />}
        </div>
        {draft.cards.length > 0 && (
          <>
            <ul className="mt-4 divide-y divide-line/70">
              {draft.cards.map((c) => (
                <li key={c.id} className="flex items-center gap-2 py-2">
                  <button
                    className="min-w-0 flex-1 rounded-xl py-1 text-left"
                    onClick={() => {
                      setFlipped(false);
                      setPreview(c);
                    }}
                  >
                    <span className="term-font block truncate text-[16px] text-accent">
                      {c.term}
                    </span>
                    <span className="line-clamp-1 text-[13.5px] text-muted">{c.definition}</span>
                  </button>
                  <button
                    className="btn-icon h-9 w-9 shrink-0"
                    onClick={() => draft.remove(c.id)}
                    aria-label={`Retirer « ${c.term} »`}
                  >
                    <X size={17} />
                  </button>
                </li>
              ))}
            </ul>
            <button
              className="btn-primary mt-4 w-full sm:w-auto"
              onClick={() => void launch()}
              disabled={busy}
            >
              <Send size={17} /> Lancer {plural(draft.cards.length, 'carte', 'cartes')} dans la file
            </button>
          </>
        )}
      </section>

      <section className="card-surface p-5 sm:p-6">
        <div className="mb-3 flex items-center gap-2">
          <div className="flex-1">
            <Segmented
              label="Vue"
              value={view}
              onChange={setView}
              options={[
                { value: 'file', label: `File d’attente${data ? ` · ${data.count}` : ''}` },
                { value: 'historique', label: 'Historique' },
              ]}
            />
          </div>
          <button
            className="btn-soft shrink-0 px-3 text-[13px]"
            onClick={() => void generate()}
            disabled={busy}
            title="Demander à l’IA de préparer 10 cartes de plus"
          >
            <Sparkles size={15} /> +10 par l’IA
          </button>
        </div>
        {!data ? null : view === 'file' ? (
          data.queue.length === 0 ? (
            <p className="text-[14px] text-muted">
              File vide : l’IA préparera les prochaines cartes automatiquement.
            </p>
          ) : (
            <ol className="divide-y divide-line/70">
              {data.queue.map((q, i) => (
                <li key={q.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-14 shrink-0 text-[12px] tabular-nums text-muted">
                    {i % 10 === 0 ? `Jour ${Math.floor(i / 10) + 1}` : ''}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="term-font block truncate text-[15.5px] text-accent">
                      {String(q.card.term ?? '')}
                    </span>
                    <span className="line-clamp-1 text-[13px] text-muted">
                      {String(q.card.definition ?? '')}
                    </span>
                  </span>
                  <span
                    className={`chip shrink-0 text-[12px] ${q.source === 'equipe' ? 'chip-on' : ''}`}
                  >
                    {q.source === 'equipe' ? 'Équipe' : 'IA'}
                  </span>
                  <button
                    className="btn-icon h-9 w-9 shrink-0"
                    onClick={() => void removeOne(q.id, String(q.card.term ?? ''))}
                    aria-label={`Retirer « ${String(q.card.term ?? '')} » de la file`}
                  >
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ol>
          )
        ) : data.history.length === 0 ? (
          <p className="text-[14px] text-muted">Aucune carte du jour envoyée pour l’instant.</p>
        ) : (
          <ul className="divide-y divide-line/70">
            {data.history.map((h) => (
              <li key={h.day} className="py-3">
                <div className="flex items-center gap-2 text-[14px]">
                  <span className="font-medium capitalize">{shortDay(h.day)}</span>
                  <span className="text-muted">
                    · {h.team ? `${h.team} équipe` : ''}
                    {h.team && h.ia ? ' + ' : ''}
                    {h.ia ? `${h.ia} IA` : ''}
                  </span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-[13px] text-muted">
                  {h.cards.map((c) => String(c.term ?? '')).join(' · ')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Sheet open={!!preview} onClose={() => setPreview(null)} title="Aperçu">
        {preview && (
          <div className="py-2">
            <Card3D
              card={preview}
              flipped={flipped}
              onFlip={setFlipped}
              className="mx-auto aspect-[3/4] w-full max-w-[340px]"
            />
          </div>
        )}
      </Sheet>
    </div>
  );
}
