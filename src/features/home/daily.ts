import { POINTS } from '@/lib/score';
import { db } from '@/db/db';
import { newCard } from '@/db/defaults';
import { bumpDaily, getSettings, saveCard } from '@/db/repo';
import type { CardKind, DailyItem, DailySet } from '@/db/types';
import { generateCards } from '@/ai/services';
import { AIAborted, AllProvidersFailed, abortReason } from '@/ai/router';
import { DAY, todayKey } from '@/lib/dates';
import { normalizeTerm } from '@/lib/normalize';
import { shuffle } from '@/lib/shuffle';
import { uid } from '@/lib/id';
import { contestApi } from '@/features/contest/contest';
import { KINDS, LEVELS } from '@/lib/text';

export const DAILY_COUNT = 10;
/** Nouvelles piles autorisées par jour (bouton « Nouvelles cartes »), pour ménager le quota gratuit. */
export const EXTRA_PILES_PER_DAY = 5;
/** Au-delà, la préparation des cartes s'arrête : plus jamais de roue qui tourne sans fin. */
export const DAILY_TIMEOUT_MS = 45_000;
const RETRY_AI_AFTER = 10 * 60_000;
const KEEP_DAYS = 7;

/** Résultat d'une préparation : `error` est rempli si l'IA a été tentée sans succès. */
export interface DailyResult {
  error?: string;
}

let running: Promise<DailyResult> | null = null;

/**
 * Lance `fn` avec un signal qui s'arrête après DAILY_TIMEOUT_MS ou dès que la connexion tombe.
 * Le signal porte la raison (« timeout » ou « offline »), lue par le routeur IA.
 */
export async function withDailyLimit<T>(fn: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort('timeout'), DAILY_TIMEOUT_MS);
  const onOffline = () => ctrl.abort('offline');
  window.addEventListener('offline', onOffline);
  try {
    const out = await fn(ctrl.signal);
    // L'IA a pu répondre juste après l'arrêt : on ne garde pas un résultat arrivé trop tard.
    if (ctrl.signal.aborted) throw new AIAborted(abortReason(ctrl.signal));
    return out;
  } finally {
    clearTimeout(timer);
    window.removeEventListener('offline', onOffline);
  }
}

/** Message court et clair pour l'échec d'une préparation. */
export function dailyErrorMessage(e: unknown): string {
  if (e instanceof AIAborted) return `${e.message}.`;
  if (e instanceof AllProvidersFailed) return 'Aucune IA disponible pour le moment.';
  if (!navigator.onLine) return 'La connexion a été perdue.';
  return 'L’IA n’a pas pu préparer de nouvelles cartes.';
}

/** Les 10 cartes du jour, les mêmes pour tout le monde, envoyées par le serveur Rhetor. */
async function fromServer(signal?: AbortSignal): Promise<DailyItem[]> {
  const { cards } = await contestApi.daily();
  if (signal?.aborted) return [];
  const list = (v: unknown) =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  return cards
    .filter((c) => typeof c.term === 'string' && typeof c.definition === 'string')
    .map((c) => ({
      key: uid(),
      card: {
        ...c,
        kind: (KINDS as string[]).includes(String(c.kind)) ? c.kind : KINDS[0],
        level: (LEVELS as string[]).includes(String(c.level)) ? c.level : LEVELS[0],
        examples: list(c.examples),
        distractors: list(c.distractors),
      } as DailyItem['card'],
    }));
}

/** 10 cartes de la collection, au hasard (mode hors ligne ou sans IA). */
async function fromCollection(): Promise<DailyItem[]> {
  const cards = (await db.cards.toArray()).filter((c) => c.definition && !c.pendingCompletion);
  return shuffle(cards)
    .slice(0, DAILY_COUNT)
    .map((c) => ({ key: uid(), collectionId: c.id, card: c }));
}

/** 10 mots nouveaux par l'IA, absents de la collection et des cartes du jour récentes. */
async function fromAI(signal?: AbortSignal): Promise<DailyItem[]> {
  const s = await getSettings();
  const recent = (await db.daily.toArray()).flatMap((d) => d.items.map((i) => i.card.term));
  const kinds: CardKind[] =
    s.genDefaults.kind === 'melange' ? ['formule', 'citation'] : [s.genDefaults.kind];
  const { cards } = await generateCards(
    { kinds, levels: s.genDefaults.levels, count: DAILY_COUNT },
    recent,
    undefined,
    signal,
  );
  return cards.map((c) => ({ key: uid(), card: c }));
}

async function put(set: Omit<DailySet, 'order'> & { order?: string[] }) {
  await db.daily.put({
    ...set,
    order: set.order ?? set.items.map((i) => i.key),
    updatedAt: Date.now(),
  });
}

async function prune(today: string) {
  const limit = todayKey(new Date(Date.now() - KEEP_DAYS * DAY));
  const old = (await db.daily.toArray()).filter((d) => d.date !== today && d.date < limit);
  await db.daily.bulkDelete(old.map((d) => d.date));
}

/**
 * Prépare les cartes du jour (une fois par jour).
 * En ligne avec une IA : mots nouveaux. Sinon : la collection au hasard,
 * remplacée par des mots nouveaux dès que la connexion revient dans la journée.
 */
export function ensureDaily(opts: { force?: boolean } = {}): Promise<DailyResult> {
  running ??= (async (): Promise<DailyResult> => {
    const today = todayKey();
    await prune(today);
    const existing = await db.daily.get(today);
    if (existing?.source === 'ia') return {};
    let error: string | undefined;

    if (navigator.onLine) {
      const triedRecently =
        !opts.force && existing?.aiTriedAt && Date.now() - existing.aiTriedAt < RETRY_AI_AFTER;
      // On ne remplace pas une pile hors ligne si l'utilisateur y a déjà coché des cartes.
      const touched = existing?.items.some((i) => i.savedId);
      if (!triedRecently && !touched) {
        try {
          const items = await withDailyLimit((signal) => fromServer(signal));
          if (items.length) {
            await put({ date: today, source: 'ia', items, extraPiles: existing?.extraPiles });
            return {};
          }
          error = 'Les cartes du jour ne sont pas encore prêtes.';
        } catch (e) {
          error = dailyErrorMessage(e); // repli sur la collection ci-dessous
        }
        if (existing)
          await db.daily.update(today, { aiTriedAt: Date.now(), updatedAt: Date.now() });
      }
    }
    if (!existing || existing.items.length === 0) {
      await put({
        date: today,
        source: 'collection',
        items: await fromCollection(),
        aiTriedAt: existing?.aiTriedAt, // posé seulement si l'IA a vraiment été tentée
      });
    }
    return { error };
  })().finally(() => {
    running = null;
  });
  return running;
}

/** Nouvelles piles encore possibles aujourd'hui. */
export function extraPilesLeft(set: DailySet | undefined): number {
  return Math.max(0, EXTRA_PILES_PER_DAY - (set?.extraPiles ?? 0));
}

/**
 * Bouton « Nouvelles cartes » : 10 mots nouveaux par l'IA, qui remplacent la pile du jour.
 * Les cartes cochées ✓ sont déjà dans la collection : rien n'est perdu.
 * Limité à EXTRA_PILES_PER_DAY par jour ; s'arrête après DAILY_TIMEOUT_MS ou si la connexion tombe.
 */
export async function newDailyPile(): Promise<void> {
  if (running) await running.catch(() => undefined);
  const today = todayKey();
  const current = await db.daily.get(today);
  if (extraPilesLeft(current) <= 0) throw new Error('limite');
  const items = await withDailyLimit((signal) => fromAI(signal));
  if (!items.length) throw new Error('L’IA n’a pas proposé de mots nouveaux.');
  await put({
    date: today,
    source: 'ia',
    items,
    extraPiles: (current?.extraPiles ?? 0) + 1,
  });
}

/** Passe la carte du dessus derrière la pile. */
export async function rotateDaily(date: string): Promise<void> {
  const set = await db.daily.get(date);
  if (!set || set.order.length < 2) return;
  const [first, ...rest] = set.order;
  await db.daily.update(date, { order: [...rest, first], updatedAt: Date.now() });
}

/**
 * ✓ : enregistre la carte dans la collection ; un second toucher la retire (dans la journée).
 * Renvoie le nouvel état, ou « doublon » si le terme est déjà dans la collection.
 */
export async function toggleDailySave(
  date: string,
  key: string,
): Promise<'saved' | 'removed' | 'duplicate' | null> {
  const set = await db.daily.get(date);
  const item = set?.items.find((i) => i.key === key);
  if (!set || !item || item.collectionId) return null;

  if (item.savedId) {
    await db.cards.delete(item.savedId);
    await bumpDaily('added', -1);
    await bumpDaily('points', -POINTS.dailySaved);
    item.savedId = undefined;
    await db.daily.put({ ...set, updatedAt: Date.now() });
    return 'removed';
  }
  const n = normalizeTerm(item.card.term);
  if (await db.cards.filter((c) => normalizeTerm(c.term) === n).first()) return 'duplicate';
  const card = newCard({ ...item.card, source: 'ia-aleatoire' });
  await saveCard(card, true);
  await bumpDaily('points', POINTS.dailySaved);
  item.savedId = card.id;
  await db.daily.put({ ...set, updatedAt: Date.now() });
  return 'saved';
}
