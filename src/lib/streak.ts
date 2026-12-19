import type { DailyStat } from '@/db/types';
import { DAY, todayKey } from './dates';

/** Un jour compte dans la série s'il y a eu au moins une carte révisée (révision ou examen). */
export const isActive = (s: Pick<DailyStat, 'reviewed'>) => s.reviewed > 0;

/**
 * Série en cours : jours actifs consécutifs jusqu'à aujourd'hui. Si aujourd'hui n'est pas
 * encore actif, la série d'hier tient toujours (elle se rompt seulement à minuit).
 */
export function computeStreak(stats: Pick<DailyStat, 'date' | 'reviewed'>[], now = new Date()) {
  const active = new Set(stats.filter(isActive).map((s) => s.date));
  let d = new Date(now);
  if (!active.has(todayKey(d))) d = new Date(d.getTime() - DAY);
  let n = 0;
  while (active.has(todayKey(d))) {
    n++;
    d = new Date(d.getTime() - DAY);
  }
  return n;
}

/** Plus longue série jamais faite. */
export function bestStreak(stats: Pick<DailyStat, 'date' | 'reviewed'>[]) {
  const days = [...new Set(stats.filter(isActive).map((s) => s.date))].sort();
  let best = 0;
  let cur = 0;
  let prev = '';
  for (const d of days) {
    const p = new Date(`${d}T12:00:00`);
    const y = todayKey(new Date(p.getTime() - DAY));
    cur = prev === y ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = d;
  }
  return best;
}

/** Bonus de série du jour : +10 par jour de série, plafonné à +100. */
export const streakBonusFor = (streak: number) => Math.min(100, 10 * Math.max(1, streak));
