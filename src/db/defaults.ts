import type { Card, Settings } from './types';
import { SCHEMA_VERSION } from './db';
import { initialSrs } from '@/lib/srs';
import { uid } from '@/lib/id';
import { DEFAULT_LIMITS } from '@/lib/limits';

export const defaultSettings: Settings = {
  id: 'main',
  themeMode: 'auto',
  palette: 'rose',
  reduceMotion: false,
  haptics: true,
  sounds: false,
  dailyGoal: 15,
  gameLength: 10,
  gameTimer: 15,
  quotaPauseHours: 6,
  genDefaults: { kind: 'melange', levels: ['soutenu', 'litteraire'], count: 5 },
  limits: DEFAULT_LIMITS,
  openSections: { context: true, examples: false, anecdote: false, synonyms: false },
  colors: { light: {}, dark: {} },
  schemaVersion: SCHEMA_VERSION,
};

/** Ne garde que les clés connues (les anciennes, comme registre/origine, sont ignorées). */
function pick<T extends object>(base: T, stored: Partial<T> | undefined): T {
  const out = { ...base };
  if (stored)
    for (const k of Object.keys(base) as (keyof T)[])
      if (stored[k] !== undefined) out[k] = stored[k] as T[keyof T];
  return out;
}

/** Complète des réglages stockés (éventuellement anciens) avec les valeurs par défaut. */
export function mergeSettings(s: Partial<Settings> | undefined): Settings {
  if (!s) return defaultSettings;
  return {
    ...defaultSettings,
    ...s,
    genDefaults: { ...defaultSettings.genDefaults, ...s.genDefaults },
    // Règles de contenu fixes (plus de réglage) : les valeurs par défaut de l'app.
    limits: defaultSettings.limits,
    openSections: pick(defaultSettings.openSections, s.openSections),
    // Thème unique par app : sa palette d'origine, sans couleurs personnalisées.
    palette: defaultSettings.palette,
    colors: { light: {}, dark: {} },
  } as Settings;
}

export function newCard(partial: Partial<Card> & Pick<Card, 'term'>): Card {
  const now = Date.now();
  return {
    id: uid(),
    kind: 'formule',
    level: 'courant',
    definition: '',
    examples: [],
    distractors: [],
    tags: [],
    favorite: false,
    source: 'manuel',
    createdAt: now,
    updatedAt: now,
    srs: initialSrs(now),
    stats: { seen: 0, correct: 0, wrong: 0 },
    ...partial,
  };
}
