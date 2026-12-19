import { db } from '@/db/db';
import type { Card } from '@/db/types';
import { applyKit, fetchKits, KIT_BATCH } from './services';
import { AllProvidersFailed, usableProviders } from './router';

/** Nombre de parties après lequel les pièges d'une carte sont renouvelés (si connexion). */
export const RENEW_AFTER_PLAYS = 10;

let running = false;

export const hasFullKit = (c: Card) =>
  c.distractors.length >= 3 && (c.termDistractors?.length ?? 0) >= 3;

/**
 * Tâche de fond : prépare les kits d'exercices manquants (cartes ajoutées hors ligne, anciennes cartes)
 * puis renouvelle les pièges des cartes souvent jouées. Un appel IA par lot de 10 cartes.
 * Renvoie le nombre de cartes mises à jour.
 */
export async function catchUpKits(maxBatches = 3): Promise<number> {
  if (running || !navigator.onLine) return 0;
  if (!usableProviders(await db.providers.toArray(), Date.now()).length) return 0;
  running = true;
  let done = 0;
  try {
    const all = (await db.cards.toArray()).filter((c) => c.definition && !c.pendingCompletion);
    const missing = all.filter((c) => !hasFullKit(c));
    const renew = all.filter((c) => hasFullKit(c) && (c.kitPlays ?? 0) >= RENEW_AFTER_PLAYS);
    const batches: { cards: Card[]; renew: boolean }[] = [];
    for (let i = 0; i < missing.length; i += KIT_BATCH)
      batches.push({ cards: missing.slice(i, i + KIT_BATCH), renew: false });
    for (let i = 0; i < renew.length; i += KIT_BATCH)
      batches.push({ cards: renew.slice(i, i + KIT_BATCH), renew: true });
    for (const b of batches.slice(0, maxBatches)) {
      try {
        const kits = await fetchKits(b.cards, b.renew);
        for (const k of kits) {
          const c = await db.cards.get(k.id);
          if (!c) continue;
          await db.cards.put({ ...applyKit(c, k), updatedAt: Date.now() });
          done++;
        }
      } catch (e) {
        if (e instanceof AllProvidersFailed) break;
      }
    }
  } finally {
    running = false;
  }
  return done;
}
