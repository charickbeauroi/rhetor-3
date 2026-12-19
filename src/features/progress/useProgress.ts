import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '@/db/db';
import { snapshot, type Snapshot } from './badges';
import { levelOf, type LevelInfo } from './levels';

export interface Progress extends Snapshot {
  level: LevelInfo;
}

/** Points, série, réussite et critères des badges, recalculés à chaque changement. */
export function useProgress(): Progress | undefined {
  const data = useLiveQuery(async () => {
    const [stats, exams, cardCount, folderCount] = await Promise.all([
      db.dailyStats.toArray(),
      db.gameSessions.toArray(),
      db.cards.count(),
      db.folders.count(),
    ]);
    return { stats, exams, cardCount, folderCount };
  }, []);
  return useMemo(() => {
    if (!data) return undefined;
    const s = snapshot(data);
    return { ...s, level: levelOf(s.points) };
  }, [data]);
}
