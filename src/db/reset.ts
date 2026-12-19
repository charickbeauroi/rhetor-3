/**
 * Remises à zéro, sans perdre le compte, les clés API ni les réglages.
 * Les suppressions partent ensuite en ligne et sur les autres appareils par la synchronisation.
 */
import { syncNow } from '@/sync/engine';
import { db } from './db';

/** Champs de progression des réglages (badges, niveau déjà fêté, examen du jour…). */
const PROGRESS_RESET = {
  badges: undefined,
  levelSeen: 0,
  lostSeen: [] as string[],
  examDay: undefined,
};

/**
 * Remet les statistiques à zéro : points, niveau, séries, badges, historique des révisions et
 * des examens, compteurs de chaque carte. Les cartes et leur calendrier de révision restent.
 */
export async function resetStats(): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', [db.dailyStats, db.gameSessions, db.settings, db.cards], async () => {
    await db.dailyStats.clear();
    await db.gameSessions.clear();
    await db.settings.update('main', { ...PROGRESS_RESET, updatedAt: now });
    await db.cards.toCollection().modify((c) => {
      c.stats = { seen: 0, correct: 0, wrong: 0 };
      c.updatedAt = now;
    });
  });
  void syncNow();
}

/**
 * Repartir de zéro : supprime toutes les cartes, dossiers, imports, cartes du jour et
 * statistiques. Le compte, les clés API et les réglages (thème, palette…) restent.
 */
export async function resetAllData(): Promise<void> {
  const now = Date.now();
  await db.transaction(
    'rw',
    [db.cards, db.folders, db.imports, db.daily, db.dailyStats, db.gameSessions, db.settings],
    async () => {
      await Promise.all([
        db.cards.clear(),
        db.folders.clear(),
        db.imports.clear(),
        db.daily.clear(),
        db.dailyStats.clear(),
        db.gameSessions.clear(),
      ]);
      await db.settings.update('main', { ...PROGRESS_RESET, collapsed: [], updatedAt: now });
    },
  );
  void syncNow();
}
