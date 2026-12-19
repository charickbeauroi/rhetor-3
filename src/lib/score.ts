export const BASE_POINTS = 10;

/**
 * Points d'une question d'examen : 10 + bonus de rapidité (≤ 5, selon le temps restant)
 * + bonus de série (+1 par bonne réponse consécutive, plafonné à +5). Maximum 20.
 */
export function computePoints(
  correct: boolean,
  elapsedMs: number,
  streak: number,
  limitMs = 10_000,
): number {
  if (!correct) return 0;
  const speed = Math.max(0, Math.round(5 * (1 - Math.min(elapsedMs, limitMs) / limitMs)));
  const streakBonus = Math.min(5, Math.max(0, streak - 1));
  return BASE_POINTS + speed + streakBonus;
}

/** Points du quotidien. */
export const POINTS = {
  reviewed: 2,
  dailySaved: 5,
  goal: 50,
} as const;
