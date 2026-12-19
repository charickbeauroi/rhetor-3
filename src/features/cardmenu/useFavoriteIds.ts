import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '@/db/db';

/** Identifiants des cartes favorites, à jour en direct. */
export function useFavoriteIds(): Set<string> {
  const ids = useLiveQuery(() => db.cards.filter((c) => c.favorite).primaryKeys(), []);
  return useMemo(() => new Set(ids ?? []), [ids]);
}
