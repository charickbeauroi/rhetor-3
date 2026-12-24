import type { Card, Folder } from '@/db/types';

/** Classement des dossiers dans Ma collection. */
export type FolderSort = 'activite' | 'recent' | 'alpha' | 'perso';

export const FOLDER_SORT_LABEL: Record<FolderSort, string> = {
  activite: 'Activité récente',
  recent: 'Création récente',
  alpha: 'Alphabétique',
  perso: 'Mon ordre',
};

const KEY = 'rhetor.dossiers.tri';

export function loadFolderSort(): FolderSort {
  try {
    const v = localStorage.getItem(KEY);
    if (v && v in FOLDER_SORT_LABEL) return v as FolderSort;
  } catch {
    /* stockage indisponible */
  }
  return 'activite';
}

export function saveFolderSort(s: FolderSort) {
  try {
    localStorage.setItem(KEY, s);
  } catch {
    /* stockage indisponible */
  }
}

/** Trie les dossiers : « activité » = date de la carte la plus récente qu'il contient. */
export function sortFolders(folders: Folder[], cards: Card[], sort: FolderSort): Folder[] {
  if (sort === 'perso') return folders;
  const coll = new Intl.Collator('fr');
  if (sort === 'alpha') return [...folders].sort((a, b) => coll.compare(a.name, b.name));
  if (sort === 'recent') return [...folders].sort((a, b) => b.createdAt - a.createdAt);
  const last = new Map<string, number>();
  for (const c of cards)
    if (c.folderId) last.set(c.folderId, Math.max(last.get(c.folderId) ?? 0, c.createdAt));
  return [...folders].sort(
    (a, b) => (last.get(b.id) ?? b.createdAt) - (last.get(a.id) ?? a.createdAt),
  );
}
