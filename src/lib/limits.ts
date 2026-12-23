import type { Limits } from '@/db/types';

/** Valeurs par défaut : courtes, pour mémoriser vite. Modifiables dans Paramètres › Règles de contenu. */
export const DEFAULT_LIMITS: Limits = {
  term: 180,
  definition: 200,
  example: 180,
  examplesCount: 2,
  synonymsCount: 2,
};

/** Bornes des réglages (min, max, pas). */
export const LIMIT_RANGES: Record<
  keyof Limits,
  { min: number; max: number; step: number; label: string; unit: string; hint: string }
> = {
  term: {
    min: 40,
    max: 300,
    step: 10,
    label: 'Phrase',
    unit: 'car.',
    hint: 'Citation ou formule',
  },
  definition: {
    min: 60,
    max: 300,
    step: 10,
    label: 'Sens',
    unit: 'car.',
    hint: 'Une à deux phrases',
  },
  example: {
    min: 50,
    max: 300,
    step: 10,
    label: 'Chaque exemple',
    unit: 'car.',
    hint: 'Une phrase',
  },
  examplesCount: {
    min: 1,
    max: 3,
    step: 1,
    label: 'Nombre d’exemples',
    unit: '',
    hint: 'Par carte',
  },
  synonymsCount: {
    min: 0,
    max: 6,
    step: 1,
    label: 'Nombre de variantes',
    unit: '',
    hint: 'Par carte',
  },
};

/** Tolérance appliquée aux réponses de l'IA avant de les rejeter (les modèles comptent mal). */
export const AI_TOLERANCE = 1.1;

export const within = (s: string | undefined, max: number, tol = 1) =>
  !s || s.length <= Math.round(max * tol);

export function limitsRule(l: Limits): string {
  return `Longueurs MAXIMALES à respecter strictement (espaces compris) :
- phrase (term) : ${l.term} caractères ;
- sens (definition) : ${l.definition} caractères ;
- contexte (context) : ${l.definition} caractères ;
- anecdote : ${l.definition * 2} caractères ;
- chaque exemple : ${l.example} caractères, et exactement ${l.examplesCount} exemple(s) (technique : ${l.examplesCount} ou ${l.examplesCount + 1}, une par étape de la clé) ;
- variantes (synonyms) : ${l.synonymsCount === 0 ? 'aucune (renvoyer [])' : `${l.synonymsCount} au plus`} ;
- chaque faux sens (distractors) : ${l.definition} caractères, de longueur proche de la vraie ;
- chaque phrase piège (termDistractors) : ${l.term} caractères.
Préfère toujours la formulation la plus courte et la plus claire.`;
}

/** Normalise une fiche venant de l'IA : coupe les listes, retire les exemples trop longs. */
export function fitLists<
  T extends {
    kind?: string;
    examples?: string[];
    synonyms?: string[];
    termDistractors?: string[];
  },
>(c: T, l: Limits): T {
  const out = { ...c };
  if (out.examples) {
    const ok = out.examples.filter((e) => within(e, l.example, AI_TOLERANCE));
    // Une technique peut avoir un exemple de plus : une ligne par étape (avis, raison, exemple).
    const max = l.examplesCount + (out.kind === 'technique' ? 1 : 0);
    out.examples = (ok.length ? ok : out.examples).slice(0, max);
  }
  if (out.synonyms) out.synonyms = out.synonyms.slice(0, l.synonymsCount);
  if (out.termDistractors)
    out.termDistractors = out.termDistractors
      .filter((t) => within(t, l.term, AI_TOLERANCE))
      .slice(0, 3);
  return out;
}

/** Problèmes de longueur d'une fiche IA (liste vide = conforme). */
export function lengthIssues(
  c: { term?: string; definition?: string; distractors?: string[] },
  l: Limits,
): string[] {
  const t = AI_TOLERANCE;
  const issues: string[] = [];
  if (!within(c.term, l.term, t)) issues.push(`phrase > ${l.term} caractères`);
  if (!within(c.definition, l.definition, t)) issues.push(`sens > ${l.definition} caractères`);
  if (c.distractors?.some((d) => !within(d, l.definition, t)))
    issues.push(`distractors > ${l.definition} caractères`);
  return issues;
}
