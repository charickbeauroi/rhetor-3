import { db } from '@/db/db';
import { ProgressBar } from '@/components/AIProgress';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  FolderInput,
  FolderPlus,
  LibraryBig,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
  FileSpreadsheet,
  Lock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Card, Folder, ImportBatch } from '@/db/types';
import { FolderIcon } from '@/components/FolderIcon';
import { Sheet } from '@/components/Sheet';
import { AIErrorPanel } from '@/components/AIErrorPanel';
import { AIButton } from '@/components/AIButton';
import { choiceDialog, confirmDialog } from '@/components/Confirm';
import { toast, undoToast } from '@/app/toastStore';
import { spring } from '@/app/hooks';
import { plural } from '@/lib/text';
import { haptic } from '@/lib/haptics';
import { createFolder, deleteFolder, FOLDER_COLORS, moveCards, updateFolder } from './folders';
import { applySort, proposeSort, type SortGroup } from './sortAI';
import { requirePremium } from '@/features/premium/premium';

export const ALL = 'tous';
export const UNSORTED = 'non-ranges';

/** Tuile de dossier (verre dépoli). Accepte le dépôt d'une carte (ordinateur). */
function Tile({
  active,
  onClick,
  icon,
  name,
  count,
  onDropCard,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  name: string;
  count?: number;
  onDropCard?: (cardId: string) => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      onDragOver={
        onDropCard
          ? (e) => {
              e.preventDefault();
              setOver(true);
            }
          : undefined
      }
      onDragLeave={() => setOver(false)}
      onDrop={
        onDropCard
          ? (e) => {
              e.preventDefault();
              setOver(false);
              const id = e.dataTransfer.getData('text/rhetor3-card');
              if (id) onDropCard(id);
            }
          : undefined
      }
      className={`glass group relative flex w-[112px] shrink-0 flex-col items-center rounded-[22px] px-2 pb-3 pt-3.5 text-center transition active:scale-[0.97] ${
        active ? 'shadow-float ring-2 ring-accent/50' : 'shadow-soft hover:-translate-y-0.5'
      } ${over ? 'scale-105 ring-2 ring-accent' : ''}`}
    >
      {icon}
      <span className="mt-2 line-clamp-1 w-full text-[13.5px] font-medium">{name}</span>
      {count !== undefined && (
        <span className="text-[12px] tabular-nums text-muted">{plural(count, 'carte')}</span>
      )}
    </button>
  );
}

export function FolderStrip({
  folders,
  counts,
  total,
  unsorted,
  selected,
  onSelect,
  onNew,
  onDropCard,
  imports = [],
  importCounts,
}: {
  imports?: ImportBatch[];
  importCounts?: Map<string, number>;
  folders: Folder[];
  counts: Map<string, number>;
  total: number;
  unsorted: number;
  selected: string;
  onSelect: (k: string) => void;
  onNew: () => void;
  onDropCard: (cardId: string, folderId: string | undefined) => void;
}) {
  return (
    <div
      className="edge-fade no-scrollbar -mx-4 -mb-4 -mt-2 flex gap-3 overflow-x-auto px-4 pb-8 pt-3 sm:-mx-3 sm:px-3"
      role="list"
      aria-label="Dossiers"
    >
      <Tile
        active={selected === ALL}
        onClick={() => onSelect(ALL)}
        name="Toutes"
        count={total}
        icon={
          <span className="flex h-[44px] w-[56px] items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <LibraryBig size={24} />
          </span>
        }
      />
      <Tile
        active={selected === UNSORTED}
        onClick={() => onSelect(UNSORTED)}
        name="Non rangées"
        count={unsorted}
        icon={<FolderIcon color="#9A97A8" muted />}
        onDropCard={(id) => onDropCard(id, undefined)}
      />
      {folders.map((f) => (
        <Tile
          key={f.id}
          active={selected === f.id}
          onClick={() => onSelect(f.id)}
          name={f.name}
          count={counts.get(f.id) ?? 0}
          icon={<FolderIcon color={f.color} />}
          onDropCard={(id) => onDropCard(id, f.id)}
        />
      ))}
      <button
        type="button"
        onClick={onNew}
        className="flex w-[112px] shrink-0 flex-col items-center justify-center rounded-[22px] border-2 border-dashed border-line px-2 py-3 text-muted transition hover:border-accent/50 hover:text-accent active:scale-[0.97]"
      >
        <FolderPlus size={26} strokeWidth={1.6} />
        <span className="mt-2 text-[13px] font-medium">Nouveau dossier</span>
      </button>
      {imports.length > 0 && (
        <>
          <span className="my-3 w-px shrink-0 bg-line" aria-hidden />
          {imports.map((im) => (
            <Tile
              key={im.id}
              active={selected === `imp:${im.id}`}
              onClick={() => onSelect(`imp:${im.id}`)}
              name={im.name}
              count={importCounts?.get(im.id) ?? 0}
              icon={
                <span className="flex h-[44px] w-[56px] items-center justify-center rounded-2xl border border-dashed border-accent/40 bg-accent-soft/50 text-accent">
                  <FileSpreadsheet size={22} />
                </span>
              }
            />
          ))}
        </>
      )}
    </div>
  );
}

const LOCKED_FOLDER =
  'Dossier Rhetor : il ne peut être ni renommé ni supprimé. Tu peux changer sa couleur.';

/** Créer ou modifier un dossier : nom + couleur pastel (+ suppression). */
export function FolderEditor({
  folder,
  open,
  onClose,
  onCreated,
}: {
  folder?: Folder;
  open: boolean;
  onClose: () => void;
  onCreated?: (f: Folder) => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(FOLDER_COLORS[0]);
  /** Dossier des cartes Rhetor par défaut : ni renommé, ni supprimé (couleur libre). */
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (open) {
      setName(folder?.name ?? '');
      setColor(folder?.color ?? FOLDER_COLORS[Math.floor(Math.random() * FOLDER_COLORS.length)]);
    }
    setLocked(false);
    if (open && folder)
      void db.cards
        .where('folderId')
        .equals(folder.id)
        .filter((c) => !!c.builtin)
        .count()
        .then((n) => setLocked(n > 0));
  }, [open, folder]);

  const save = async () => {
    if (!name.trim()) return toast('Donne un nom au dossier.');
    if (!folder && !requirePremium('Créer des dossiers')) return;
    if (folder) await updateFolder(folder.id, locked ? { color } : { name: name.trim(), color });
    else onCreated?.(await createFolder(name, color));
    haptic(8);
    onClose();
  };
  const remove = async () => {
    if (!folder) return;
    if (locked) return toast(LOCKED_FOLDER);
    const n = await db.cards.where('folderId').equals(folder.id).count();
    const choice = n
      ? await choiceDialog({
          title: `Supprimer « ${folder.name} » ?`,
          message: `Ce dossier contient ${plural(n, 'carte')}.`,
          choices: [
            {
              value: 'folder',
              label: 'Supprimer le dossier seulement',
              hint: 'Ses cartes retournent dans « Non rangées ».',
            },
            {
              value: 'all',
              label: `Supprimer le dossier et ses ${plural(n, 'carte')}`,
              hint: 'Les cartes sont effacées de ta collection.',
              danger: true,
            },
          ],
        })
      : (await confirmDialog({
            title: `Supprimer « ${folder.name} » ?`,
            message: 'Ce dossier est vide.',
            confirmLabel: 'Supprimer',
            danger: true,
          }))
        ? 'folder'
        : null;
    if (!choice) return;
    const undo = await deleteFolder(folder.id, choice === 'all');
    undoToast(
      choice === 'all'
        ? `Dossier et ${plural(n, 'carte supprimée', 'cartes supprimées')}`
        : n
          ? 'Dossier supprimé, cartes conservées'
          : 'Dossier supprimé',
      undo,
    );
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} title={folder ? 'Modifier le dossier' : 'Nouveau dossier'}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="flex justify-center py-2">
          <FolderIcon color={color} size={88} />
        </div>
        <div>
          <label className="label" htmlFor="fname">
            Nom
          </label>
          <input
            id="fname"
            className="input"
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            placeholder="ex. Émotions, Nature, Travail"
            autoFocus={!locked}
            readOnly={locked}
            aria-readonly={locked}
          />
          {locked && (
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-muted">
              <Lock size={14} className="shrink-0" /> {LOCKED_FOLDER}
            </p>
          )}
        </div>
        <div>
          <span className="label">Couleur</span>
          <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Couleur du dossier">
            {FOLDER_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={c === color}
                aria-label={c}
                onClick={() => setColor(c)}
                className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-90 ${c === color ? 'ring-2 ring-offset-2 ring-offset-elevated' : ''}`}
                style={{ background: c, ['--tw-ring-color' as string]: c }}
              >
                {c === color && <Check size={16} className="text-white drop-shadow" />}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-3">
          {folder && !locked && (
            <button
              type="button"
              className="btn bg-danger/10 px-4 text-danger"
              onClick={remove}
              aria-label="Supprimer le dossier"
            >
              <Trash2 size={18} />
            </button>
          )}
          <button type="submit" className="btn-primary flex-1">
            <Check size={18} /> {folder ? 'Enregistrer' : 'Créer le dossier'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Choisir le dossier de destination (déplacement de cartes). */
export function FolderPicker({
  open,
  folders,
  current,
  count,
  onClose,
  onPick,
}: {
  open: boolean;
  folders: Folder[];
  current?: string | null;
  count: number;
  onClose: () => void;
  onPick: (folderId: string | undefined) => void;
}) {
  const [creating, setCreating] = useState(false);
  return (
    <>
      <Sheet
        open={open && !creating}
        onClose={onClose}
        title={`Déplacer ${plural(count, 'carte')} vers…`}
      >
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {folders.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => onPick(f.id)}
              className={`flex flex-col items-center rounded-2xl p-3 transition active:scale-95 ${current === f.id ? 'bg-accent-soft ring-2 ring-accent/40' : 'hover:bg-ink/[0.04]'}`}
            >
              <FolderIcon color={f.color} size={48} />
              <span className="mt-1.5 line-clamp-2 text-[13px] font-medium">{f.name}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => onPick(undefined)}
            className={`flex flex-col items-center rounded-2xl p-3 transition active:scale-95 ${current === null ? 'bg-accent-soft ring-2 ring-accent/40' : 'hover:bg-ink/[0.04]'}`}
          >
            <FolderIcon color="#9A97A8" size={48} muted />
            <span className="mt-1.5 text-[13px] font-medium">Non rangées</span>
          </button>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line p-3 text-muted transition hover:text-accent active:scale-95"
          >
            <FolderPlus size={26} strokeWidth={1.6} />
            <span className="mt-1.5 text-[13px] font-medium">Nouveau</span>
          </button>
        </div>
      </Sheet>
      <FolderEditor
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(f) => {
          setCreating(false);
          onPick(f.id);
        }}
      />
    </>
  );
}

/** Rangement par l'IA : proposition dossier par dossier, modifiable, puis « Appliquer ». */
export function SortSheet({
  open,
  cards,
  onClose,
}: {
  open: boolean;
  cards: Card[];
  onClose: () => void;
}) {
  const [groups, setGroups] = useState<SortGroup[] | null>(null);
  const [progress, setProgress] = useState<[number, number]>([0, 0]);
  const [error, setError] = useState<unknown>(null);
  const [left, setLeft] = useState<string[]>([]);
  const byId = new Map(cards.map((c) => [c.id, c]));

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setGroups(null);
    setError(null);
    setLeft([]);
    setProgress([0, cards.length]);
    proposeSort(cards, (d, t) => alive && setProgress([d, t]))
      .then((g) => {
        if (!alive) return;
        setGroups(g);
        const placed = new Set(g.flatMap((x) => x.cardIds));
        setLeft(cards.filter((c) => !placed.has(c.id)).map((c) => c.id));
      })
      .catch((e) => alive && setError(e));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const removeCard = (gKey: string, id: string) => {
    setGroups(
      (gs) =>
        gs?.map((g) =>
          g.key === gKey ? { ...g, cardIds: g.cardIds.filter((x) => x !== id) } : g,
        ) ?? null,
    );
    setLeft((l) => [...l, id]);
  };
  const rename = (gKey: string, name: string) =>
    setGroups((gs) => gs?.map((g) => (g.key === gKey ? { ...g, name } : g)) ?? null);
  const moveTo = (fromKey: string, id: string, toKey: string) =>
    setGroups(
      (gs) =>
        gs?.map((g) => {
          if (g.key === fromKey) return { ...g, cardIds: g.cardIds.filter((x) => x !== id) };
          if (g.key === toKey) return { ...g, cardIds: [...g.cardIds, id] };
          return g;
        }) ?? null,
    );

  const apply = async () => {
    if (!groups) return;
    const n = await applySort(groups.filter((g) => g.name.trim()));
    haptic([6, 30, 6]);
    toast(`${plural(n, 'carte rangée', 'cartes rangées')}`, { tone: 'succes' });
    onClose();
  };

  const total = groups?.reduce((a, g) => a + g.cardIds.length, 0) ?? 0;

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Ranger avec l’IA"
      wide
      footer={
        groups && (
          <div className="flex gap-3">
            <button className="btn-ghost flex-1 bg-ink/5" onClick={onClose}>
              Annuler
            </button>
            <button className="btn-primary flex-1" onClick={apply} disabled={!total}>
              <Check size={18} /> Appliquer ({total})
            </button>
          </div>
        )
      }
    >
      {!groups && !error && (
        <div className="py-10 text-center" role="status">
          <Wand2 size={28} className="mx-auto mb-5 animate-pulse text-accent" />
          <ProgressBar
            pct={progress[1] ? Math.round(5 + (progress[0] / progress[1]) * 90) : 0}
            label="L’IA trie tes cartes par thème…"
            detail={`${progress[0]} sur ${plural(progress[1], 'carte')}`}
          />
        </div>
      )}
      {error !== null && <AIErrorPanel error={error} />}
      {groups && (
        <div className="space-y-4">
          <p className="text-[14px] text-muted">
            Vérifie la proposition. Touche une carte pour la retirer, renomme les nouveaux dossiers
            si tu veux.
          </p>
          {groups.map((g) => (
            <section key={g.key} className="rounded-2xl bg-ink/[0.03] p-4">
              <div className="flex items-center gap-3">
                <FolderIcon
                  color={g.color ?? FOLDER_COLORS[(g.key.length * 3) % FOLDER_COLORS.length]}
                  size={40}
                />
                {g.isNew ? (
                  <input
                    className="input min-h-[38px] flex-1 py-1 text-[15px] font-medium"
                    value={g.name}
                    onChange={(e) => rename(g.key, e.target.value)}
                    aria-label="Nom du nouveau dossier"
                  />
                ) : (
                  <span className="flex-1 text-[15px] font-semibold">{g.name}</span>
                )}
                {g.isNew && (
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-accent">
                    nouveau
                  </span>
                )}
                <span className="text-[13px] tabular-nums text-muted">{g.cardIds.length}</span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                <AnimatePresence initial={false}>
                  {g.cardIds.map((id) => (
                    <motion.li
                      key={id}
                      layout
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={spring}
                      className="flex items-center gap-1 rounded-full bg-surface py-1 pl-3 pr-1 text-[13.5px] shadow-soft"
                    >
                      <span className="term-font text-term">{byId.get(id)?.term ?? id}</span>
                      <span
                        className="relative flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-ink/5"
                        title="Changer de dossier"
                      >
                        <FolderInput size={13} />
                        <select
                          className="absolute inset-0 cursor-pointer opacity-0"
                          aria-label={`Changer le dossier de ${byId.get(id)?.term}`}
                          value={g.key}
                          onChange={(e) => moveTo(g.key, id, e.target.value)}
                        >
                          {groups.map((x) => (
                            <option key={x.key} value={x.key}>
                              {x.name}
                            </option>
                          ))}
                        </select>
                      </span>
                      <button
                        className="flex h-6 w-6 items-center justify-center rounded-full text-muted hover:bg-ink/5"
                        onClick={() => removeCard(g.key, id)}
                        aria-label={`Laisser ${byId.get(id)?.term} non rangée`}
                      >
                        <X size={13} />
                      </button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </section>
          ))}
          {left.length > 0 && (
            <section className="rounded-2xl border border-dashed border-line p-4">
              <div className="flex items-center gap-2 text-[14px] font-medium text-muted">
                <Undo2 size={16} /> Restent non rangées ({left.length})
              </div>
              <p className="mt-2 text-[13px] text-muted">
                {left
                  .map((id) => byId.get(id)?.term)
                  .filter(Boolean)
                  .join(', ')}
              </p>
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
}

/** Bandeau « N cartes non rangées · Ranger avec l'IA ». */
export function SortBanner({ count, onSort }: { count: number; onSort: () => void }) {
  if (!count) return null;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl bg-accent-soft/60 px-4 py-3 text-[14px]">
      <Sparkles size={18} className="shrink-0 text-accent" />
      <span className="flex-1">{plural(count, 'carte non rangée', 'cartes non rangées')}</span>
      <AIButton className="btn-primary min-h-[36px] px-3 text-[13px]" onClick={onSort}>
        Ranger avec l’IA
      </AIButton>
    </div>
  );
}

export { moveCards };
