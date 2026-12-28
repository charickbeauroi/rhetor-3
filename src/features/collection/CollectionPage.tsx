import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CalendarDays,
  Check,
  ChevronDown,
  FileSpreadsheet,
  CheckSquare,
  Clock,
  FolderInput,
  Hourglass,
  LibraryBig,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  PenTool,
  Search,
  Star,
  Tag,
  Trash2,
  X,
  Lock,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { db } from '@/db/db';
import { deleteCardsUndoable } from '@/db/repo';
import { ShareButtons } from '@/features/share/ShareButtons';
import { renderCardImage } from '@/features/share/images';
import type { Card, CardKind, Folder, ImportBatch } from '@/db/types';
import { updateSettings } from '@/db/repo';
import { useSettings } from '@/app/hooks';
import { useCardMenu } from '@/features/cardmenu/store';
import { useLongPress } from '@/features/cardmenu/useLongPress';
import { groupCards, searchHit, VIEW_LABEL, type CollectionView } from './grouping';
import {
  FOLDER_SORT_LABEL,
  loadFolderSort,
  saveFolderSort,
  sortFolders,
  type FolderSort,
} from './folderSort';
import { ImportEditor } from './ImportEditor';
import { Card3D, CardBackDesign, CardDetails, KindBadge } from '@/components/Card3D';
import { FolderIcon } from '@/components/FolderIcon';
import { Sheet } from '@/components/Sheet';
import { EmptyState } from '@/components/EmptyState';
import { confirmDialog } from '@/components/Confirm';
import { AIButton } from '@/components/AIButton';
import { toast, undoToast } from '@/app/toastStore';
import { normalizeTerm } from '@/lib/normalize';
import { KIND_LABEL, KINDS, plural } from '@/lib/text';
import { formatRelative } from '@/lib/dates';
import { spring, useIsDesktop } from '@/app/hooks';
import { usePending } from '@/app/pendingStore';
import { haptic } from '@/lib/haptics';
import {
  ALL,
  FolderEditor,
  FolderPicker,
  FolderStrip,
  moveCards,
  SortBanner,
  SortSheet,
  UNSORTED,
} from './FolderUI';
import { BUILTIN_TEXT, isBuiltin } from '@/features/premium/premium';

type Sort = 'recent' | 'alpha' | 'due' | 'faibles';

/**
 * Fiche d'une carte dans la collection : le recto montre tout (mot, définition, exemples et synonymes à déplier),
 * le verso est un dos décoratif neutre.
 */
export function CardDetail({
  card,
  folders,
  onClose,
}: {
  card: Card | null;
  folders: Folder[];
  onClose: () => void;
}) {
  const nav = useNavigate();
  const [flipped, setFlipped] = useState(false);
  const [picking, setPicking] = useState(false);
  if (!card)
    return (
      <Sheet open={false} onClose={onClose}>
        {null}
      </Sheet>
    );
  const acc = card.stats.seen ? Math.round((card.stats.correct / card.stats.seen) * 100) : null;
  const folder = folders.find((f) => f.id === card.folderId);
  return (
    <>
      <Sheet open={!!card && !picking} onClose={onClose} title="Carte">
        <div className="mx-auto max-w-[320px]">
          <Card3D
            card={card}
            flipped={flipped}
            onFlip={setFlipped}
            front={<CardDetails card={card} variant="face" />}
            back={<CardBackDesign />}
            menu={{ card, savedId: card.id }}
            label={`Carte « ${card.term} ». ${flipped ? 'Dos de la carte' : 'Face'}. Appuyer pour retourner.`}
          />
        </div>

        <button
          type="button"
          onClick={() => setPicking(true)}
          className="mt-7 flex w-full items-center gap-3 rounded-2xl bg-ink/[0.03] px-4 py-3 text-left transition hover:bg-ink/[0.06]"
        >
          <FolderIcon color={folder?.color ?? '#9A97A8'} muted={!folder} size={36} />
          <span className="flex-1">
            <span className="block text-[12px] text-muted">Dossier</span>
            <span className="text-[15px] font-medium">{folder?.name ?? 'Non rangée'}</span>
          </span>
          <span className="text-[13px] text-accent">Changer</span>
        </button>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[12px] text-muted">
          <div className="rounded-2xl bg-ink/[0.03] p-3">
            <div className="text-[17px] font-semibold text-ink">{card.stats.seen}</div>vues
          </div>
          <div className="rounded-2xl bg-ink/[0.03] p-3">
            <div className="text-[17px] font-semibold text-ink">
              {acc === null ? '—' : `${acc} %`}
            </div>
            réussite
          </div>
          <div className="rounded-2xl bg-ink/[0.03] p-3">
            <div className="text-[17px] font-semibold text-ink">
              {card.srs.dueAt <= Date.now() ? 'Maintenant' : formatRelative(card.srs.dueAt)}
            </div>
            révision
          </div>
        </div>
        {card.tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {card.tags.map((t) => (
              <span key={t} className="rounded-full bg-ink/5 px-2.5 py-1 text-[12px]">
                #{t}
              </span>
            ))}
          </div>
        )}
        <div className="mt-6 grid grid-cols-3 gap-2">
          <button
            className="btn-soft px-2"
            onClick={() =>
              db.cards.update(card.id, { favorite: !card.favorite, updatedAt: Date.now() })
            }
            aria-pressed={card.favorite}
          >
            <Star size={17} fill={card.favorite ? 'currentColor' : 'none'} /> Favori
          </button>
          {isBuiltin(card) ? (
            <p className="col-span-2 flex items-center gap-2 rounded-2xl bg-ink/[0.04] px-3 text-[12.5px] leading-snug text-muted">
              <Lock size={15} className="shrink-0" /> {BUILTIN_TEXT}
            </p>
          ) : (
            <>
              <button
                className="btn-soft px-2"
                onClick={() => {
                  onClose();
                  nav(`/ajouter/${card.id}`);
                }}
              >
                <Pencil size={17} /> Modifier
              </button>
              <button
                className="btn px-2 bg-danger/10 text-danger"
                onClick={async () => {
                  if (
                    await confirmDialog({
                      title: 'Supprimer cette carte ?',
                      message: `« ${card.term} » sera définitivement supprimée.`,
                      confirmLabel: 'Supprimer',
                      danger: true,
                    })
                  ) {
                    const undo = await deleteCardsUndoable([card.id]);
                    onClose();
                    undoToast('Carte supprimée', undo);
                  }
                }}
              >
                <Trash2 size={17} /> Supprimer
              </button>
            </>
          )}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button
            className="btn-soft px-2"
            onClick={() => {
              onClose();
              nav(`/utilise-le/${card.id}`);
            }}
          >
            <PenTool size={17} /> Utilise-le
          </button>
          <ShareButtons
            className="btn-soft px-2"
            label="Partager"
            title="Partager cette carte"
            fileName={`Rhetor-I-${card.term.replace(/[^\p{L}\d]+/gu, '-')}`}
            make={(f) => renderCardImage(card, f)}
          />
        </div>
      </Sheet>
      <FolderPicker
        open={picking}
        folders={folders}
        current={card.folderId ?? null}
        count={1}
        onClose={() => setPicking(false)}
        onPick={async (fid) => {
          await moveCards([card.id], fid);
          setPicking(false);
          haptic(6);
          toast(
            fid
              ? `Rangée dans « ${folders.find((f) => f.id === fid)?.name ?? 'le dossier'} »`
              : 'Carte retirée du dossier',
          );
        }}
      />
    </>
  );
}

/** Surligne la partie recherchée dans un texte (sans tenir compte des accents). */
function Mark({ text, query }: { text: string; query: string }) {
  const nq = normalizeTerm(query);
  if (!nq) return <>{text}</>;
  // Repère la position dans le texte normalisé caractère par caractère.
  const map: number[] = [];
  let norm = '';
  for (let i = 0; i < text.length; i++) {
    const n = normalizeTerm(text[i]);
    for (const ch of n) {
      norm += ch;
      map.push(i);
    }
  }
  const at = norm.indexOf(nq);
  if (at < 0) return <>{text}</>;
  const start = map[at];
  const end = (map[at + nq.length - 1] ?? text.length - 1) + 1;
  return (
    <>
      {text.slice(0, start)}
      <mark className="rounded bg-accent-soft px-0.5 text-inherit">{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}

function CardTile({
  card: c,
  view,
  query,
  showDate,
  folder,
  selecting,
  selected: sel,
  draggable,
  onClick,
}: {
  card: Card;
  view: 'grid' | 'list';
  query: string;
  showDate: boolean;
  folder?: Folder;
  selecting: boolean;
  selected: boolean;
  draggable: boolean;
  onClick: () => void;
}) {
  const openMenu = useCardMenu((m) => m.open);
  const { swallowClick, ...press } = useLongPress(
    selecting ? undefined : (x, y) => openMenu({ card: c, savedId: c.id }, x, y),
  );
  const hit = query ? searchHit(c, query) : null;
  const added = showDate
    ? new Date(c.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
    : null;
  return (
    <button
      {...press}
      onClick={() => {
        if (swallowClick?.()) return;
        onClick();
      }}
      aria-pressed={selecting ? sel : undefined}
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/rhetor3-card', c.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className={
        view === 'grid'
          ? `group relative flex h-full w-full select-none flex-col rounded-3xl bg-surface p-5 text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-float active:scale-[0.99] ${sel ? 'ring-2 ring-accent' : ''}`
          : `flex w-full select-none items-center gap-3 px-5 py-3.5 text-left transition hover:bg-ink/[0.02] ${sel ? 'bg-accent-soft/50' : ''}`
      }
    >
      {selecting && (
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${sel ? 'border-accent bg-accent text-accent-ink' : 'border-line'} ${view === 'grid' ? 'absolute right-4 top-4' : ''}`}
        >
          {sel && <Check size={14} />}
        </span>
      )}
      {view === 'grid' ? (
        <>
          <div className="flex items-center gap-2">
            <KindBadge kind={c.kind} />
            {c.favorite && (
              <Star size={14} className="text-accent" fill="currentColor" aria-label="Favori" />
            )}
            {c.pendingCompletion && (
              <Hourglass size={14} className="text-muted" aria-label="En attente de complétion" />
            )}
            {(folder || added) && (
              <span className="ml-auto inline-flex items-center gap-1 text-[12px] text-muted">
                {added ?? (
                  <>
                    <span className="h-2 w-2 rounded-full" style={{ background: folder!.color }} />{' '}
                    {folder!.name}
                  </>
                )}
              </span>
            )}
          </div>
          <div className="term-font mt-3 text-[22px] font-medium leading-tight text-term">
            <Mark text={c.term} query={hit?.synonym ? '' : query} />
          </div>
          {hit?.synonym && (
            <div className="mt-1 text-[13px] text-muted">
              ≈ <Mark text={hit.synonym} query={query} />
            </div>
          )}
          <p className="mt-2 line-clamp-2 text-[14px] leading-relaxed text-definition/70">
            {c.definition || 'Sens à compléter.'}
          </p>
        </>
      ) : (
        <>
          <span className="term-font min-w-0 flex-1 truncate text-[17px] text-term">
            <Mark text={c.term} query={hit?.synonym ? '' : query} />
            {hit?.synonym && (
              <span className="ml-2 font-sans text-[13px] text-muted">
                ≈ <Mark text={hit.synonym} query={query} />
              </span>
            )}
          </span>
          <span className="hidden min-w-0 flex-[2] truncate text-[14px] text-muted sm:block">
            {c.definition}
          </span>
          {added && <span className="shrink-0 text-[12px] text-muted">{added}</span>}
          {c.favorite && <Star size={14} className="shrink-0 text-accent" fill="currentColor" />}
        </>
      )}
    </button>
  );
}

export function CollectionPage() {
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const foldersRaw = useLiveQuery(() => db.folders.orderBy('order').toArray(), []);
  const [folderSort, setFolderSortState] = useState<FolderSort>(loadFolderSort);
  const setFolderSort = (s: FolderSort) => {
    setFolderSortState(s);
    saveFolderSort(s);
  };
  const folders = useMemo(
    () => sortFolders(foldersRaw ?? [], cards ?? [], folderSort),
    [foldersRaw, cards, folderSort],
  );
  const [params, setParams] = useSearchParams();
  const selectedFolder = params.get('dossier') ?? ALL;
  const selectedImport = params.get('import');
  const tab: 'tout' | 'favoris' = params.get('onglet') === 'favoris' ? 'favoris' : 'tout';
  const settings = useSettings();
  const cview: CollectionView = settings.collectionView ?? 'dossiers';
  const collapsed = useMemo(() => new Set(settings.collapsed ?? []), [settings.collapsed]);
  const toggleGroup = (key: string) => {
    const k = `${cview}:${key}`;
    const next = new Set(collapsed);
    if (next.has(k)) next.delete(k);
    else next.add(k);
    void updateSettings({ collapsed: [...next].slice(-200) });
  };
  const imports = useLiveQuery(() => db.imports.orderBy('number').toArray(), []) ?? [];
  const desktop = useIsDesktop();
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<CardKind | null>(null);
  const [tag, setTag] = useState<string | null>(null);
  const [due, setDue] = useState(params.get('filtre') === 'a-reviser');
  const [pendingOnly, setPendingOnly] = useState(false);
  const [sort, setSort] = useState<Sort>('recent');
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openId, setOpenId] = useState<string | null>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [editFolder, setEditFolder] = useState<Folder | null>(null);
  const [editImport, setEditImport] = useState<ImportBatch | null>(null);
  const [moving, setMoving] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [tagSheet, setTagSheet] = useState(false);
  const [newTag, setNewTag] = useState('');
  const pending = usePending();

  const selectFolder = (k: string) => {
    const p = new URLSearchParams(params);
    p.delete('import');
    if (k === ALL) p.delete('dossier');
    else if (k.startsWith('imp:')) {
      p.delete('dossier');
      p.set('import', k.slice(4));
    } else p.set('dossier', k);
    p.delete('filtre');
    setParams(p, { replace: true });
    setSelected(new Set());
  };
  const setTab = (t: 'tout' | 'favoris') => {
    const p = new URLSearchParams(params);
    if (t === 'favoris') p.set('onglet', 'favoris');
    else p.delete('onglet');
    setParams(p, { replace: true });
    setSelected(new Set());
  };
  const importCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards ?? []) if (c.importId) m.set(c.importId, (m.get(c.importId) ?? 0) + 1);
    return m;
  }, [cards]);
  const currentImport = imports.find((i) => i.id === selectedImport);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of cards ?? []) if (c.folderId) m.set(c.folderId, (m.get(c.folderId) ?? 0) + 1);
    return m;
  }, [cards]);
  const folderIds = useMemo(() => new Set(folders.map((f) => f.id)), [folders]);
  const isUnsorted = (c: Card) => !c.folderId || !folderIds.has(c.folderId);
  const unsortedCards = useMemo(
    () => (cards ?? []).filter((c) => (!c.folderId || !folderIds.has(c.folderId)) && c.definition),
    [cards, folderIds],
  );
  const unsortedCount = (cards ?? []).filter(isUnsorted).length;
  const currentFolder = folders.find((f) => f.id === selectedFolder);
  // Dossier supprimé (ici ou sur un autre appareil) : retour à « Toutes ».
  useEffect(() => {
    if (foldersRaw && selectedFolder !== ALL && selectedFolder !== UNSORTED && !currentFolder)
      selectFolder(ALL);
  }, [foldersRaw, selectedFolder, currentFolder]); // eslint-disable-line react-hooks/exhaustive-deps

  const allTags = useMemo(() => [...new Set((cards ?? []).flatMap((c) => c.tags))].sort(), [cards]);
  const pendingCount = (cards ?? []).filter((c) => c.pendingCompletion).length;

  const filtered = useMemo(() => {
    if (!cards) return [];
    const now = Date.now();
    const r = cards.filter(
      (c) =>
        (selectedImport
          ? c.importId === selectedImport
          : selectedFolder === ALL ||
            (selectedFolder === UNSORTED ? isUnsorted(c) : c.folderId === selectedFolder)) &&
        searchHit(c, q) !== null &&
        (!kind || c.kind === kind) &&
        (!tag || c.tags.includes(tag)) &&
        (tab === 'tout' || c.favorite) &&
        (!due || c.srs.dueAt <= now) &&
        (!pendingOnly || c.pendingCompletion),
    );
    const coll = new Intl.Collator('fr');
    return r.sort((a, b) => {
      if (sort === 'alpha') return coll.compare(a.term, b.term);
      if (sort === 'due') return a.srs.dueAt - b.srs.dueAt;
      if (sort === 'faibles')
        return a.stats.correct - a.stats.wrong - (b.stats.correct - b.stats.wrong);
      return b.createdAt - a.createdAt;
    });
  }, [cards, q, kind, tag, tab, due, pendingOnly, sort, selectedFolder, selectedImport, folderIds]); // eslint-disable-line react-hooks/exhaustive-deps

  const sortFn = useMemo(() => {
    const coll = new Intl.Collator('fr');
    return (a: Card, b: Card) => {
      if (sort === 'alpha') return coll.compare(a.term, b.term);
      if (sort === 'due') return a.srs.dueAt - b.srs.dueAt;
      if (sort === 'faibles')
        return a.stats.correct - a.stats.wrong - (b.stats.correct - b.stats.wrong);
      return b.createdAt - a.createdAt;
    };
  }, [sort]);
  const groups = useMemo(
    () => groupCards(filtered, cview, folders, sortFn),
    [filtered, cview, folders, sortFn],
  );
  // Un seul dossier (ou un import) choisi dans le bandeau : pas d'en-tête de groupe inutile.
  const flat =
    cview === 'dossiers' && (selectedFolder !== ALL || !!selectedImport) && groups.length <= 1;
  const shownCount = groups.reduce((n, g) => n + g.cards.length, 0);
  const favCount = (cards ?? []).filter((c) => c.favorite).length;

  const openCard = cards?.find((c) => c.id === openId) ?? null;

  const toggleSel = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const bulkDelete = async () => {
    if (
      !(await confirmDialog({
        title: `Supprimer ${plural(selected.size, 'carte')} ?`,
        message: 'Tu pourras annuler pendant quelques secondes.',
        confirmLabel: 'Supprimer',
        danger: true,
      }))
    )
      return;
    const locked = (await db.cards.bulkGet([...selected])).filter((c) => c?.builtin).length;
    const n = selected.size - locked;
    const undo = await deleteCardsUndoable([...selected]);
    if (n) undoToast(`${plural(n, 'carte supprimée', 'cartes supprimées')}`, undo);
    if (locked)
      toast(
        `${plural(locked, 'carte Rhetor conservée', 'cartes Rhetor conservées')} : elles ne peuvent pas être supprimées.`,
      );
    setSelected(new Set());
    setSelecting(false);
  };
  const bulkTag = async () => {
    const t = newTag.trim().replace(/^#/, '');
    if (!t) return;
    await db.transaction('rw', db.cards, async () => {
      for (const id of selected) {
        const c = await db.cards.get(id);
        if (c && !c.tags.includes(t))
          await db.cards.update(id, { tags: [...c.tags, t], updatedAt: Date.now() });
      }
    });
    toast(`Tag « ${t} » ajouté`);
    setTagSheet(false);
    setNewTag('');
  };
  const dropCard = async (cardId: string, folderId: string | undefined) => {
    await moveCards([cardId], folderId);
    haptic(6);
    toast(
      folderId
        ? `Rangée dans « ${folders.find((f) => f.id === folderId)?.name} »`
        : 'Carte retirée du dossier',
    );
  };

  if (cards && cards.length === 0)
    return (
      <EmptyState
        icon={<LibraryBig size={28} />}
        title="Ta collection est vide"
        text="Ajoute ta première citation à la main, ou laisse l’IA t’en proposer."
        action={
          <div className="flex gap-3">
            <Link className="btn-soft" to="/ajouter">
              Ajouter
            </Link>
            <Link className="btn-primary" to="/generer">
              Générer
            </Link>
          </div>
        }
      />
    );

  const chip = (on: boolean, onClick: () => void, label: React.ReactNode, key?: string) => (
    <button key={key} className="chip shrink-0" aria-pressed={on} onClick={onClick}>
      {label}
    </button>
  );

  return (
    <div>
      <header className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h1 className="section-title">Ma collection</h1>
          <p className="mt-1 text-[15px] text-muted">
            {cards ? plural(cards.length, 'carte') : '…'} · {plural(folders.length, 'dossier')}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            className="btn-icon"
            onClick={() => setView(view === 'grid' ? 'list' : 'grid')}
            aria-label={view === 'grid' ? 'Affichage liste' : 'Affichage grille'}
          >
            {view === 'grid' ? <List size={20} /> : <LayoutGrid size={20} />}
          </button>
          <button
            className={`btn-icon ${selecting ? 'bg-accent-soft text-accent' : ''}`}
            onClick={() => {
              setSelecting(!selecting);
              setSelected(new Set());
            }}
            aria-pressed={selecting}
            aria-label="Sélection multiple"
          >
            <CheckSquare size={20} />
          </button>
        </div>
      </header>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div
          className="inline-flex rounded-full bg-ink/[0.05] p-1"
          role="tablist"
          aria-label="Collection"
        >
          {(
            [
              ['tout', 'Tout', cards?.length ?? 0],
              ['favoris', 'Favoris', favCount],
            ] as const
          ).map(([k, l, n]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-4 text-[14px] font-medium transition ${tab === k ? 'bg-surface text-ink shadow-soft' : 'text-muted'}`}
            >
              {k === 'favoris' && (
                <Star
                  size={14}
                  className="text-accent"
                  fill={tab === k ? 'currentColor' : 'none'}
                />
              )}
              {l}
              <span className="text-[12px] tabular-nums text-muted">{n}</span>
            </button>
          ))}
        </div>
      </div>

      <FolderStrip
        imports={imports}
        importCounts={importCounts}
        folders={folders}
        counts={counts}
        total={cards?.length ?? 0}
        unsorted={unsortedCount}
        selected={selectedImport ? `imp:${selectedImport}` : selectedFolder}
        onSelect={selectFolder}
        onNew={() => setNewFolder(true)}
        onDropCard={dropCard}
      />

      <SortBanner count={unsortedCards.length} onSort={() => setSorting(true)} />

      {currentFolder && (
        <div className="mb-4 flex items-center gap-3">
          <FolderIcon color={currentFolder.color} size={40} />
          <div className="flex-1">
            <div className="text-[18px] font-semibold">{currentFolder.name}</div>
            <div className="text-[13px] text-muted">
              {plural(counts.get(currentFolder.id) ?? 0, 'carte')}
            </div>
          </div>
          <button
            className="btn-icon"
            onClick={() => setEditFolder(currentFolder)}
            aria-label={`Modifier le dossier ${currentFolder.name}`}
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
      )}

      {currentImport && (
        <div className="mb-4 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <FileSpreadsheet size={20} />
          </span>
          <div className="flex-1">
            <div className="text-[18px] font-semibold">{currentImport.name}</div>
            <div className="text-[13px] text-muted">
              {plural(importCounts.get(currentImport.id) ?? 0, 'carte')} · importé le{' '}
              {new Date(currentImport.createdAt).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'long',
              })}
            </div>
          </div>
          <button
            className="btn-icon"
            onClick={() => setEditImport(currentImport)}
            aria-label={`Modifier l’import ${currentImport.name}`}
          >
            <MoreHorizontal size={20} />
          </button>
        </div>
      )}

      {pendingCount > 0 && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-ink/[0.03] px-4 py-3 text-[14px]">
          <Hourglass size={18} className="shrink-0 text-accent" />
          <span className="flex-1">
            {pending.running
              ? `Complétion… ${pending.done}/${pending.total}`
              : `${plural(pendingCount, 'carte')} en attente de complétion`}
          </span>
          {!pending.running && (
            <AIButton
              className="btn-soft min-h-[36px] px-3 text-[13px]"
              onClick={() => pending.run()}
            >
              Compléter
            </AIButton>
          )}
        </div>
      )}

      <div className="relative mb-3">
        <Search
          size={18}
          className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          className="input pl-11"
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Rechercher une phrase, un auteur…"
          aria-label="Rechercher"
        />
      </div>
      <div className="edge-fade no-scrollbar -mx-4 -mt-1 mb-0 flex gap-2 overflow-x-auto px-4 pb-3 pt-1 sm:-mx-2 sm:flex-wrap sm:px-2">
        {chip(
          due,
          () => setDue(!due),
          <>
            <Clock size={14} /> À réviser
          </>,
        )}
        {pendingCount > 0 && chip(pendingOnly, () => setPendingOnly(!pendingOnly), 'En attente')}
        <span className="mx-1 w-px shrink-0 bg-line" />
        {(cview === 'dossiers' || cview === 'recents') &&
          KINDS.map((k) =>
            chip(kind === k, () => setKind(kind === k ? null : k), KIND_LABEL[k], k),
          )}
        {allTags.length > 0 && <span className="mx-1 w-px shrink-0 bg-line" />}
        {allTags.map((t) => chip(tag === t, () => setTag(tag === t ? null : t), `#${t}`, t))}
      </div>
      <div className="mb-4 mt-1 flex flex-wrap items-center gap-2">
        <div
          className="inline-flex rounded-full bg-ink/[0.05] p-1"
          role="radiogroup"
          aria-label="Ranger par"
        >
          {(Object.keys(VIEW_LABEL) as CollectionView[]).map((v) => (
            <button
              key={v}
              role="radio"
              aria-checked={cview === v}
              onClick={() => updateSettings({ collectionView: v })}
              className={`min-h-[32px] rounded-full px-3 text-[13px] font-medium transition ${cview === v ? 'bg-surface text-ink shadow-soft' : 'text-muted'}`}
            >
              {VIEW_LABEL[v]}
            </button>
          ))}
        </div>
      </div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[13px] text-muted">
        <span aria-live="polite" className="mr-auto">
          {plural(shownCount, 'carte')}
        </span>
        <label className={`flex items-center gap-2 ${cview === 'dossiers' ? '' : 'invisible'}`}>
          Trier
          <select
            className="rounded-xl border border-line bg-surface px-2 py-1.5 text-[13px] text-ink"
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
          >
            <option value="recent">Plus récentes</option>
            <option value="alpha">Alphabétique</option>
            <option value="due">Prochaine révision</option>
            <option value="faibles">Points faibles</option>
          </select>
        </label>
        <label className={`flex items-center gap-2 ${cview === 'dossiers' ? '' : 'hidden'}`}>
          Dossiers
          <select
            className="rounded-xl border border-line bg-surface px-2 py-1.5 text-[13px] text-ink"
            value={folderSort}
            onChange={(e) => setFolderSort(e.target.value as FolderSort)}
          >
            {(Object.keys(FOLDER_SORT_LABEL) as FolderSort[]).map((k) => (
              <option key={k} value={k}>
                {FOLDER_SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {groups.map((g) => {
        const isCollapsed = !flat && collapsed.has(`${cview}:${g.key}`);
        return (
          <section key={g.key} className="mb-5">
            {!flat && (
              <button
                type="button"
                onClick={() => toggleGroup(g.key)}
                aria-expanded={!isCollapsed}
                className="mb-2.5 flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-1 text-left transition hover:bg-ink/[0.03]"
              >
                {cview === 'dossiers' ? (
                  <FolderIcon color={g.color ?? '#9A97A8'} muted={g.muted} size={30} />
                ) : cview === 'recents' ? (
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <CalendarDays size={16} />
                  </span>
                ) : (
                  <span className="term-font flex h-8 w-8 items-center justify-center rounded-xl bg-accent-soft text-[17px] font-medium text-accent">
                    {g.title.length === 1 ? g.title : '#'}
                  </span>
                )}
                <span className="flex-1 text-[16px] font-semibold">{g.title}</span>
                <span className="text-[13px] tabular-nums text-muted">{g.cards.length}</span>
                <ChevronDown
                  size={18}
                  className={`text-muted transition-transform duration-300 ${isCollapsed ? '-rotate-90' : ''}`}
                />
              </button>
            )}
            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
                  /* La marge intérieure laisse la place aux ombres et contours des cartes. */
                  className="-mx-3 -mb-6 -mt-2 overflow-hidden px-3 pb-6 pt-2"
                >
                  <ul
                    className={`${
                      view === 'grid'
                        ? 'cascade grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3'
                        : 'cascade divide-y divide-line rounded-3xl bg-surface shadow-soft'
                    }`}
                  >
                    {g.cards.map((c) => (
                      <li key={c.id}>
                        <CardTile
                          card={c}
                          view={view}
                          query={q}
                          showDate={cview === 'recents'}
                          folder={
                            cview !== 'dossiers' || selectedImport
                              ? folders.find((x) => x.id === c.folderId)
                              : undefined
                          }
                          selecting={selecting}
                          selected={selected.has(c.id)}
                          draggable={desktop && !selecting}
                          onClick={() => (selecting ? toggleSel(c.id) : setOpenId(c.id))}
                        />
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );
      })}
      {cards && shownCount === 0 && (
        <p className="py-16 text-center text-[15px] text-muted">
          {tab === 'favoris' && favCount === 0
            ? 'Aucun favori pour l’instant. Appuie longuement sur une carte (clic droit sur ordinateur) pour l’ajouter.'
            : q
              ? `Aucune phrase ne contient « ${q} ».`
              : selectedFolder !== ALL || selectedImport
                ? 'Rien ici pour ces filtres.'
                : 'Aucune carte ne correspond.'}
        </p>
      )}

      <AnimatePresence>
        {selecting && selected.size > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={spring}
            className="glass fixed inset-x-4 bottom-28 z-40 mx-auto flex max-w-md items-center gap-1 rounded-2xl px-3 py-2.5 shadow-float lg:bottom-8"
          >
            <span className="flex-1 pl-1 text-[14px] font-medium">
              {plural(selected.size, 'sélectionnée', 'sélectionnées')}
            </span>
            <button
              className="btn-icon"
              onClick={() => setSelected(new Set(groups.flatMap((g) => g.cards.map((c) => c.id))))}
              aria-label="Tout sélectionner"
            >
              <CheckSquare size={19} />
            </button>
            <button
              className="btn-icon"
              onClick={() => setMoving(true)}
              aria-label="Déplacer vers un dossier"
            >
              <FolderInput size={19} />
            </button>
            <button
              className="btn-icon"
              onClick={() => setTagSheet(true)}
              aria-label="Ajouter un tag"
            >
              <Tag size={19} />
            </button>
            <button className="btn-icon text-danger" onClick={bulkDelete} aria-label="Supprimer">
              <Trash2 size={19} />
            </button>
            <button
              className="btn-icon"
              onClick={() => {
                setSelecting(false);
                setSelected(new Set());
              }}
              aria-label="Annuler"
            >
              <X size={19} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <Sheet open={tagSheet} onClose={() => setTagSheet(false)} title="Ajouter un tag">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            bulkTag();
          }}
          className="space-y-4"
        >
          <input
            className="input"
            autoFocus
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
            placeholder="ex. lecture"
            list="tags-list"
          />
          <datalist id="tags-list">
            {allTags.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
          <button className="btn-primary w-full" type="submit">
            Ajouter à {plural(selected.size, 'carte')}
          </button>
        </form>
      </Sheet>

      <FolderPicker
        open={moving}
        folders={folders}
        count={selected.size}
        onClose={() => setMoving(false)}
        onPick={async (fid) => {
          await moveCards([...selected], fid);
          toast(`${plural(selected.size, 'carte déplacée', 'cartes déplacées')}`, {
            tone: 'succes',
          });
          setMoving(false);
          setSelected(new Set());
          setSelecting(false);
        }}
      />
      <FolderEditor
        open={newFolder}
        onClose={() => setNewFolder(false)}
        onCreated={(f) => selectFolder(f.id)}
      />
      <FolderEditor
        open={!!editFolder}
        folder={editFolder ?? undefined}
        onClose={() => setEditFolder(null)}
      />
      <ImportEditor
        batch={editImport}
        count={editImport ? (importCounts.get(editImport.id) ?? 0) : 0}
        onClose={() => setEditImport(null)}
        onDeleted={() => selectFolder(ALL)}
      />
      <SortSheet open={sorting} cards={unsortedCards} onClose={() => setSorting(false)} />
      <CardDetail
        key={openId ?? 'none'}
        card={openCard}
        folders={folders}
        onClose={() => setOpenId(null)}
      />
    </div>
  );
}
