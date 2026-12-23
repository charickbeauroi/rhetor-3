import { z } from 'zod';
import type { Limits, SpeechFunction } from '@/db/types';
import { fitLists, lengthIssues } from '@/lib/limits';

const strip = (v: unknown) =>
  typeof v === 'string' ? v.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim() : v;

const clean = z.string().transform((s) => s.trim());
const optText = z
  .union([z.string(), z.null()])
  .optional()
  .transform((s) => (s && s.trim() ? s.trim() : undefined));
const strList = z.array(z.string()).transform((a) => a.map((s) => s.trim()).filter(Boolean));
/** Champs qui ne sont plus utilisés (registre, origine) : acceptés puis ignorés. */
const ignored = z
  .unknown()
  .optional()
  .transform(() => undefined);

export const kindSchema = z.preprocess(
  (v) => {
    const s = strip(v);
    if (s === 'citation' || s === 'quote') return 'citation';
    if (s === 'technique' || s === 'capsule' || s === 'methode') return 'technique';
    // Tournures, connecteurs, locutions, proverbes sans auteur : des formules.
    return 'formule';
  },
  z.enum(['formule', 'citation', 'technique']),
);

export const levelSchema = z.preprocess(
  (v) => {
    const s = strip(v);
    if (s === 'familier' || s === 'neutre') return 'courant';
    if (s === 'rare' || s === 'officiel' || s === 'formel') return 'solennel';
    return s;
  },
  z.enum(['courant', 'soutenu', 'solennel', 'litteraire']),
);

const FUNCTION_ALIASES: Record<string, SpeechFunction> = {
  ouvrir: 'ouvrir',
  ouverture: 'ouvrir',
  introduire: 'ouvrir',
  introduction: 'ouvrir',
  commencer: 'ouvrir',
  presenter: 'presenter',
  'parler de quelqu’un': 'presenter',
  "parler de quelqu'un": 'presenter',
  hommage: 'presenter',
  portrait: 'presenter',
  enchainer: 'enchainer',
  transition: 'enchainer',
  illustrer: 'illustrer',
  renforcer: 'renforcer',
  appuyer: 'renforcer',
  nuancer: 'nuancer',
  conceder: 'nuancer',
  concession: 'nuancer',
  contredire: 'contredire',
  objecter: 'contredire',
  refuter: 'contredire',
  emouvoir: 'emouvoir',
  inspirer: 'emouvoir',
  conclure: 'conclure',
  conclusion: 'conclure',
};
/** Moments du discours : valeurs inconnues ignorées, doublons retirés. */
export const functionsSchema = z
  .array(z.unknown())
  .optional()
  .transform((a) => {
    const out = new Set<SpeechFunction>();
    for (const v of a ?? []) {
      const f = FUNCTION_ALIASES[String(strip(v))];
      if (f) out.add(f);
    }
    return out.size ? [...out] : undefined;
  });

export const aiCardSchema = z.object({
  kind: kindSchema,
  term: clean.pipe(z.string().min(1)),
  pos: optText,
  level: levelSchema,
  definition: clean.pipe(z.string().min(3)),
  examples: strList.pipe(z.array(z.string()).min(1)).transform((a) => a.slice(0, 3)),
  synonyms: strList.optional(),
  context: optText,
  author: optText,
  work: optText,
  anecdote: optText,
  reflex: optText,
  functions: functionsSchema,
  distractors: strList.pipe(z.array(z.string()).min(3)).transform((a) => a.slice(0, 3)),
  termDistractors: strList.optional(),
  origin: ignored,
  register: ignored,
});
export type AICard = z.infer<typeof aiCardSchema>;

export const generateResponseSchema = z.object({
  cards: z.array(aiCardSchema).min(1),
  // Avec une demande libre : comment l'IA l'a comprise, et une étiquette courte pour ranger.
  interpretation: z.string().trim().max(120).optional().catch(undefined),
  tag: z.string().trim().max(40).optional().catch(undefined),
});

export const completeResponseSchema = z.object({
  pos: optText,
  definition: optText,
  examples: strList.optional(),
  synonyms: strList.optional(),
  context: optText,
  author: optText,
  work: optText,
  anecdote: optText,
  reflex: optText,
  functions: functionsSchema,
  distractors: strList.optional(),
  termDistractors: strList.optional(),
  note: optText,
  origin: ignored,
  register: ignored,
});
export type CompleteResponse = z.infer<typeof completeResponseSchema>;

export const testResponseSchema = z.object({ ok: z.boolean() });

const tooLong = (ctx: z.RefinementCtx, issues: string[]) => {
  if (issues.length)
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: `trop long : ${issues.join(', ')}` });
};

/** Génération : cartes hors limites écartées ; si toutes le sont, réponse rejetée (→ correction puis bascule). */
export function generateSchemaFor(l: Limits) {
  return generateResponseSchema
    .transform((r) => {
      const fitted = r.cards.map((c) => fitLists(c, l));
      const ok = fitted.filter((c) => lengthIssues(c, l).length === 0);
      return {
        cards: ok,
        issues: ok.length ? [] : lengthIssues(fitted[0], l),
        interpretation: r.interpretation,
        tag: r.tag,
      };
    })
    .superRefine((r, ctx) => {
      if (!r.cards.length) tooLong(ctx, r.issues);
    })
    .transform((r) => ({ cards: r.cards, interpretation: r.interpretation, tag: r.tag }));
}

/** Complétion : définition ou distracteurs trop longs → rejet (→ correction) ; listes recoupées. */
export function completeSchemaFor(l: Limits) {
  return completeResponseSchema
    .transform((c) => fitLists(c, l))
    .superRefine((c, ctx) =>
      tooLong(ctx, lengthIssues({ definition: c.definition, distractors: c.distractors }, l)),
    );
}

// ---------- Kits d'exercices (par lots) ----------
const kitItem = z.object({
  id: z.string(),
  distractors: strList.pipe(z.array(z.string()).min(3)).transform((a) => a.slice(0, 3)),
  termDistractors: strList.pipe(z.array(z.string()).min(3)).transform((a) => a.slice(0, 3)),
  /** Exemple contenant le terme exactement, si aucun exemple fourni ne convient. */
  example: optText,
});
export type KitItem = z.infer<typeof kitItem>;

export function kitBatchSchemaFor(l: Limits, ids: string[]) {
  return z
    .object({ kits: z.array(kitItem) })
    .transform((r) => ({
      kits: r.kits.map((k) => fitLists(k, l)).filter((k) => ids.includes(k.id)),
    }))
    .superRefine((r, ctx) => {
      if (r.kits.length < Math.ceil(ids.length / 2))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${ids.length} kits attendus, ${r.kits.length} reçus`,
        });
      r.kits.forEach((k) => {
        const issues = lengthIssues({ distractors: k.distractors }, l);
        if (issues.length)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `kit ${k.id} trop long : ${issues.join(', ')}`,
          });
        if (k.termDistractors.length < 3)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `kit ${k.id} : 3 termDistractors requis`,
          });
      });
    });
}

// ---------- Amélioration d'une fiche ----------
const improveBase = z.object({
  unknown: z.boolean().optional().default(false),
  term: clean,
  kind: kindSchema.optional(),
  level: levelSchema.optional(),
  pos: optText,
  definition: optText,
  examples: strList.optional(),
  synonyms: strList.optional(),
  context: optText,
  author: optText,
  work: optText,
  anecdote: optText,
  reflex: optText,
  functions: functionsSchema,
  distractors: strList.optional(),
  termDistractors: strList.optional(),
  note: optText,
  origin: ignored,
  register: ignored,
});
export type ImproveResponse = z.infer<typeof improveBase>;

export function improveSchemaFor(l: Limits) {
  return improveBase
    .transform((c) => fitLists(c, l))
    .superRefine((c, ctx) => {
      if (c.unknown) return;
      if (!c.term || !c.definition)
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'term et definition requis' });
      tooLong(ctx, lengthIssues(c, l));
    });
}

// ---------- Import en lot ----------
const termItem = z.object({
  input: z.string().default(''),
  term: clean,
  corrected: z.boolean().optional().default(false),
  unknown: z.boolean().optional().default(false),
  note: optText,
  kind: kindSchema.optional(),
  level: levelSchema.optional(),
  pos: optText,
  definition: optText,
  examples: strList.optional(),
  synonyms: strList.optional(),
  context: optText,
  author: optText,
  work: optText,
  anecdote: optText,
  reflex: optText,
  functions: functionsSchema,
  distractors: strList.optional(),
  termDistractors: strList.optional(),
  origin: ignored,
  register: ignored,
});
export type TermItem = z.infer<typeof termItem>;

/** Lot de fiches pour une liste de termes : une fiche par entrée, conformes aux limites. */
export function termsBatchSchemaFor(l: Limits, expected: number) {
  return z
    .object({ cards: z.array(termItem) })
    .transform((r) => ({ cards: r.cards.map((c) => fitLists(c, l)) }))
    .superRefine((r, ctx) => {
      if (r.cards.length !== expected)
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${expected} fiche(s) attendue(s), ${r.cards.length} reçue(s)`,
        });
      r.cards.forEach((c, i) => {
        if (c.unknown) return;
        const missing = [
          !c.kind && 'kind',
          !c.level && 'level',
          !c.definition && 'definition',
          !c.examples?.length && 'examples',
          (c.distractors?.length ?? 0) < 3 && 'distractors (3)',
        ].filter(Boolean);
        if (missing.length)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `fiche ${i + 1} : manque ${missing.join(', ')}`,
          });
        const issues = lengthIssues(c, l);
        if (issues.length)
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `fiche ${i + 1} trop longue : ${issues.join(', ')}`,
          });
      });
    });
}

// ---------- Rangement dans des dossiers ----------
export function sortSchemaFor(ids: string[]) {
  return z
    .object({
      assignments: z.array(z.object({ id: z.string(), folder: clean.pipe(z.string().min(1)) })),
    })
    .transform((r) => ({ assignments: r.assignments.filter((a) => ids.includes(a.id)) }))
    .superRefine((r, ctx) => {
      if (r.assignments.length < Math.ceil(ids.length * 0.6))
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `${ids.length} cartes à ranger, ${r.assignments.length} rangées`,
        });
    });
}

/** Correction de l'exercice « Utilise-le ». */
export const useItSchema = z.object({
  verdict: z.preprocess(
    (v) => (typeof v === 'string' ? v.toLowerCase().trim() : v),
    z.enum(['juste', 'presque', 'faux']),
  ),
  feedback: z.string().trim().min(1).max(400),
  corrected: z.string().trim().min(1).max(400),
  better: z.string().trim().min(1).max(400),
  tip: z.string().trim().max(240).optional().catch(undefined),
});
export type UseItResult = z.infer<typeof useItSchema>;
