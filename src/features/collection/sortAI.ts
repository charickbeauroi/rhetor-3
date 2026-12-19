import { countKey } from '@/components/AIProgress';
import { db } from '@/db/db';
import type { Card } from '@/db/types';
import { sortIntoFolders } from '@/ai/services';
import { normalizeTerm } from '@/lib/normalize';
import { createFolder, FOLDER_COLORS, moveCards } from './folders';

const BATCH = 40;

export interface SortGroup {
  key: string;
  name: string;
  /** Dossier existant, ou nouveau dossier proposé par l'IA. */
  folderId?: string;
  color?: string;
  isNew: boolean;
  cardIds: string[];
}

/** Demande à l'IA une proposition de rangement des cartes données (par lots). */
export async function proposeSort(
  cards: Card[],
  onProgress?: (done: number, total: number) => void,
): Promise<SortGroup[]> {
  const folders = await db.folders.orderBy('order').toArray();
  const byName = new Map(folders.map((f) => [normalizeTerm(f.name), f]));
  const groups = new Map<string, SortGroup>();
  let done = 0;
  for (let i = 0; i < cards.length; i += BATCH) {
    const batch = cards.slice(i, i + BATCH);
    // Les dossiers proposés lors des lots précédents comptent comme existants.
    const names = [
      ...folders.map((f) => f.name),
      ...[...groups.values()].filter((g) => g.isNew).map((g) => g.name),
    ];
    const res = await sortIntoFolders(
      batch.map((c) => ({ id: c.id, term: c.term, definition: c.definition })),
      names,
      // Progression réelle : chaque carte rangée apparaît dans la réponse avec sa clé "folder".
      (t) => onProgress?.(done + Math.min(batch.length, countKey(t, '"folder"')), cards.length),
    );
    for (const a of res) {
      const k = normalizeTerm(a.folder);
      if (!k) continue;
      const existing = byName.get(k);
      const newCount = [...groups.values()].filter((x) => x.isNew).length;
      const g = groups.get(k) ?? {
        key: k,
        name: existing?.name ?? a.folder.trim(),
        folderId: existing?.id,
        // Couleur choisie dès la proposition : c'est celle que le dossier gardera.
        color: existing?.color ?? FOLDER_COLORS[(folders.length + newCount) % FOLDER_COLORS.length],
        isNew: !existing,
        cardIds: [],
      };
      g.cardIds.push(a.id);
      groups.set(k, g);
    }
    done += batch.length;
    onProgress?.(done, cards.length);
  }
  return [...groups.values()].sort(
    (a, b) => Number(a.isNew) - Number(b.isNew) || b.cardIds.length - a.cardIds.length,
  );
}

/** Applique la proposition validée : crée les nouveaux dossiers puis range les cartes. */
export async function applySort(groups: SortGroup[]): Promise<number> {
  let moved = 0;
  for (const g of groups) {
    if (!g.cardIds.length) continue;
    const id = g.folderId ?? (await createFolder(g.name, g.color)).id;
    await moveCards(g.cardIds, id);
    moved += g.cardIds.length;
  }
  return moved;
}
