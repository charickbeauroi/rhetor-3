/** Imports Excel/CSV : une catégorie à part des dossiers (« Import 1 », « Import 2 »…). */
import { db } from '@/db/db';
import type { ImportBatch } from '@/db/types';
import { uid } from '@/lib/id';

export async function nextImportNumber(): Promise<number> {
  const all = await db.imports.toArray();
  return all.reduce((n, i) => Math.max(n, i.number), 0) + 1;
}

export async function createImport(name: string, fileName?: string): Promise<ImportBatch> {
  const now = Date.now();
  const number = await nextImportNumber();
  const batch: ImportBatch = {
    id: uid(),
    name: name.trim() || `Import ${number}`,
    number,
    fileName,
    createdAt: now,
    updatedAt: now,
  };
  await db.imports.put(batch);
  return batch;
}

export async function renameImport(id: string, name: string) {
  const n = name.trim();
  if (n) await db.imports.update(id, { name: n.slice(0, 40), updatedAt: Date.now() });
}

/**
 * Supprime l'import. `withCards` : ses cartes sont supprimées aussi ; sinon elles restent
 * dans leurs dossiers. Renvoie une fonction qui annule l'opération.
 */
export async function deleteImport(id: string, withCards = false): Promise<() => Promise<void>> {
  const batch = await db.imports.get(id);
  const cards = await db.cards.where('importId').equals(id).toArray();
  await db.transaction('rw', db.imports, db.cards, async () => {
    if (withCards) await db.cards.bulkDelete(cards.filter((c) => !c.builtin).map((c) => c.id));
    else
      await db.cards
        .where('importId')
        .equals(id)
        .modify((c) => {
          delete c.importId;
          c.updatedAt = Date.now();
        });
    await db.imports.delete(id);
  });
  return async () => {
    const now = Date.now();
    await db.transaction('rw', db.imports, db.cards, async () => {
      if (batch) await db.imports.put({ ...batch, updatedAt: now });
      await db.cards.bulkPut(cards.map((c) => ({ ...c, importId: id, updatedAt: now })));
    });
  };
}
