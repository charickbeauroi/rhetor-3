import { z } from 'zod';
import { db, SCHEMA_VERSION } from './db';
import type { Card, Provider } from './types';
import { getSettings, updateSettings } from './repo';
import { normalizeTerm } from '@/lib/normalize';
import { initialSrs } from '@/lib/srs';
import { uid } from '@/lib/id';
import { decryptString } from '@/lib/crypto';
import { cloudEnabled, currentUser, deleteMyAccount, signOut, wipeMyData } from '@/sync/cloud';

const cardSchema = z.object({
  id: z.string().default(() => uid()),
  // Une sauvegarde d'une autre app Rhetor reste lisible : tout ce qui n'est pas une citation
  // devient une formule, « rare » devient « solennel ».
  kind: z.preprocess(
    (v) => (v === 'citation' || v === 'technique' ? v : 'formule'),
    z.enum(['formule', 'citation', 'technique']),
  ),
  reflex: z.string().optional(),
  term: z.string().min(1),
  pos: z.string().optional(),
  level: z.preprocess(
    (v) => (v === 'rare' ? 'solennel' : v),
    z.enum(['courant', 'soutenu', 'litteraire', 'solennel']).catch('courant'),
  ),
  definition: z.string().default(''),
  examples: z.array(z.string()).default([]),
  context: z.string().optional(),
  author: z.string().optional(),
  work: z.string().optional(),
  anecdote: z.string().optional(),
  functions: z
    .array(
      z.enum([
        'ouvrir',
        'enchainer',
        'illustrer',
        'renforcer',
        'nuancer',
        'contredire',
        'presenter',
        'emouvoir',
        'conclure',
      ]),
    )
    .optional()
    .catch(undefined),
  synonyms: z.array(z.string()).optional(),
  origin: z.string().optional(),
  register: z.string().optional(),
  distractors: z.array(z.string()).default([]),
  termDistractors: z.array(z.string()).optional(),
  kitPlays: z.number().optional(),
  folderId: z.string().optional(),
  importId: z.string().optional(),
  videoRef: z
    .object({
      url: z.string(),
      t: z.number(),
      title: z.string().optional(),
      quote: z.string().optional(),
    })
    .optional()
    .catch(undefined),
  tags: z.array(z.string()).default([]),
  favorite: z.boolean().default(false),
  source: z.enum(['ia-aleatoire', 'manuel', 'manuel-ia']).default('manuel'),
  pendingCompletion: z.boolean().optional(),
  note: z.string().optional(),
  createdAt: z.number().default(() => Date.now()),
  updatedAt: z.number().default(() => Date.now()),
  srs: z
    .object({
      ease: z.number(),
      interval: z.number(),
      repetitions: z.number(),
      dueAt: z.number(),
      lastReviewedAt: z.number().optional(),
    })
    .default(() => initialSrs()),
  stats: z
    .object({ seen: z.number(), correct: z.number(), wrong: z.number() })
    .default({ seen: 0, correct: 0, wrong: 0 }),
});

const providerSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.string(),
  baseUrl: z.string().optional(),
  model: z.string(),
  apiKey: z.string(),
  priority: z.number(),
  enabled: z.boolean(),
});

export const backupSchema = z.object({
  app: z.literal('rhetor3'),
  schemaVersion: z.number(),
  exportedAt: z.number(),
  cards: z.array(cardSchema),
  settings: z.record(z.string(), z.unknown()).optional(),
  dailyStats: z
    .array(
      z.object({ date: z.string(), reviewed: z.number(), added: z.number(), points: z.number() }),
    )
    .optional(),
  gameSessions: z.array(z.record(z.string(), z.unknown())).optional(),
  providers: z.array(providerSchema).optional(),
  imports: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        number: z.number().default(0),
        fileName: z.string().optional(),
        createdAt: z.number().default(() => Date.now()),
        updatedAt: z.number().default(() => Date.now()),
      }),
    )
    .optional(),
  folders: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        color: z.string(),
        order: z.number().default(0),
        createdAt: z.number().default(() => Date.now()),
        updatedAt: z.number().default(() => Date.now()),
      }),
    )
    .optional(),
});
export type Backup = z.infer<typeof backupSchema>;

export async function exportData(includeKeys: boolean, cryptoKey: CryptoKey | null): Promise<Blob> {
  const settings = await getSettings();
  const { encryption: _enc, ...publicSettings } = settings;
  void _enc;
  let providers: Provider[] | undefined;
  if (includeKeys) {
    providers = [];
    for (const p of await db.providers.toArray()) {
      const apiKey =
        p.apiKey.startsWith('enc:') && cryptoKey
          ? await decryptString(cryptoKey, p.apiKey)
          : p.apiKey;
      if (apiKey.startsWith('enc:')) continue; // clé verrouillée : jamais exportée chiffrée sans son sel
      providers.push({
        ...p,
        apiKey,
        pausedUntil: undefined,
        lastError: undefined,
        invalid: undefined,
      });
    }
  }
  const data = {
    app: 'rhetor3',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    cards: await db.cards.toArray(),
    folders: await db.folders.toArray(),
    imports: await db.imports.toArray(),
    settings: publicSettings,
    dailyStats: await db.dailyStats.toArray(),
    gameSessions: await db.gameSessions.toArray(),
    ...(providers ? { providers } : {}),
  };
  await updateSettings({ lastExportAt: Date.now() });
  return new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
}

/** Une sauvegarde peut être grosse (toutes les cartes), mais pas démesurée. */
export const MAX_BACKUP_BYTES = 25 * 1024 * 1024;

export function parseBackup(text: string): Backup {
  if (text.length > MAX_BACKUP_BYTES)
    throw new Error('Sauvegarde trop volumineuse (25 Mo au maximum).');
  const json = JSON.parse(text);
  return backupSchema.parse(json);
}

export async function importData(
  b: Backup,
  mode: 'fusionner' | 'remplacer',
): Promise<{ added: number; skipped: number }> {
  let added = 0;
  let skipped = 0;
  await db.transaction(
    'rw',
    [db.cards, db.dailyStats, db.gameSessions, db.providers, db.folders, db.imports],
    async () => {
      if (mode === 'remplacer') {
        await db.folders.clear();
        await db.imports.clear();
      }
      if (b.imports)
        for (const f of b.imports) if (!(await db.imports.get(f.id))) await db.imports.put(f);
      if (b.folders)
        for (const f of b.folders) if (!(await db.folders.get(f.id))) await db.folders.put(f);
      if (mode === 'remplacer') {
        await db.cards.clear();
        await db.dailyStats.clear();
        await db.gameSessions.clear();
      }
      const existing = new Set((await db.cards.toArray()).map((c) => normalizeTerm(c.term)));
      for (const c of b.cards as Card[]) {
        const n = normalizeTerm(c.term);
        if (existing.has(n)) {
          skipped++;
          continue;
        }
        existing.add(n);
        await db.cards.put(c);
        added++;
      }
      if (b.dailyStats)
        for (const s of b.dailyStats)
          if (mode === 'remplacer' || !(await db.dailyStats.get(s.date)))
            await db.dailyStats.put(s);
      if (b.providers?.length) {
        for (const p of b.providers)
          if (!(await db.providers.get(p.id))) await db.providers.put(p as Provider);
      }
    },
  );
  return { added, skipped };
}

/** Efface toutes les données de CET appareil (et se déconnecte). Les données du compte en ligne restent. */
export async function wipeAll(): Promise<void> {
  signOut();
  await db.delete();
  for (const k of ['rhetor3-theme', 'rhetor3-sync', 'rhetor3-onboarding-step', 'rhetor3-session'])
    localStorage.removeItem(k);
}

/** Efface aussi les données du compte en ligne (et donc sur tes autres appareils), puis cet appareil. */
export async function wipeEverywhere(): Promise<void> {
  if (cloudEnabled && currentUser()) await wipeMyData();
  await wipeAll();
}

/** Supprime le compte en ligne (et toutes ses données), puis efface cet appareil. */
export async function deleteAccount(): Promise<void> {
  if (!cloudEnabled) throw new Error('Aucun compte en ligne.');
  if (!currentUser()) throw new Error('Connecte-toi d’abord à ton compte.');
  await deleteMyAccount();
  await wipeAll();
}
