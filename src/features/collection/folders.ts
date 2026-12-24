import { db } from '@/db/db';
import type { Folder } from '@/db/types';
import { uid } from '@/lib/id';

/** Teintes pastel des dossiers (effet verre). */
export const FOLDER_COLORS = [
  '#9D8DE6',
  '#7FC8AE',
  '#F2A988',
  '#8DB9E6',
  '#E89CB8',
  '#A9C49A',
  '#E6CC6E',
  '#A9A4C8',
  '#7FC4D6',
  '#D9A0E0',
];

export async function createFolder(name: string, color?: string): Promise<Folder> {
  const count = await db.folders.count();
  const now = Date.now();
  const f: Folder = {
    id: uid(),
    name: name.trim(),
    color: color ?? FOLDER_COLORS[count % FOLDER_COLORS.length],
    order: count,
    createdAt: now,
    updatedAt: now,
  };
  await db.folders.put(f);
  return f;
}

export async function updateFolder(
  id: string,
  patch: Partial<Pick<Folder, 'name' | 'color' | 'order'>>,
) {
  await db.folders.update(id, { ...patch, updatedAt: Date.now() });
}

/**
 * Supprime le dossier. `withCards` : ses cartes sont supprimées aussi ; sinon elles
 * retournent dans « Non rangées ». Renvoie une fonction qui annule l'opération.
 */
export async function deleteFolder(id: string, withCards = false): Promise<() => Promise<void>> {
  const folder = await db.folders.get(id);
  const cards = await db.cards.where('folderId').equals(id).toArray();
  // Dossier des cartes Rhetor par défaut : jamais supprimé.
  if (cards.some((c) => c.builtin)) return async () => {};
  await db.transaction('rw', db.folders, db.cards, async () => {
    if (withCards) {
      await db.cards.bulkDelete(cards.filter((c) => !c.builtin).map((c) => c.id));
      // Les cartes Rhetor par défaut restent, dans « Non rangées ».
      await db.cards
        .where('folderId')
        .equals(id)
        .modify((c) => {
          delete c.folderId;
          c.updatedAt = Date.now();
        });
    } else
      await db.cards
        .where('folderId')
        .equals(id)
        .modify((c) => {
          delete c.folderId;
          c.updatedAt = Date.now();
        });
    await db.folders.delete(id);
  });
  return async () => {
    const now = Date.now();
    await db.transaction('rw', db.folders, db.cards, async () => {
      if (folder) await db.folders.put({ ...folder, updatedAt: now });
      await db.cards.bulkPut(cards.map((c) => ({ ...c, folderId: id, updatedAt: now })));
    });
  };
}

/** Range des cartes dans un dossier (undefined = « Non rangées »). */
export async function moveCards(ids: string[], folderId: string | undefined) {
  await db.transaction('rw', db.cards, async () => {
    for (const id of ids) {
      const c = await db.cards.get(id);
      if (!c) continue;
      const next = { ...c, updatedAt: Date.now() };
      if (folderId) next.folderId = folderId;
      else delete next.folderId;
      await db.cards.put(next);
    }
  });
}
