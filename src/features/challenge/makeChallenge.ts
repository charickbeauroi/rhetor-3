import { db } from '@/db/db';
import { buildGame } from '@/features/game/buildQuestions';
import type { ChallengeQuestion } from '@/features/contest/contest';

/** Nombre de questions d'un défi. */
export const CHALLENGE_LENGTH = 10;

/** Questions d'un défi, tirées des cartes de cet appareil (les tiennes et les cartes Rhetor). */
export async function challengeQuestions(): Promise<ChallengeQuestion[]> {
  const cards = await db.cards.toArray();
  return buildGame(cards, 'melange', 'melange', CHALLENGE_LENGTH)
    .map((q) => ({
      ask: q.blank ? 'Complète la phrase' : 'Trouve la bonne réponse',
      prompt: q.prompt,
      blank: q.blank ?? null,
      options: q.options,
      answer: q.options.indexOf(q.answer),
    }))
    .filter((q) => q.options.length === 4 && q.answer >= 0);
}
