// Branche le routeur sur la base locale et le déverrouillage des clés.
import { db } from '@/db/db';
import { getSettings } from '@/db/repo';
import type { Provider } from '@/db/types';
import { getAdapter } from './registry';
import { runJSON, type RouterDeps } from './router';
import { useSession } from '@/app/sessionStore';
import { decryptString } from '@/lib/crypto';
import type { ZodType } from 'zod';
import { isServerProvider, patchServerProvider, serverChatProvider, serverKey } from './serverAI';

async function getKey(p: Provider): Promise<string> {
  if (isServerProvider(p)) return serverKey();
  if (!p.apiKey.startsWith('enc:')) return p.apiKey;
  const key = useSession.getState().cryptoKey;
  if (!key) throw new Error('verrouillé');
  return decryptString(key, p.apiKey);
}

export async function makeDeps(): Promise<RouterDeps> {
  const s = await getSettings();
  return {
    loadProviders: async () => {
      const own = await db.providers.toArray();
      const server = serverChatProvider();
      return server ? [...own, server] : own;
    },
    updateProvider: async (id, patch) => {
      if (id.startsWith('rhetor-serveur')) patchServerProvider(id, patch);
      else await db.providers.update(id, patch);
    },
    getKey,
    adapterFor: getAdapter,
    quotaPauseHours: s.quotaPauseHours,
    onActive: (p) => useSession.getState().setActiveProvider(p.label),
  };
}

export async function askJSON<T>(
  req: {
    system: string;
    user: string;
    temperature?: number;
    maxTokens?: number;
    onText?: (soFar: string) => void;
    signal?: AbortSignal;
  },
  schema: ZodType<T, unknown>,
) {
  return runJSON(await makeDeps(), req, schema);
}

/** Délai maximal du test d'une clé. */
export const TEST_TIMEOUT_MS = 60_000;

/** Teste une seule clé (bouton « Tester la clé »), sans bascule. */
export async function testProvider(p: Provider): Promise<string> {
  const adapter = getAdapter(p.type);
  const apiKey = await getKey(p);
  const text = await adapter.complete(
    {
      system: 'Tu réponds uniquement en JSON.',
      messages: [{ role: 'user', content: 'Réponds exactement {"ok": true}' }],
      json: true,
      temperature: 0,
      maxTokens: 50,
    },
    { apiKey, model: p.model, baseUrl: p.baseUrl, signal: AbortSignal.timeout(TEST_TIMEOUT_MS) },
  );
  return text;
}
