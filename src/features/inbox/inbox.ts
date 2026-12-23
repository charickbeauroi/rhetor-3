/**
 * Cartes envoyées par l'équipe Rhetor (séries publiées depuis l'espace admin).
 * - Une période va du lendemain du 30 (ou du dernier jour d'un mois plus court) au 30 suivant :
 *   les cartes non enregistrées disparaissent à la fin du 30 de chaque mois.
 * - Les séries sont gardées sur l'appareil pour rester visibles hors ligne.
 * - « Enregistrer » copie la carte dans la collection, dossier « Cartes reçues ».
 */
import { create } from 'zustand';
import { db } from '@/db/db';
import type { Card } from '@/db/types';
import { newCard } from '@/db/defaults';
import { saveCard } from '@/db/repo';
import { normalizeTerm } from '@/lib/normalize';
import { createFolder } from '@/features/collection/folders';
import { STORAGE_PREFIX } from '@/sync/app';
import { currentUser, fetchSeries, type Series } from '@/sync/cloud';

export const INBOX_FOLDER = 'Cartes reçues';
/** Étiquette des cartes enregistrées depuis les cartes reçues (elles peuvent être ailleurs). */
export const INBOX_TAG = 'reçue';
/** Les pièges (Rhetor II) vont dans le dossier de leur catégorie, pas dans « Cartes reçues ». */
const ownFolder = (c: { kind?: string }) => c.kind === 'piege';
const CACHE_KEY = `${STORAGE_PREFIX}-inbox`;

/** Lendemain du 30 du mois (ou du dernier jour d'un mois plus court), à minuit. */
function boundary(y: number, m: number): number {
  const days = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(30, days) + 1).getTime();
}

/** Début de la période en cours : lendemain du dernier « 30 » passé, à minuit (heure locale). */
export function periodStart(now = new Date()): number {
  const y = now.getFullYear();
  const m = now.getMonth();
  const b = boundary(y, m);
  return b <= now.getTime() ? b : boundary(m === 0 ? y - 1 : y, m === 0 ? 11 : m - 1);
}

/** Dernier jour de la période en cours (le 30, ou le dernier jour d'un mois plus court). */
export function periodEnd(now = new Date()): Date {
  const y = now.getFullYear();
  const m = now.getMonth();
  const next = boundary(y, m) > now.getTime() ? boundary(y, m) : boundary(y, m + 1);
  return new Date(next - 86_400_000);
}

export interface InboxItem {
  key: string;
  seriesId: string;
  seriesTitle: string;
  publishAt: number;
  card: Card;
}

interface InboxState {
  items: InboxItem[];
  loading: boolean;
  error?: string;
  refresh(): Promise<void>;
}

function toItems(series: Series[]): InboxItem[] {
  const start = periodStart();
  return series
    .filter((s) => s.publishAt >= start)
    .sort((a, b) => b.publishAt - a.publishAt)
    .flatMap((s) =>
      s.cards
        .filter((c) => typeof c.term === 'string' && c.term)
        .map((c, i) => ({
          key: `${s.id}:${String(c.id ?? i)}`,
          seriesId: s.id,
          seriesTitle: s.title,
          publishAt: s.publishAt,
          card: { ...(c as unknown as Card), id: `inbox-${s.id}-${String(c.id ?? i)}` },
        })),
    );
}

function readCache(): Series[] {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as {
      uid?: string;
      series?: Series[];
    } | null;
    return c && c.uid === currentUser()?.uid ? (c.series ?? []) : [];
  } catch {
    return [];
  }
}

export const useInbox = create<InboxState>((set) => ({
  items: toItems(readCache()),
  loading: false,
  refresh: async () => {
    const uid = currentUser()?.uid;
    if (!uid) return set({ items: [] });
    set({ items: toItems(readCache()) });
    if (!navigator.onLine) return;
    set({ loading: true, error: undefined });
    try {
      const series = await fetchSeries(periodStart());
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, series }));
      } catch {
        /* stockage plein : on garde l'affichage */
      }
      set({ items: toItems(series), loading: false });
    } catch (e) {
      set({ loading: false, error: e instanceof Error ? e.message : String(e) });
    }
  },
}));

async function inboxFolderId(): Promise<string> {
  const key = normalizeTerm(INBOX_FOLDER);
  const existing = (await db.folders.toArray()).find((f) => normalizeTerm(f.name) === key);
  return (existing ?? (await createFolder(INBOX_FOLDER))).id;
}

/** Ajoute la carte à la collection, ou la retire si elle y est déjà (depuis « Cartes reçues »). */
export async function toggleInboxSave(item: InboxItem): Promise<'saved' | 'removed' | 'duplicate'> {
  const n = normalizeTerm(item.card.term);
  const same = await db.cards.filter((c) => normalizeTerm(c.term) === n).toArray();
  if (same.length) {
    const folderId = await inboxFolderId();
    const mine = same.find((c) => c.folderId === folderId || c.tags?.includes(INBOX_TAG));
    if (!mine) return 'duplicate';
    await db.cards.delete(mine.id);
    return 'removed';
  }
  const raw = { ...(item.card as unknown as Record<string, unknown>) };
  for (const k of ['id', 'srs', 'stats', 'folderId', 'favorite', 'createdAt', 'updatedAt'])
    delete raw[k];
  const card = newCard({
    ...(raw as Partial<Card>),
    term: item.card.term,
    folderId: ownFolder(item.card) ? undefined : await inboxFolderId(),
    tags: [...new Set([...(item.card.tags ?? []), INBOX_TAG])],
    source: 'manuel',
  });
  await saveCard(card, true);
  return 'saved';
}
