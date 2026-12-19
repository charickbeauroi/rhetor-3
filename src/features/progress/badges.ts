import type { BadgeId, BadgeRecord, DailyStat, GameSession } from '@/db/types';
import { DAY } from '@/lib/dates';
import { computeStreak } from '@/lib/streak';
import { levelOf, LEVELS, ORATEUR, RHETEUR } from './levels';

export type Rank = 'bronze' | 'argent' | 'or' | 'amethyste' | 'platine' | 'trophee';
export const RANK_LABEL: Record<Rank, string> = {
  bronze: 'Bronze',
  argent: 'Argent',
  or: 'Or',
  amethyste: 'Améthyste',
  platine: 'Platine',
  trophee: 'Trophée',
};

export interface BadgeDef {
  id: BadgeId;
  name: string;
  rank: Rank;
  criterion: string;
  /** Comment il se perd (absent : ne se perd jamais). */
  loss?: string;
}

export const BADGES: BadgeDef[] = [
  {
    id: 'b1',
    name: 'Étincelle',
    rank: 'bronze',
    criterion: 'Réussir ton premier examen (80 % ou plus).',
  },
  {
    id: 'b2',
    name: 'Flamme',
    rank: 'bronze',
    criterion: '7 jours d’affilée avec une activité.',
    loss: 'Se perd si la série est rompue.',
  },
  {
    id: 'b3',
    name: 'Plume',
    rank: 'argent',
    criterion: '50 cartes dans ta collection.',
    loss: 'Se perd sous 50 cartes.',
  },
  {
    id: 'b4',
    name: 'Lauriers',
    rank: 'or',
    criterion: '5 examens réussis (80 % ou plus) d’affilée.',
    loss: 'Se perd dès qu’un examen passe sous 80 %.',
  },
  {
    id: 'b5',
    name: 'Bibliothèque',
    rank: 'or',
    criterion: '200 cartes et 5 dossiers.',
    loss: 'Se perd sous 200 cartes ou 5 dossiers.',
  },
  {
    id: 'b6',
    name: 'Constance',
    rank: 'amethyste',
    criterion: '30 jours d’affilée.',
    loss: 'Se perd si la série est rompue.',
  },
  {
    id: 'b7',
    name: 'Perfection',
    rank: 'amethyste',
    criterion: '3 examens parfaits (100 %) en 7 jours.',
    loss: 'Se perd s’il y en a moins de 3 sur les 7 derniers jours.',
  },
  {
    id: 'b8',
    name: 'Orateur',
    rank: 'platine',
    criterion: 'Niveau Orateur et 90 % de réussite aux examens sur 30 jours.',
    loss: 'Se perd si la réussite sur 30 jours passe sous 90 %.',
  },
  {
    id: 'b9',
    name: 'Rhetor',
    rank: 'trophee',
    criterion: 'Niveau Rhéteur, 60 jours d’affilée et 90 % de réussite sur 30 jours.',
    loss: 'Se perd si un seul critère n’est plus tenu.',
  },
];

export const badgeById = (id: BadgeId) => BADGES.find((b) => b.id === id)!;
export const badgeImage = (id: BadgeId) => `/badges/${id}.svg`;

export interface ProgressInput {
  stats: DailyStat[];
  exams: GameSession[];
  cardCount: number;
  folderCount: number;
  now?: number;
}

export interface Snapshot {
  points: number;
  streak: number;
  /** Réussite aux examens sur 30 jours (0–1), ou null sans examen. */
  success30: number | null;
  /** Critère rempli en ce moment, pour chaque badge. */
  met: Record<BadgeId, boolean>;
  /** Avancement vers chaque critère, pour l'afficher sous les badges. */
  parts: Record<BadgeId, Part[]>;
}

/** Une partie d'un critère : valeur actuelle, cible et unité (« 12 / 50 cartes »). */
export interface Part {
  value: number;
  target: number;
  unit: string;
  /** Pourcentage : affiché « 72 % / 90 % ». */
  percent?: boolean;
}

const nf = (n: number) => n.toLocaleString('fr-FR');
export function formatPart(p: Part): string {
  if (p.percent) return `${Math.round(p.value)} % / ${p.target} %${p.unit ? ` ${p.unit}` : ''}`;
  return `${nf(Math.min(p.value, p.target))} / ${nf(p.target)} ${p.unit}`;
}
const done = (p: Part) => p.value >= p.target;
/** La partie à montrer en premier : la première pas encore remplie. */
export const mainPart = (parts: Part[]) => parts.find((p) => !done(p)) ?? parts[parts.length - 1];
/** Avancement global, de 0 à 1 (moyenne des parties). */
export const partsRatio = (parts: Part[]) =>
  parts.length
    ? parts.reduce((n, p) => n + Math.min(1, p.target ? p.value / p.target : 0), 0) / parts.length
    : 0;

const pct = (g: GameSession) => (g.total ? g.correct / g.total : 0);

export function snapshot({
  stats,
  exams,
  cardCount,
  folderCount,
  now = Date.now(),
}: ProgressInput): Snapshot {
  const points = stats.reduce((n, s) => n + (s.points ?? 0), 0);
  const streak = computeStreak(stats, new Date(now));
  const sorted = exams.filter((e) => e.kind === 'examen').sort((a, b) => a.date - b.date);
  const last30 = sorted.filter((e) => e.date >= now - 30 * DAY);
  const tot30 = last30.reduce((n, e) => n + e.total, 0);
  const success30 = tot30 ? last30.reduce((n, e) => n + e.correct, 0) / tot30 : null;
  let run = 0;
  for (let i = sorted.length - 1; i >= 0 && pct(sorted[i]) >= 0.8; i--) run++;
  const perfect7 = sorted.filter((e) => e.date >= now - 7 * DAY && pct(e) === 1).length;
  const level = levelOf(points).index;
  const good30 = success30 !== null && success30 >= 0.9;
  const s30 = Math.round((success30 ?? 0) * 100);
  const passed = sorted.filter((e) => pct(e) >= 0.8).length;
  const parts: Record<BadgeId, Part[]> = {
    b1: [{ value: Math.min(passed, 1), target: 1, unit: 'examen réussi' }],
    b2: [{ value: streak, target: 7, unit: 'jours' }],
    b3: [{ value: cardCount, target: 50, unit: 'cartes' }],
    b4: [{ value: run, target: 5, unit: 'examens d’affilée' }],
    b5: [
      { value: cardCount, target: 200, unit: 'cartes' },
      { value: folderCount, target: 5, unit: 'dossiers' },
    ],
    b6: [{ value: streak, target: 30, unit: 'jours' }],
    b7: [{ value: perfect7, target: 3, unit: 'examens parfaits' }],
    b8: [
      { value: points, target: LEVELS[ORATEUR].min, unit: 'points' },
      { value: s30, target: 90, unit: 'de réussite', percent: true },
    ],
    b9: [
      { value: points, target: LEVELS[RHETEUR].min, unit: 'points' },
      { value: streak, target: 60, unit: 'jours' },
      { value: s30, target: 90, unit: 'de réussite', percent: true },
    ],
  };
  return {
    parts,
    points,
    streak,
    success30,
    met: {
      b1: sorted.some((e) => pct(e) >= 0.8),
      b2: streak >= 7,
      b3: cardCount >= 50,
      b4: run >= 5,
      b5: cardCount >= 200 && folderCount >= 5,
      b6: streak >= 30,
      b7: perfect7 >= 3,
      b8: level >= ORATEUR && good30,
      b9: level >= RHETEUR && streak >= 60 && good30,
    },
  };
}

export type BadgeState = 'obtenu' | 'perdu' | 'verrouille';

/**
 * Compare le critère du moment avec l'historique. Renvoie le nouvel historique et les
 * changements : badges gagnés (ou reconquis) et badges perdus.
 */
export function reconcile(
  met: Record<BadgeId, boolean>,
  history: Partial<Record<BadgeId, BadgeRecord>>,
  now = Date.now(),
) {
  const next: Partial<Record<BadgeId, BadgeRecord>> = { ...history };
  const gained: BadgeId[] = [];
  const lost: BadgeId[] = [];
  for (const b of BADGES) {
    const h = history[b.id];
    if (met[b.id]) {
      if (!h) {
        next[b.id] = { firstAt: now, lastAt: now };
        gained.push(b.id);
      } else if (h.lostAt) {
        next[b.id] = { firstAt: h.firstAt, lastAt: now };
        gained.push(b.id);
      }
    } else if (h && !h.lostAt && b.loss) {
      next[b.id] = { ...h, lostAt: now };
      lost.push(b.id);
    }
  }
  return { next, gained, lost, changed: gained.length > 0 || lost.length > 0 };
}

export function stateOf(id: BadgeId, history: Partial<Record<BadgeId, BadgeRecord>>): BadgeState {
  const h = history[id];
  if (!h) return 'verrouille';
  return h.lostAt ? 'perdu' : 'obtenu';
}
