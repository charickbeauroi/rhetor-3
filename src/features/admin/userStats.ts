import type { BadgeId, BadgeRecord, DailyStat, GameSession } from '@/db/types';
import { DAY, todayKey } from '@/lib/dates';
import { bestStreak, computeStreak } from '@/lib/streak';
import { BADGES, snapshot, stateOf, type BadgeState } from '@/features/progress/badges';
import { levelOf, type LevelInfo } from '@/features/progress/levels';
import type { CloudRow } from '@/sync/cloud';
import type { AppId } from '@/sync/admin';

/** Libellés des trois apps, pour lire les données d'un compte dans n'importe laquelle. */
interface AppInfo {
  name: string;
  kinds: Record<string, string>;
  levels: Record<string, string>;
}

export const APP_INFO: Record<AppId, AppInfo> = {
  r1: {
    name: 'Rhetor I',
    kinds: { mot: 'Mots', expression: 'Expressions' },
    levels: { courant: 'Courant', soutenu: 'Soutenu', litteraire: 'Littéraire', rare: 'Rare' },
  },
  r2: {
    name: 'Rhetor II',
    kinds: { mot: 'Mots', expression: 'Phrases', piege: 'Pièges' },
    levels: { courant: 'Courant', familier: 'Familier', argot: 'Argot', vulgaire: 'Vulgaire' },
  },
  r3: {
    name: 'Rhetor III',
    kinds: { citation: 'Citations', formule: 'Formules', technique: 'Techniques' },
    levels: {
      courant: 'Courant',
      soutenu: 'Soutenu',
      solennel: 'Solennel',
      litteraire: 'Littéraire',
    },
  },
};

export interface UserCard {
  id: string;
  term: string;
  definition: string;
  kind: string;
  level: string;
  favorite: boolean;
  folder?: string;
  createdAt: number;
  seen: number;
  correct: number;
  wrong: number;
}

export interface UserStats {
  cards: UserCard[];
  byKind: [string, number][];
  byLevel: [string, number][];
  folders: { name: string; count: number }[];
  favorites: number;
  points: number;
  level: LevelInfo;
  streak: number;
  best: number;
  success30: number | null;
  exams: number;
  games: number;
  reviewed: number;
  activeDays30: number;
  lastActivity?: string;
  badges: { id: BadgeId; name: string; rank: string; state: BadgeState }[];
  /** Points des 30 derniers jours, du plus ancien au plus récent. */
  points30: number[];
}

type Labels = Record<string, string>;

function count(keys: string[], labels: Labels) {
  const m = new Map<string, number>();
  for (const k of keys) m.set(labels[k] ?? k, (m.get(labels[k] ?? k) ?? 0) + 1);
  const out = [...m.entries()];
  out.sort((a, b) => b[1] - a[1]);
  return out;
}

export function userStats(rows: CloudRow[], app: AppId, now = Date.now()): UserStats {
  const info = APP_INFO[app];
  const of = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.data!);
  const folderRows = of('folders') as { id: string; name: string }[];
  const folderName = new Map(folderRows.map((f) => [f.id, f.name]));
  const cards: UserCard[] = (of('cards') as Record<string, unknown>[]).map((c) => {
    const st = (c.stats ?? {}) as { seen?: number; correct?: number; wrong?: number };
    return {
      id: String(c.id ?? ''),
      term: String(c.term ?? ''),
      definition: String(c.definition ?? ''),
      kind: String(c.kind ?? ''),
      level: String(c.level ?? ''),
      favorite: c.favorite === true,
      folder: c.folderId ? folderName.get(String(c.folderId)) : undefined,
      createdAt: Number(c.createdAt ?? 0),
      seen: st.seen ?? 0,
      correct: st.correct ?? 0,
      wrong: st.wrong ?? 0,
    };
  });
  cards.sort((a, b) => b.createdAt - a.createdAt);
  const stats = of('dailyStats') as unknown as DailyStat[];
  const sessions = of('gameSessions') as unknown as GameSession[];
  type Saved = { badges?: Partial<Record<BadgeId, BadgeRecord>> };
  const settings = of('settings')[0] as Saved | undefined;
  const snap = snapshot({
    stats,
    exams: sessions,
    cardCount: cards.length,
    folderCount: folderRows.length,
    now,
  });
  const history = settings?.badges ?? {};
  const byDate = new Map(stats.map((s) => [s.date, s]));
  const points30: number[] = [];
  for (let k = 29; k >= 0; k--) {
    const day = todayKey(new Date(now - k * DAY));
    points30.push(byDate.get(day)?.points ?? 0);
  }
  const since30 = todayKey(new Date(now - 29 * DAY));
  const active = stats.filter((s) => (s.reviewed || s.added || s.points) && s.date >= since30);
  const dates = stats
    .filter((s) => s.reviewed || s.added || s.points)
    .map((s) => s.date)
    .sort();
  const kindKeys = cards.map((c) => c.kind);
  const levelKeys = cards.map((c) => c.level);
  const folderCounts = new Map<string, number>();
  for (const c of cards)
    if (c.folder) folderCounts.set(c.folder, (folderCounts.get(c.folder) ?? 0) + 1);
  return {
    cards,
    byKind: count(kindKeys, info.kinds),
    byLevel: count(levelKeys, info.levels),
    folders: folderRows
      .map((f) => ({ name: f.name, count: folderCounts.get(f.name) ?? 0 }))
      .sort((a, b) => b.count - a.count),
    favorites: cards.filter((c) => c.favorite).length,
    points: snap.points,
    level: levelOf(snap.points),
    streak: computeStreak(stats, new Date(now)),
    best: bestStreak(stats),
    success30: snap.success30,
    exams: sessions.filter((s) => s.kind === 'examen').length,
    games: sessions.length,
    reviewed: stats.reduce((n, s) => n + (s.reviewed ?? 0), 0),
    activeDays30: active.length,
    lastActivity: dates[dates.length - 1],
    badges: BADGES.map((b) => ({
      id: b.id,
      name: b.name,
      rank: b.rank,
      state: stateOf(b.id, history),
    })),
    points30,
  };
}

/** « à l'instant », « il y a 3 h », « hier », « le 12 déc. ». */
export function ago(ts?: number, now = Date.now()): string {
  if (!ts) return 'jamais';
  const d = now - ts;
  if (d < 60_000) return 'à l’instant';
  if (d < 3_600_000) return `il y a ${Math.floor(d / 60_000)} min`;
  if (d < DAY) return `il y a ${Math.floor(d / 3_600_000)} h`;
  if (d < 2 * DAY) return 'hier';
  if (d < 7 * DAY) return `il y a ${Math.floor(d / DAY)} j`;
  return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
