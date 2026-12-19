/** Niveaux, du premier pas au titre de Rhéteur, selon le total des points. */
export const LEVELS = [
  { name: 'Apprenti', min: 0 },
  { name: 'Curieux', min: 300 },
  { name: 'Lettré', min: 1200 },
  { name: 'Érudit', min: 3500 },
  { name: 'Orateur', min: 8000 },
  { name: 'Rhéteur', min: 16000 },
] as const;

export const ORATEUR = 4;
export const RHETEUR = 5;

export interface LevelInfo {
  index: number;
  name: string;
  /** Points au début du niveau et au suivant (null au dernier). */
  min: number;
  next: number | null;
  /** Avancement vers le niveau suivant, de 0 à 1. */
  progress: number;
}

export function levelOf(points: number): LevelInfo {
  let index = 0;
  for (let i = 0; i < LEVELS.length; i++) if (points >= LEVELS[i].min) index = i;
  const min = LEVELS[index].min;
  const next = LEVELS[index + 1]?.min ?? null;
  return {
    index,
    name: LEVELS[index].name,
    min,
    next,
    progress: next === null ? 1 : Math.min(1, (points - min) / (next - min)),
  };
}
