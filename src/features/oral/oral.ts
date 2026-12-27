/**
 * Exercices oraux (120 secondes au plus) :
 * - « Un mot, 5 phrases » : employer le même mot dans au moins 5 phrases différentes ;
 * - « Discours imposé » : placer tous les mots tirés au hasard dans un même discours.
 * L'audio reste sur l'appareil ; il n'est envoyé qu'à l'IA de l'utilisateur pour être corrigé.
 * Hors ligne, l'exercice est mis en attente et corrigé au retour de la connexion.
 */
import { z } from 'zod';
import { db } from '@/db/db';
import { bumpDaily } from '@/db/repo';
import type { OralCriterion, OralMode, OralResult, Recording } from '@/db/types';
import { askJSON } from '@/ai/client';
import { SYSTEM_LEXICOGRAPHE } from '@/ai/prompts/shared';
import { shuffle } from '@/lib/shuffle';
import { uid } from '@/lib/id';
import { todayKey } from '@/lib/dates';
import { transcribe } from './transcribe';
import { withAIPurpose } from '@/ai/serverAI';

/** Durée maximale d'un enregistrement, en secondes. */
export const MAX_SECONDS = 120;
/** Phrases attendues dans l'exercice « Un mot, 5 phrases ». */
export const TARGET_SENTENCES = 5;
/** Mots imposés dans l'exercice « Discours imposé ». */
export const SPEECH_WORDS = 5;
/** Exercices oraux qui rapportent des points chaque jour (les suivants : entraînement). */
export const DAILY_SCORED = 3;

export const MODE_INFO: Record<OralMode, { title: string; short: string; rule: string }> = {
  'oral-phrases': {
    title: 'Un mot, 5 phrases',
    short: 'Choisis un mot et dis-le dans au moins 5 phrases différentes.',
    rule: `Emploie ce mot dans au moins ${TARGET_SENTENCES} phrases différentes, en 2 minutes au plus.`,
  },
  'oral-discours': {
    title: 'Discours imposé',
    short: 'Place tous les mots tirés au hasard dans un même petit discours.',
    rule: 'Place tous ces mots dans un même petit discours avant la fin des 2 minutes.',
  },
};

/** Critères notés, affichés avant l'exercice (poids en %). */
export const CRITERIA: Record<
  OralMode,
  { key: string; label: string; weight: number; hint: string }[]
> = {
  'oral-phrases': [
    {
      key: 'phrases',
      label: 'Phrases',
      weight: 40,
      hint: `au moins ${TARGET_SENTENCES} phrases différentes avec le mot`,
    },
    { key: 'sens', label: 'Sens juste', weight: 25, hint: 'le mot est employé dans le bon sens' },
    {
      key: 'variete',
      label: 'Variété',
      weight: 15,
      hint: 'des situations et des tournures différentes',
    },
    {
      key: 'fluidite',
      label: 'Fluidité',
      weight: 20,
      hint: 'peu de « euh », de « du coup », de blancs',
    },
  ],
  'oral-discours': [
    { key: 'mots', label: 'Mots placés', weight: 40, hint: 'tous les mots imposés sont dits' },
    {
      key: 'sens',
      label: 'Sens juste',
      weight: 25,
      hint: 'chaque mot est employé dans le bon sens',
    },
    { key: 'coherence', label: 'Cohérence', weight: 20, hint: 'un vrai discours, avec un fil' },
    {
      key: 'fluidite',
      label: 'Fluidité',
      weight: 15,
      hint: 'peu de « euh », de « du coup », de blancs',
    },
  ],
};

/** Mots de secours (connecteurs courants) si la collection n'a pas assez de formules courtes. */
const FALLBACK = [
  'en outre',
  'cependant',
  'néanmoins',
  'par conséquent',
  'en somme',
  'en revanche',
  'par ailleurs',
  'en effet',
  'à l’instar de',
  'en dépit de',
  'au gré de',
  'de surcroît',
  'force est de constater',
  'quoi qu’il en soit',
];

/** Tire des mots : formules courtes de la collection d'abord, puis connecteurs courants. */
export async function drawWords(n: number, avoid: string[] = []): Promise<string[]> {
  const cards = await db.cards.filter((c) => c.kind === 'formule' && c.term.length <= 40).toArray();
  const pool = [...new Set([...shuffle(cards.map((c) => c.term)), ...shuffle(FALLBACK)])].filter(
    (w) => !avoid.includes(w),
  );
  return pool.slice(0, n);
}

/* ───────────── Correction ───────────── */

const scoreNum = z.coerce.number().transform((n) => Math.max(0, Math.min(100, Math.round(n))));
const gradeSchema = z.object({
  criteria: z
    .array(
      z.object({
        key: z.string(),
        score: scoreNum,
        comment: z.string().trim().max(240).catch(''),
      }),
    )
    .min(1),
  words: z
    .array(
      z.object({
        word: z.string(),
        used: z.coerce.boolean().catch(false),
        count: z.coerce.number().catch(0),
        correct: z.coerce.boolean().catch(false),
      }),
    )
    .catch([]),
  sentences: z.coerce.number().catch(0),
  fillers: z.coerce.number().catch(0),
  feedback: z.string().trim().min(1).max(500),
  better: z.string().trim().max(600).catch(''),
});

function gradePrompt(mode: OralMode, words: string[], transcript: string, seconds: number) {
  const crit = CRITERIA[mode].map((c) => `- "${c.key}" (${c.label}) : ${c.hint}`).join('\n');
  const task =
    mode === 'oral-phrases'
      ? `L'élève devait employer le mot « ${words[0]} » dans au moins ${TARGET_SENTENCES} phrases DIFFÉRENTES, à l'oral, en ${MAX_SECONDS} secondes au plus.`
      : `L'élève devait placer TOUS ces mots dans un même petit discours oral, en ${MAX_SECONDS} secondes au plus : ${words.map((w) => `« ${w} »`).join(', ')}.`;
  const user = `Exercice oral d'art du discours. ${task}
Durée réelle : ${seconds} secondes.
Transcription mot pour mot (hésitations comprises) :
"""${transcript || '(rien d’audible)'}"""

Note comme un professeur bienveillant mais exigeant, en tutoyant l'élève. Une transcription peut contenir de petites erreurs de reconnaissance : ne pénalise pas une faute qui vient manifestement de la transcription.
Critères (note de 0 à 100 chacun) :
${crit}
Règles :
- "words" : pour CHAQUE mot imposé, s'il est dit ("used"), combien de fois ("count") et s'il est employé dans le bon sens ("correct").
- "sentences" : nombre de phrases différentes et correctes contenant le mot (exercice « un mot, 5 phrases ») ; 0 sinon.
- "fillers" : nombre de tics entendus (« euh », « hum », « du coup », « genre », « en fait », « voilà »…).
- "feedback" : 2 phrases courtes : ce qui va, puis LA chose à travailler.
- "better" : une version améliorée et courte de son passage (3 phrases au plus), qui place bien les mots.
- Si la transcription est vide ou hors sujet, mets des notes basses et explique-le simplement.

Schéma JSON exact :
{
  "criteria": [${CRITERIA[mode].map((c) => `{"key": "${c.key}", "score": 0, "comment": "string"}`).join(', ')}],
  "words": [{"word": "string", "used": true, "count": 1, "correct": true}],
  "sentences": 0,
  "fillers": 0,
  "feedback": "string",
  "better": "string"
}`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: 0.3 };
}

/** Points d'un exercice : jusqu'à 80 selon la note, +20 si l'objectif est atteint. Max 100. */
export function oralPoints(score: number, goalMet: boolean): number {
  return Math.round(score * 0.8) + (goalMet ? 20 : 0);
}

async function scoredToday(): Promise<number> {
  const start = new Date(`${todayKey()}T00:00:00`).getTime();
  return (await db.gameSessions.where('date').aboveOrEqual(start).toArray()).filter(
    (g) => g.kind === 'oral' && g.score > 0,
  ).length;
}

/** Transcrit puis corrige un enregistrement ; enregistre la note, les points et la partie. */
export async function analyze(rec: Recording): Promise<OralResult> {
  // Une correction d'oral = une unité du quota « oral » (la note qui suit n'est pas recomptée).
  const transcript = await withAIPurpose('oral', 1, () => transcribe(rec.audio));
  const { data } = await askJSON(
    gradePrompt(rec.mode, rec.words, transcript, rec.seconds),
    gradeSchema,
  );
  const criteria: OralCriterion[] = CRITERIA[rec.mode].map((c) => {
    const got = data.criteria.find((x) => x.key === c.key);
    return { key: c.key, label: c.label, score: got?.score ?? 0, comment: got?.comment ?? '' };
  });
  const score = Math.round(
    CRITERIA[rec.mode].reduce((n, c, i) => n + (criteria[i].score * c.weight) / 100, 0),
  );
  const words = rec.words.map((w) => {
    const got = data.words.find((x) => x.word.toLowerCase() === w.toLowerCase());
    return { word: w, used: !!got?.used, count: got?.count ?? 0, correct: !!got?.correct };
  });
  const goalMet =
    rec.mode === 'oral-phrases'
      ? data.sentences >= TARGET_SENTENCES
      : words.every((w) => w.used && w.correct);
  const counts = (await scoredToday()) < DAILY_SCORED;
  const points = counts ? oralPoints(score, goalMet) : 0;
  const result: OralResult = {
    score,
    criteria,
    words,
    sentences: data.sentences,
    fillers: data.fillers,
    transcript,
    feedback: data.feedback,
    better: data.better,
    points,
  };
  await db.recordings.update(rec.id, { status: 'done', result, error: undefined });
  await db.gameSessions.add({
    id: uid(),
    date: Date.now(),
    mode: rec.mode,
    content: 'melange',
    score: points,
    correct:
      rec.mode === 'oral-phrases'
        ? Math.min(data.sentences, TARGET_SENTENCES)
        : words.filter((w) => w.used && w.correct).length,
    total: rec.mode === 'oral-phrases' ? TARGET_SENTENCES : words.length,
    bestStreak: 0,
    kind: 'oral',
  });
  // Un exercice oral compte comme une activité du jour (série) et rapporte ses points.
  await bumpDaily('reviewed');
  if (points) await bumpDaily('points', points);
  return result;
}

/** Garde l'enregistrement sur l'appareil (en attente de correction). */
export async function saveRecording(
  mode: OralMode,
  words: string[],
  audio: Blob,
  seconds: number,
): Promise<Recording> {
  const rec: Recording = {
    id: uid(),
    createdAt: Date.now(),
    mode,
    words,
    seconds: Math.min(MAX_SECONDS, Math.round(seconds)),
    audio,
    status: 'pending',
  };
  await db.recordings.put(rec);
  // On ne garde que les 20 derniers enregistrements.
  const all = await db.recordings.orderBy('createdAt').reverse().toArray();
  if (all.length > 20) await db.recordings.bulkDelete(all.slice(20).map((r) => r.id));
  return rec;
}

let running: Promise<number> | null = null;

/** Corrige les exercices en attente (au retour de la connexion). Renvoie le nombre corrigé. */
export function processPending(): Promise<number> {
  running ??= (async () => {
    let n = 0;
    try {
      if (!navigator.onLine) return 0;
      const pending = await db.recordings.where('status').anyOf('pending', 'error').toArray();
      for (const r of pending.sort((a, b) => a.createdAt - b.createdAt)) {
        try {
          await analyze(r);
          n++;
        } catch (e) {
          await db.recordings.update(r.id, {
            status: 'error',
            error: e instanceof Error ? e.message : String(e),
          });
        }
      }
    } finally {
      running = null;
    }
    return n;
  })();
  return running;
}
