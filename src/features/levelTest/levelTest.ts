import { STORAGE_PREFIX } from '@/sync/app';

/** Test de niveau : un au début, puis un par mois, pour voir ses progrès. */
export interface LevelTest {
  date: number;
  correct: number;
  total: number;
  /** Cartes dans la collection au moment du test. */
  collection: number;
  /** Estimation des mots maîtrisés (taux de réussite × collection). */
  mastered: number;
}

export const TEST_QUESTIONS = 20;
export const TEST_EVERY_DAYS = 30;
const KEY = `${STORAGE_PREFIX}-tests-niveau`;

export function readTests(): LevelTest[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as LevelTest[];
    return Array.isArray(v) ? v.sort((a, b) => a.date - b.date) : [];
  } catch {
    return [];
  }
}

export function saveTest(t: LevelTest) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...readTests(), t].slice(-36)));
    window.dispatchEvent(new Event('rhetor-test-niveau'));
  } catch {
    /* stockage indisponible */
  }
}

/** Jours avant le prochain test (0 = disponible maintenant). */
export function daysUntilNext(tests = readTests()): number {
  const last = tests.at(-1);
  if (!last) return 0;
  const next = last.date + TEST_EVERY_DAYS * 86_400_000;
  return Math.max(0, Math.ceil((next - Date.now()) / 86_400_000));
}

export const monthLabel = (t: number) =>
  new Date(t).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
