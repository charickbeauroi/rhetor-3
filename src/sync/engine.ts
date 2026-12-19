import { create } from 'zustand';
import type { Table } from 'dexie';
import { db } from '@/db/db';
import type { DailyStat, Provider, Settings } from '@/db/types';
import { cloudEnabled, pullRecords, pushRecords } from './cloud';
import { useAuth } from './authStore';

/**
 * Synchronisation « local d'abord ».
 * - Les données vivent dans IndexedDB ; Firestore garde une copie par utilisateur (voir cloud.ts).
 * - Une empreinte (hash) de chaque enregistrement, mémorisée au dernier échange, permet de savoir
 *   ce qui a changé localement, sans toucher au reste du code.
 * - Conflit (modifié des deux côtés) : la version la plus récente l'emporte.
 * - Hors ligne : rien ne se passe ; tout repart au retour de la connexion.
 */

type Kind =
  | 'cards'
  | 'folders'
  | 'imports'
  | 'providers'
  | 'settings'
  | 'dailyStats'
  | 'gameSessions'
  | 'daily';

interface Spec {
  table: () => Table<Record<string, unknown>, string>;
  pk: string;
  /** Version envoyée au serveur (null = ne pas synchroniser cet enregistrement). */
  out?: (r: Record<string, unknown>) => Record<string, unknown> | null;
  /** Fusion à l'arrivée (ex. garder les champs propres à l'appareil). */
  merge?: (
    remote: Record<string, unknown>,
    local?: Record<string, unknown>,
  ) => Record<string, unknown>;
}

const DEVICE_PROVIDER_FIELDS = [
  'pausedUntil',
  'invalid',
  'lastError',
  'lastUsedAt',
  'usage',
] as const;

const SPECS: Record<Kind, Spec> = {
  cards: {
    table: () => db.cards as never,
    pk: 'id',
    // Carte venue d'un appareil resté sur l'ancienne version : « groupe » devient « expression ».
    merge: (remote) => (remote.kind === 'groupe' ? { ...remote, kind: 'citation' } : remote),
  },
  folders: { table: () => db.folders as never, pk: 'id' },
  imports: { table: () => db.imports as never, pk: 'id' },
  // Les clés ne quittent l'appareil que chiffrées par le code de l'utilisateur.
  providers: {
    table: () => db.providers as never,
    pk: 'id',
    out: (r) => {
      const p = r as unknown as Provider;
      if (!p.apiKey?.startsWith('enc:')) return null;
      const o: Record<string, unknown> = { ...r };
      for (const f of DEVICE_PROVIDER_FIELDS) delete o[f];
      return o;
    },
    merge: (remote, local) => {
      const o = { ...remote };
      if (local)
        for (const f of DEVICE_PROVIDER_FIELDS) if (local[f] !== undefined) o[f] = local[f];
      return o;
    },
  },
  settings: { table: () => db.settings as never, pk: 'id' },
  dailyStats: { table: () => db.dailyStats as never, pk: 'date' },
  gameSessions: { table: () => db.gameSessions as never, pk: 'id' },
  daily: { table: () => db.daily as never, pk: 'date' },
};
const KINDS = Object.keys(SPECS) as Kind[];

/** JSON stable (clés triées) pour une empreinte indépendante de l'ordre. */
function stable(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o)
    .filter((k) => o[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stable(o[k])}`)
    .join(',')}}`;
}

/** Empreinte rapide (cyrb53). */
export function hashOf(v: unknown): string {
  const str = stable(v);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

const outOf = (kind: Kind, r: Record<string, unknown>) =>
  SPECS[kind].out ? SPECS[kind].out!(r) : r;
const tsOf = (r: Record<string, unknown> | undefined) => Number(r?.updatedAt ?? 0);

interface Row {
  kind: Kind;
  id: string;
  data: Record<string, unknown> | null;
  deleted: boolean;
  client_updated_at: number;
  server_seen_at: string;
}

interface SyncState {
  status: 'idle' | 'syncing' | 'error' | 'offline' | 'disabled';
  lastSyncAt?: number;
  error?: string;
}
export const useSyncStatus = create<SyncState>(() => ({
  status: cloudEnabled ? 'idle' : 'disabled',
}));

const META_KEY = 'rhetor3-sync';
function readMeta(): { uid?: string; cursor?: string } {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) ?? '{}');
  } catch {
    return {};
  }
}
function writeMeta(m: { uid?: string; cursor?: string }) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(m));
  } catch {
    /* stockage indisponible */
  }
}

let running: Promise<void> | null = null;
let again = false;

/** Lance une synchronisation (sans effet hors ligne, sans compte ou si déjà en cours). */
export function syncNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = doSync()
    .catch((e) => {
      useSyncStatus.setState({
        status: 'error',
        error: e instanceof Error ? e.message : String(e),
      });
    })
    .finally(() => {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    });
  return running;
}

async function doSync() {
  const account = useAuth.getState().account;
  if (!cloudEnabled || !account) return;
  if (!navigator.onLine) {
    useSyncStatus.setState({ status: 'offline' });
    return;
  }
  useSyncStatus.setState({ status: 'syncing', error: undefined });

  let meta = readMeta();
  if (meta.uid !== account.id) {
    // Nouveau compte sur cet appareil : premier échange, les données locales seront fusionnées dans le compte.
    await db.syncState.clear();
    meta = { uid: account.id };
    writeMeta(meta);
  }
  const entries = await db.syncState.toArray();
  const state = new Map(entries.map((e) => [e.key, e.hash]));
  const stamps = new Map(entries.map((e) => [e.key, e.ts ?? 0]));
  const setState = async (key: string, hash: string | null, ts = 0) => {
    if (hash) {
      state.set(key, hash);
      stamps.set(key, ts);
      await db.syncState.put({ key, hash, ts });
    } else {
      state.delete(key);
      stamps.delete(key);
      await db.syncState.delete(key);
    }
  };
  // Une modification locale est toujours datée après la dernière version échangée (horloges décalées).
  const later = (key: string, ts: number) => Math.max(ts, (stamps.get(key) ?? 0) + 1);

  // 1) Réception
  const since = meta.cursor
    ? new Date(new Date(meta.cursor).getTime() - 5000).toISOString()
    : '1970-01-01T00:00:00Z';
  let cursor = meta.cursor;
  for (let page = 0; page < 50; page++) {
    const rows = (await pullRecords(since, page * 1000, 1000)) as Row[];
    for (const row of rows) {
      if (!SPECS[row.kind]) continue;
      await applyRemote(row, state, setState);
      cursor = row.server_seen_at;
    }
    if (rows.length < 1000) break;
  }

  // 2) Envoi
  const pushes: Omit<Row, 'server_seen_at'>[] = [];
  const present = new Set<string>();
  const after: [string, string | null, number][] = [];
  for (const kind of KINDS) {
    const spec = SPECS[kind];
    for (const rec of await spec.table().toArray()) {
      const out = outOf(kind, rec);
      if (!out) continue;
      const id = String(rec[spec.pk]);
      const key = `${kind}:${id}`;
      present.add(key);
      const h = hashOf(out);
      if (state.get(key) === h) continue;
      pushes.push({
        kind,
        id,
        data: out,
        deleted: false,
        client_updated_at: later(key, tsOf(rec) || Date.now()),
      });
      after.push([key, h, later(key, tsOf(rec) || Date.now())]);
    }
  }
  for (const key of state.keys()) {
    if (present.has(key)) continue;
    const [kind, ...rest] = key.split(':');
    pushes.push({
      kind: kind as Kind,
      id: rest.join(':'),
      data: null,
      deleted: true,
      client_updated_at: later(key, Date.now()),
    });
    after.push([key, null, 0]);
  }
  for (let i = 0; i < pushes.length; i += 200) {
    await pushRecords(pushes.slice(i, i + 200));
  }
  for (const [key, h, ts] of after) await setState(key, h, ts);

  writeMeta({ uid: account.id, cursor });
  useSyncStatus.setState({ status: 'idle', lastSyncAt: Date.now() });
}

async function applyRemote(
  row: Row,
  state: Map<string, string>,
  saveState: (k: string, h: string | null, ts?: number) => Promise<void>,
) {
  const setState = (k: string, h: string | null) => saveState(k, h, row.client_updated_at);
  const spec = SPECS[row.kind];
  const table = spec.table();
  const key = `${row.kind}:${row.id}`;
  const base = state.get(key);
  const local = (await table.get(row.id)) as Record<string, unknown> | undefined;
  const localOut = local ? outOf(row.kind, local) : null;
  const lh = localOut ? hashOf(localOut) : null;

  if (row.deleted) {
    if (!local) await setState(key, null);
    else if (base && lh === base) {
      await table.delete(row.id);
      await setState(key, null);
    }
    // Sinon : modifiée ici depuis le dernier échange → la version locale sera renvoyée.
    return;
  }
  const remote = row.data!;
  const rh = hashOf(remote);
  if (rh === lh) return setState(key, rh);

  const write = async (data: Record<string, unknown>) => {
    await table.put(spec.merge ? spec.merge(data, local) : data);
  };

  if (!local) {
    if (base) return; // supprimée ici depuis le dernier échange : la suppression sera envoyée
    await write(remote);
    return setState(key, rh);
  }
  if (base && lh === base) {
    await write(remote);
    return setState(key, rh);
  }
  // Conflit : modifiée des deux côtés (ou jamais échangée).
  if (row.kind === 'settings' && !base) {
    // Premier échange sur cet appareil : les réglages du compte font foi (dont le chiffrement des clés).
    const s = remote as unknown as Settings;
    await write({
      ...remote,
      onboardingDone: s.onboardingDone || (local as unknown as Settings).onboardingDone,
    });
    return setState(key, rh);
  }
  if (row.kind === 'dailyStats') {
    const a = local as unknown as DailyStat;
    const b = remote as unknown as DailyStat;
    await write({
      date: a.date,
      reviewed: Math.max(a.reviewed, b.reviewed),
      added: Math.max(a.added, b.added),
      points: Math.max(a.points, b.points),
    });
    return setState(key, rh);
  }
  if (tsOf(local) > row.client_updated_at) return setState(key, rh); // la locale, plus récente, sera renvoyée
  await write(remote);
  return setState(key, rh);
}

/** Déconnexion : on oublie le curseur ; les données restent sur l'appareil. */
export function resetSyncMeta() {
  writeMeta({});
}
