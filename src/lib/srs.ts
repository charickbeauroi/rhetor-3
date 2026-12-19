import type { SrsState } from '@/db/types';
import { DAY } from './dates';

export type Grade = 0 | 3 | 4 | 5; // À revoir, Difficile, Bien, Facile

export const GRADES: { grade: Grade; label: string; key: string }[] = [
  { grade: 0, label: 'À revoir', key: '1' },
  { grade: 3, label: 'Difficile', key: '2' },
  { grade: 4, label: 'Bien', key: '3' },
  { grade: 5, label: 'Facile', key: '4' },
];

export function initialSrs(now = Date.now()): SrsState {
  return { ease: 2.5, interval: 0, repetitions: 0, dueAt: now };
}

/** SM-2 simplifié (cf. §10 du cahier des charges). Fonction pure. */
export function schedule(state: SrsState, grade: Grade, now = Date.now()): SrsState {
  if (grade < 3) {
    return {
      ease: state.ease,
      interval: 0,
      repetitions: 0,
      // revient dans la session ; replanifiée pour demain au plus tard
      dueAt: now + DAY,
      lastReviewedAt: now,
    };
  }
  const repetitions = state.repetitions + 1;
  let interval: number;
  if (repetitions === 1) interval = 1;
  else if (repetitions === 2) interval = 3;
  else interval = Math.round(Math.max(1, state.interval) * state.ease * 10) / 10;
  const q = 5 - grade;
  const ease = Math.max(1.3, state.ease + 0.1 - q * (0.08 + q * 0.02));
  return { ease, interval, repetitions, dueAt: now + interval * DAY, lastReviewedAt: now };
}

export function isDue(s: SrsState, now = Date.now()): boolean {
  return s.dueAt <= now;
}
