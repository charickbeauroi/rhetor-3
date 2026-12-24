import { db } from './db';
import { defaultSettings, mergeSettings } from './defaults';
import type { Card, DailyStat, Settings } from './types';
import { computeStreak, streakBonusFor } from '@/lib/streak';
import { POINTS } from '@/lib/score';
import { todayKey } from '@/lib/dates';

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main');
  if (!s) {
    await db.settings.put(defaultSettings);
    return defaultSettings;
  }
  return mergeSettings(s);
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  const cur = await getSettings();
  await db.settings.put({ ...cur, ...patch, id: 'main', updatedAt: Date.now() });
}

/**
 * Met à jour les statistiques du jour. Une carte révisée peut déclencher deux bonus, une
 * seule fois par jour : la série (+10 par jour, max +100) dès la première carte, et
 * l'objectif du jour (+50) quand il est atteint.
 */
export async function bumpDaily(field: 'reviewed' | 'added' | 'points', by = 1): Promise<void> {
  const date = todayKey();
  const goal = (await getSettings()).dailyGoal;
  await db.transaction('rw', db.dailyStats, async () => {
    const cur: DailyStat = (await db.dailyStats.get(date)) ?? {
      date,
      reviewed: 0,
      added: 0,
      points: 0,
    };
    cur[field] = Math.max(0, cur[field] + by);
    if (field === 'reviewed' && by > 0) {
      if (cur.streakBonus === undefined) {
        const all = await db.dailyStats.toArray();
        const streak = computeStreak([...all.filter((x) => x.date !== date), cur]);
        cur.streakBonus = streakBonusFor(streak);
        cur.points += cur.streakBonus;
      }
      if (!cur.goalBonus && cur.reviewed >= goal) {
        cur.goalBonus = true;
        cur.points += POINTS.goal;
      }
    }
    await db.dailyStats.put(cur);
  });
}

export async function saveCard(card: Card, isNew = false): Promise<void> {
  await db.cards.put({ ...card, updatedAt: Date.now() });
  if (isNew) await bumpDaily('added');
}

export async function deleteCards(ids: string[]): Promise<void> {
  const keep = new Set((await db.cards.bulkGet(ids)).filter((c) => c?.builtin).map((c) => c!.id));
  await db.cards.bulkDelete(ids.filter((id) => !keep.has(id)));
}

/** Supprime des cartes et renvoie de quoi les restaurer (« Annuler »). */
export async function deleteCardsUndoable(ids: string[]): Promise<() => Promise<void>> {
  // Les cartes Rhetor par défaut ne sont jamais supprimées.
  const saved = (await db.cards.bulkGet(ids)).filter((c): c is Card => !!c && !c.builtin);
  await db.cards.bulkDelete(saved.map((c) => c.id));
  return async () => {
    const now = Date.now();
    await db.cards.bulkPut(saved.map((c) => ({ ...c, updatedAt: now })));
  };
}
