import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// --- Faux serveur (enregistrements avec « le plus récent gagne ») ---
type Row = {
  kind: string;
  id: string;
  data: unknown;
  deleted: boolean;
  client_updated_at: number;
  server_seen_at: string;
};
const server = new Map<string, Row>();
let clock = 0;
const seen = () => new Date(Date.UTC(2026, 0, 1) + ++clock * 1000).toISOString();

vi.mock('./cloud', () => ({
  cloudEnabled: true,
  currentUser: () => null,
  onUserChange: () => () => undefined,
  signOut: () => undefined,
  isAdmin: () => false,
  NO_PERMS: { series: false, access: false, stats: false, team: false },
  ALL_PERMS: { series: true, access: true, stats: true, team: true },
  fetchAccess: async () => ({
    active: true,
    perms: { series: false, access: false, stats: false, team: false },
  }),
  touchProfile: async () => undefined,
  fetchSeries: async () => [],
  pullRecords: async (since: string, offset: number, limit: number) =>
    [...server.values()]
      .filter((r) => r.server_seen_at > since)
      .sort((x, y) => x.server_seen_at.localeCompare(y.server_seen_at))
      .slice(offset, offset + limit),
  pushRecords: async (rows: Omit<Row, 'server_seen_at'>[]) => {
    for (const r of rows) {
      const k = `${r.kind}:${r.id}`;
      const cur = server.get(k);
      if (!cur || cur.client_updated_at <= r.client_updated_at)
        server.set(k, { ...r, data: r.deleted ? null : r.data, server_seen_at: seen() });
    }
  },
}));

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  },
});
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true });

const { db } = await import('@/db/db');
const { newCard } = await import('@/db/defaults');
const { useAuth } = await import('./authStore');
const { syncNow, hashOf } = await import('./engine');

/** « Changer d'appareil » : base locale vidée, mémoire de synchro effacée, même compte. */
async function otherDevice() {
  await Promise.all(db.tables.map((t) => t.clear()));
  store.clear();
}

describe('synchronisation', () => {
  beforeEach(async () => {
    server.clear();
    await otherDevice();
    useAuth.setState({ account: { id: 'u1' }, ready: true });
  });

  it('empreinte stable, indépendante de l’ordre des clés', () => {
    expect(hashOf({ a: 1, b: [1, { c: 2, d: 3 }] })).toBe(hashOf({ b: [1, { d: 3, c: 2 }], a: 1 }));
    expect(hashOf({ a: 1 })).not.toBe(hashOf({ a: 2 }));
  });

  it('envoie une carte, puis un autre appareil la reçoit', async () => {
    const c = newCard({ term: 'aménité', definition: 'Douceur.' });
    await db.cards.put(c);
    await syncNow();
    expect(server.get(`cards:${c.id}`)?.data).toMatchObject({ term: 'aménité' });
    await otherDevice();
    await syncNow();
    expect((await db.cards.get(c.id))?.term).toBe('aménité');
  });

  it('modification et suppression se propagent', async () => {
    const c = newCard({ term: 'ataraxie', definition: 'Calme.' });
    await db.cards.put(c);
    await syncNow();
    await db.cards.put({ ...c, definition: 'Grand calme.', updatedAt: Date.now() + 1000 });
    await syncNow();
    expect((server.get(`cards:${c.id}`)?.data as { definition: string }).definition).toBe(
      'Grand calme.',
    );
    await db.cards.delete(c.id);
    await syncNow();
    expect(server.get(`cards:${c.id}`)?.deleted).toBe(true);
  });

  it('une suppression faite ailleurs supprime ici (si la carte n’a pas changé ici)', async () => {
    const c = newCard({ term: 'palinodie', definition: 'Changement d’avis.' });
    await db.cards.put(c);
    await syncNow();
    // Un autre appareil la supprime :
    server.set(`cards:${c.id}`, {
      kind: 'cards',
      id: c.id,
      data: null,
      deleted: true,
      client_updated_at: Date.now() + 5000,
      server_seen_at: seen(),
    });
    await syncNow();
    expect(await db.cards.get(c.id)).toBeUndefined();
  });

  it('conflit : la version la plus récente l’emporte', async () => {
    const c = newCard({ term: 'vergogne', definition: 'v1' });
    await db.cards.put(c);
    await syncNow();
    await db.cards.put({ ...c, definition: 'ici, plus ancienne', updatedAt: 1000 });
    server.set(`cards:${c.id}`, {
      kind: 'cards',
      id: c.id,
      data: { ...c, definition: 'ailleurs, plus récente', updatedAt: 9e12 },
      deleted: false,
      client_updated_at: 9e12,
      server_seen_at: seen(),
    });
    await syncNow();
    expect((await db.cards.get(c.id))?.definition).toBe('ailleurs, plus récente');
  });

  it('une clé IA en clair ne quitte jamais l’appareil ; chiffrée, elle est synchronisée', async () => {
    await db.providers.put({
      id: 'p1',
      label: 'Gemini',
      type: 'gemini',
      model: 'm',
      apiKey: 'CLE-EN-CLAIR',
      priority: 0,
      enabled: true,
    });
    await db.providers.put({
      id: 'p2',
      label: 'Groq',
      type: 'openai-compatible',
      model: 'm',
      apiKey: 'enc:abc:def',
      priority: 1,
      enabled: true,
      usage: { date: 'x', calls: 3 },
    });
    await syncNow();
    expect(server.has('providers:p1')).toBe(false);
    expect(server.get('providers:p2')?.data).not.toHaveProperty('usage');
    expect(JSON.stringify([...server.values()])).not.toContain('CLE-EN-CLAIR');
  });

  it('statistiques du jour : fusion par maximum', async () => {
    await db.dailyStats.put({ date: '2026-12-16', reviewed: 5, added: 1, points: 300 });
    server.set('dailyStats:2026-12-16', {
      kind: 'dailyStats',
      id: '2026-12-16',
      data: { date: '2026-12-16', reviewed: 8, added: 0, points: 100 },
      deleted: false,
      client_updated_at: 1,
      server_seen_at: seen(),
    });
    await syncNow();
    expect(await db.dailyStats.get('2026-12-16')).toEqual({
      date: '2026-12-16',
      reviewed: 8,
      added: 1,
      points: 300,
    });
  });
});
