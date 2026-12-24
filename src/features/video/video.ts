/**
 * Cartes à partir d'une vidéo YouTube (Gemini regarde la vidéo, personne d'autre ne voit rien).
 * 1. Repérage : la vidéo est parcourue par tranches de 10 minutes ; l'IA relève les mots
 *    intéressants pour CETTE app, avec la phrase exacte et le moment où ils sont dits.
 * 2. Cartes complètes, série par série (10 à la fois), seulement quand on les regarde :
 *    rapide, et sans gaspiller le quota de l'utilisateur.
 */
import { create } from 'zustand';
import { db } from '@/db/db';
import type { Card, CardKind, Provider } from '@/db/types';
import { saveCard } from '@/db/repo';
import { pausePatch, usableProviders } from '@/ai/router';
import { AIError } from '@/ai/types';
import { toAIError } from '@/ai/http';
import { cardsFromTerms } from '@/ai/services';
import { useSession } from '@/app/sessionStore';
import { decryptString } from '@/lib/crypto';
import { normalizeTerm } from '@/lib/normalize';
import { KINDS } from '@/lib/text';
import { createFolder } from '@/features/collection/folders';
import { toDraft } from '@/features/import/importStore';
import { APP_ID, STORAGE_PREFIX } from '@/sync/app';
import {
  geminiEndpoint,
  isServerProvider,
  patchServerProvider,
  serverGeminiProvider,
  serverKey,
} from '@/ai/serverAI';

export const SERIES_SIZE = 10;
/** Tranche de vidéo analysée par appel (secondes) et nombre maximal de tranches (1 h). */
const SEGMENT = 600;
const MAX_SEGMENTS = 6;
const MAX_ITEMS = 200;
const PER_SEGMENT = 35;

export interface VideoItem {
  term: string;
  /** Phrase exacte de la vidéo où le terme est dit. */
  quote: string;
  /** Moment dans la vidéo, en secondes. */
  t: number;
  kind?: string;
}

export interface VideoAnalysis {
  id: string;
  url: string;
  videoId: string;
  title: string;
  createdAt: number;
  items: VideoItem[];
  /** Cartes complètes déjà préparées, par terme normalisé. */
  cards: Record<string, Card>;
  /** Tranches analysées ; `done` quand toute la vidéo (ou la limite d'1 h) est parcourue. */
  segments: number;
  done: boolean;
  /** Dossier choisi pour les cartes de cette vidéo (« Vidéo 1 » par défaut). */
  folderId?: string;
}

export class NoGeminiKey extends Error {
  constructor() {
    super(
      'Seul Google Gemini sait regarder une vidéo YouTube. Ajoute une clé Gemini (gratuite) dans Paramètres.',
    );
    this.name = 'NoGeminiKey';
  }
}

/** Ce que l'IA doit relever, selon l'app. */
const GOAL: Record<string, { what: string; kinds: string }> = {
  r1: {
    what: `des MOTS et EXPRESSIONS qui enrichissent le vocabulaire : soutenus, rares, littéraires, précis ou imagés, réellement prononcés dans la vidéo. Ignore les mots courants que tout le monde connaît.`,
    kinds: `"mot" (un seul mot) ou "expression" (plusieurs mots)`,
  },
  r2: {
    what: `des mots et phrases de tous les jours à MIEUX DIRE : familiers, argotiques, vulgaires, passe-partout ou plats (« un truc », « grave », « trop bien », « faire un travail »), ET les FAUTES de français entendues (pléonasmes, anglicismes, mauvais accords, confusions, tournures fautives comme « malgré que » ou « si j'aurais »). Relève-les tels qu'ils sont dits.`,
    kinds: `"mot", "expression" ou "piege" (une faute de français entendue)`,
  },
  r3: {
    what: `de quoi enrichir un discours : les CITATIONS prononcées (telles quelles, avec l'auteur s'il est cité), les FORMULES oratoires, connecteurs et tournures utiles à l'oral, et les TECHNIQUES de prise de parole que l'orateur emploie (pour une technique, le terme est la SITUATION, ex. « Parler à l'improviste »).`,
    kinds: `"citation", "formule" ou "technique"`,
  },
};

/** Identifiant d'une vidéo YouTube (liens youtu.be, watch, shorts, live, embed). */
export function youtubeId(input: string): string | null {
  const s = input.trim();
  const m =
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/))([\w-]{11})/i.exec(
      s,
    ) ?? /^([\w-]{11})$/.exec(s);
  return m ? m[1] : null;
}

export const watchUrl = (id: string, t = 0) =>
  `https://www.youtube.com/watch?v=${id}${t > 0 ? `&t=${Math.floor(t)}s` : ''}`;

export const mmss = (t: number) => {
  const s = Math.max(0, Math.floor(t));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};

async function keyOf(p: Provider): Promise<string> {
  if (isServerProvider(p)) return serverKey();
  if (!p.apiKey.startsWith('enc:')) return p.apiKey;
  const ck = useSession.getState().cryptoKey;
  if (!ck) throw new Error('Clés verrouillées : déverrouille-les avec ton code.');
  return decryptString(ck, p.apiKey);
}

/**
 * Essaie chaque clé Gemini, dans l'ordre : quand l'une est épuisée (quota), invalide ou en panne,
 * elle est mise en pause et la suivante prend le relais, sans rien demander à l'utilisateur.
 */
export async function withGemini<T>(fn: (p: Provider, key: string) => Promise<T>): Promise<T> {
  const own = usableProviders(await db.providers.toArray(), Date.now()).filter(
    (p) => p.type === 'gemini',
  );
  const server = serverGeminiProvider();
  const list = server && usableProviders([server], Date.now()).length ? [...own, server] : own;
  if (!list.length) throw new NoGeminiKey();
  let last: unknown = null;
  for (const p of list) {
    let key: string;
    try {
      key = await keyOf(p);
    } catch (e) {
      last = e;
      continue;
    }
    try {
      const out = await fn(p, key);
      if (isServerProvider(p)) patchServerProvider(p.id, { lastUsedAt: Date.now() });
      else void db.providers.update(p.id, { lastUsedAt: Date.now(), lastError: undefined });
      return out;
    } catch (e) {
      last = e;
      const kind =
        e instanceof AIError ? e.kind : e instanceof DOMException ? 'timeout' : 'network';
      if (!['quota', 'auth', 'server', 'timeout', 'network'].includes(kind)) throw e;
      const msg = e instanceof Error ? e.message : String(e);
      const patch = pausePatch(kind as AIError['kind'], Date.now(), 6, msg);
      if (isServerProvider(p)) patchServerProvider(p.id, patch);
      else await db.providers.update(p.id, patch);
    }
  }
  if (last instanceof AIError && last.kind === 'quota')
    throw new Error(
      'Toutes tes clés Gemini ont atteint leur limite gratuite. Réessaie plus tard, ou ajoute une autre clé Gemini.',
    );
  throw last instanceof Error ? last : new Error('Aucune clé Gemini disponible pour le moment.');
}

function scanPrompt(from: number, to: number, known: string[]) {
  const g = GOAL[APP_ID] ?? GOAL.r1;
  return `Tu regardes une vidéo YouTube en français (passage de ${mmss(from)} à ${mmss(to)}).
Relève ${g.what}
Règles :
- Uniquement ce qui est RÉELLEMENT dit dans ce passage. N'invente rien.
- "term" : le mot ou la phrase à retenir, sous sa forme de base (verbe à l'infinitif) ; une citation recopiée telle quelle.
- "quote" : la phrase EXACTE de la vidéo où il apparaît (courte, 200 caractères au plus).
- "t" : le moment où il est dit, en secondes depuis le DÉBUT de la vidéo.
- "kind" : ${g.kinds}.
- ${PER_SEGMENT} éléments au plus, les plus intéressants d'abord, sans doublon.
${known.length ? `- Ne relève pas ces termes, déjà connus : ${known.slice(0, 250).join(' | ')}` : ''}
Ajoute "title" : le titre ou le sujet de la vidéo, en quelques mots.
Si le passage dépasse la fin de la vidéo ou ne contient pas de parole, renvoie "items": [] et "end": true.
Réponds uniquement par ce JSON : {"title": "string", "end": false, "items": [{"term": "string", "quote": "string", "t": 0, "kind": "string"}]}`;
}

async function scanSegment(
  p: Provider,
  key: string,
  url: string,
  from: number,
  known: string[],
): Promise<{ title?: string; end: boolean; items: VideoItem[] }> {
  const model = p.model || 'gemini-3.5-flash-lite';
  const ep = geminiEndpoint(p, key, model);
  const res = await fetch(ep.url, {
    method: 'POST',
    headers: ep.headers,
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            {
              fileData: { fileUri: url },
              videoMetadata: { startOffset: `${from}s`, endOffset: `${from + SEGMENT}s` },
            },
            { text: scanPrompt(from, from + SEGMENT, known) },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        mediaResolution: 'MEDIA_RESOLUTION_LOW',
        maxOutputTokens: 8192,
      },
    }),
    signal: AbortSignal.timeout(150_000),
    cache: 'no-store',
  });
  if (!res.ok) {
    const err = await toAIError(res);
    // Passage au-delà de la fin de la vidéo : ce n'est pas une erreur.
    if (from > 0 && err.status === 400 && !/quota|key/i.test(err.message))
      return { end: true, items: [] };
    throw err;
  }
  const d = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  };
  const text =
    d.candidates?.[0]?.content?.parts
      ?.filter((x) => !x.thought)
      .map((x) => x.text ?? '')
      .join('') ?? '';
  let raw: { title?: unknown; end?: unknown; items?: unknown } = {};
  try {
    raw = JSON.parse(text.replace(/^```(?:json)?|```$/g, '').trim()) as typeof raw;
  } catch {
    raw = {};
  }
  const items = (Array.isArray(raw.items) ? raw.items : [])
    .map((x) => x as Record<string, unknown>)
    .map((x) => ({
      term: String(x.term ?? '').trim(),
      quote: String(x.quote ?? '')
        .trim()
        .slice(0, 240),
      t: Math.max(from, Math.min(from + SEGMENT, Number(x.t) || from)),
      kind: typeof x.kind === 'string' ? x.kind.trim().toLowerCase() : undefined,
    }))
    .filter((x) => x.term.length > 1 && x.term.length <= 200);
  return {
    title: typeof raw.title === 'string' ? raw.title.trim().slice(0, 80) : undefined,
    end: raw.end === true || items.length === 0,
    items,
  };
}

/* ───────────── Mémoire des analyses (3 dernières vidéos) ───────────── */

const KEY = `${STORAGE_PREFIX}-videos`;

function readAll(): VideoAnalysis[] {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as VideoAnalysis[]).filter(
      (v) => v && Array.isArray(v.items),
    );
  } catch {
    return [];
  }
}

function writeAll(list: VideoAnalysis[]) {
  for (let n = Math.min(3, list.length); n >= 0; n--) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, n)));
      return;
    } catch {
      /* stockage plein : on garde moins de vidéos */
    }
  }
}

interface VideoState {
  list: VideoAnalysis[];
  current: VideoAnalysis | null;
  scanning: boolean;
  /** Séries en cours de préparation (index). */
  building: number[];
  error: string | null;
  noKey: boolean;
  open(id: string): void;
  setFolder(id: string, folderId: string): void;
  close(): void;
  remove(id: string): void;
  analyze(url: string): Promise<void>;
  /** Prépare les cartes complètes d'une série (si ce n'est pas déjà fait). */
  build(series: number): Promise<void>;
}

const known = async () => (await db.cards.toArray()).map((c) => c.term);

export const useVideo = create<VideoState>((set, get) => {
  const save = (v: VideoAnalysis) => {
    const list = [v, ...get().list.filter((x) => x.id !== v.id)];
    writeAll(list);
    set({ list, current: get().current?.id === v.id ? v : get().current });
  };
  const fail = (e: unknown) =>
    set({
      error: e instanceof Error ? e.message : String(e),
      noKey: e instanceof NoGeminiKey,
    });

  return {
    list: readAll(),
    current: null,
    scanning: false,
    building: [],
    error: null,
    noKey: false,
    open: (id) => set({ current: get().list.find((v) => v.id === id) ?? null, error: null }),
    close: () => set({ current: null, error: null }),
    setFolder: (id, folderId) => {
      const v = get().list.find((x) => x.id === id);
      if (v) save({ ...v, folderId });
    },
    remove: (id) => {
      const list = get().list.filter((v) => v.id !== id);
      writeAll(list);
      set({ list, current: get().current?.id === id ? null : get().current });
    },

    analyze: async (input) => {
      const videoId = youtubeId(input);
      if (!videoId) return set({ error: 'Lien YouTube non reconnu.', noKey: false });
      if (get().scanning) return;
      const existing = get().list.find((v) => v.videoId === videoId);
      let v: VideoAnalysis = existing ?? {
        id: videoId,
        url: watchUrl(videoId),
        videoId,
        title: '',
        createdAt: Date.now(),
        items: [],
        cards: {},
        segments: 0,
        done: false,
      };
      set({ current: v, scanning: !v.done, error: null, noKey: false });
      if (v.done) return;
      try {
        const mine = new Set((await known()).map(normalizeTerm));
        while (!v.done && v.segments < MAX_SEGMENTS && v.items.length < MAX_ITEMS) {
          const from = v.segments * SEGMENT;
          const r = await withGemini((p, key) =>
            scanSegment(
              p,
              key,
              v.url,
              from,
              v.items.map((i) => i.term),
            ),
          );
          const have = new Set([...mine, ...v.items.map((i) => normalizeTerm(i.term))]);
          const fresh = r.items.filter((i) => {
            const n = normalizeTerm(i.term);
            if (!n || have.has(n)) return false;
            have.add(n);
            return true;
          });
          v = {
            ...v,
            title: v.title || r.title || 'Vidéo YouTube',
            items: [...v.items, ...fresh].slice(0, MAX_ITEMS),
            segments: v.segments + 1,
            done: r.end || v.segments + 1 >= MAX_SEGMENTS,
          };
          save(v);
          // Première série prête dès que possible.
          if (v.segments === 1 && v.items.length) void get().build(0);
        }
        if (!v.done) save({ ...v, done: true });
      } catch (e) {
        fail(e);
      } finally {
        set({ scanning: false });
      }
    },

    build: async (series) => {
      const v = get().current;
      if (!v || get().building.includes(series)) return;
      const slice = v.items.slice(series * SERIES_SIZE, (series + 1) * SERIES_SIZE);
      const todo = slice.filter((i) => !v.cards[normalizeTerm(i.term)]);
      if (!todo.length) return;
      set({ building: [...get().building, series] });
      try {
        // Un appel par type demandé (le type aide l'IA à bien remplir la carte).
        const groups = new Map<string, VideoItem[]>();
        for (const i of todo) groups.set(i.kind ?? '', [...(groups.get(i.kind ?? '') ?? []), i]);
        const made: Record<string, Card> = {};
        const knownSet = new Set<string>();
        for (const [kind, items] of groups) {
          const valid = (KINDS as string[]).includes(kind) ? (kind as CardKind) : undefined;
          const out = await cardsFromTerms(
            items.map((i) => i.term),
            valid,
          );
          items.forEach((it, k) => {
            const got = out[k];
            if (!got || got.unknown) return;
            const d = toDraft(got, it.term, { tag: 'vidéo' }, knownSet);
            made[normalizeTerm(it.term)] = {
              ...d.card,
              videoRef: { url: v.url, t: it.t, title: v.title, quote: it.quote },
            };
          });
        }
        const latest = get().list.find((x) => x.id === v.id) ?? v;
        save({ ...latest, cards: { ...latest.cards, ...made } });
      } catch (e) {
        fail(e);
      } finally {
        set({ building: get().building.filter((s) => s !== series) });
      }
    },
  };
});

/** Nom proposé pour le dossier d'une nouvelle vidéo : « Vidéo 1 », « Vidéo 2 »… */
export async function nextVideoFolderName(): Promise<string> {
  const nums = (await db.folders.toArray())
    .map((f) => /^vid[ée]o\s+(\d+)$/i.exec(f.name.trim())?.[1])
    .filter(Boolean)
    .map(Number);
  return `Vidéo ${nums.length ? Math.max(...nums) + 1 : 1}`;
}

/** Le dossier choisi pour cette vidéo existe-t-il encore ? */
export async function videoFolderExists(v: VideoAnalysis): Promise<boolean> {
  return !!v.folderId && !!(await db.folders.get(v.folderId));
}

/** Crée le dossier de la vidéo et le retient pour ses prochaines cartes. */
export async function setVideoFolder(name: string): Promise<string> {
  const v = useVideo.getState().current;
  const clean = name.trim().slice(0, 30) || (await nextVideoFolderName());
  const key = normalizeTerm(clean);
  const found = (await db.folders.toArray()).find((f) => normalizeTerm(f.name) === key);
  const id = (found ?? (await createFolder(clean))).id;
  if (v) useVideo.getState().setFolder(v.id, id);
  return id;
}

/** Enregistre la carte, ou la retire si elle vient de cette vidéo et est déjà enregistrée. */
export async function toggleVideoCard(
  card: Card,
  folderId?: string,
): Promise<'saved' | 'removed' | 'duplicate'> {
  const n = normalizeTerm(card.term);
  const same = await db.cards.filter((c) => normalizeTerm(c.term) === n).toArray();
  if (same.length) {
    const mine = same.find((c) => c.videoRef?.url === card.videoRef?.url);
    if (!mine) return 'duplicate';
    await db.cards.delete(mine.id);
    return 'removed';
  }
  const ownFolder = (card.kind as string) === 'piege';
  await saveCard(
    {
      ...card,
      folderId: ownFolder ? undefined : folderId,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
    true,
  );
  return 'saved';
}
