import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Provider } from '@/db/types';
import { AIError, type AIAdapter } from './types';
import { AllProvidersFailed, runJSON, type RouterDeps } from './router';
import { extractJson } from './json';
import { generateResponseSchema } from './schemas';

const NOW = 1_000_000;
const mk = (id: string, priority: number, extra: Partial<Provider> = {}): Provider => ({
  id,
  label: id,
  type: id,
  model: 'm',
  apiKey: 'k',
  priority,
  enabled: true,
  ...extra,
});

function setup(behaviours: Record<string, Array<string | AIError>>, providers: Provider[]) {
  const calls: string[] = [];
  const updates: Record<string, Partial<Provider>> = {};
  const deps: RouterDeps = {
    loadProviders: async () => providers,
    updateProvider: async (id, patch) => {
      updates[id] = { ...updates[id], ...patch };
    },
    getKey: async (p) => p.apiKey,
    adapterFor: (type) =>
      ({
        type,
        label: type,
        presets: [],
        needsBaseUrl: false,
        complete: async () => {
          calls.push(type);
          const next = behaviours[type].shift();
          if (next instanceof AIError) throw next;
          return next ?? '';
        },
      }) as AIAdapter,
    now: () => NOW,
    sleep: async () => {},
  };
  return { deps, calls, updates };
}

const schema = z.object({ ok: z.boolean() });
const req = { system: 's', user: 'u' };

describe('AIRouter', () => {
  it('bascule silencieusement après un quota et met la clé en pause', async () => {
    const { deps, calls, updates } = setup(
      { a: [new AIError('quota', '429', 429)], b: ['{"ok":true}'] },
      [mk('a', 0), mk('b', 1)],
    );
    const r = await runJSON(deps, req, schema);
    expect(r.provider.id).toBe('b');
    expect(calls).toEqual(['a', 'b']);
    expect(updates.a.pausedUntil).toBe(NOW + 6 * 3600_000);
  });

  it('clé invalide → marquée invalide', async () => {
    const { deps, updates } = setup({ a: [new AIError('auth', '401', 401)], b: ['{"ok":true}'] }, [
      mk('a', 0),
      mk('b', 1),
    ]);
    await runJSON(deps, req, schema);
    expect(updates.a.invalid).toBe(true);
  });

  it('5xx : un retry court puis bascule', async () => {
    const { deps, calls } = setup(
      { a: [new AIError('server', '503'), new AIError('server', '503')], b: ['{"ok":true}'] },
      [mk('a', 0), mk('b', 1)],
    );
    await runJSON(deps, req, schema);
    expect(calls).toEqual(['a', 'a', 'b']);
  });

  it('JSON invalide : 1 correction puis bascule', async () => {
    const { deps, calls } = setup(
      { a: ['pas du json', '{"nope":1}'], b: ['```json\n{"ok":false}\n```'] },
      [mk('a', 0), mk('b', 1)],
    );
    const r = await runJSON(deps, req, schema);
    expect(r.data.ok).toBe(false);
    expect(calls).toEqual(['a', 'a', 'b']);
  });

  it('ignore fournisseurs en pause / désactivés, respecte la priorité', async () => {
    const { deps, calls } = setup({ a: [], b: [], c: ['{"ok":true}'] }, [
      mk('a', 0, { pausedUntil: NOW + 1 }),
      mk('b', 1, { enabled: false }),
      mk('c', 2),
    ]);
    await runJSON(deps, req, schema);
    expect(calls).toEqual(['c']);
  });

  it('tous en échec → AllProvidersFailed avec le détail', async () => {
    const { deps } = setup({ a: [new AIError('quota', 'q')] }, [mk('a', 0)]);
    await expect(runJSON(deps, req, schema)).rejects.toBeInstanceOf(AllProvidersFailed);
  });
});

describe('parsing IA', () => {
  it('extrait le JSON d’un bloc de code entouré de texte', () => {
    expect(extractJson('Voici :\n```json\n{"a":1}\n```\nBonne journée')).toEqual({ a: 1 });
  });
  it('valide et normalise une carte (niveau accentué, examples tronqués)', () => {
    const r = generateResponseSchema.parse({
      cards: [
        {
          kind: 'Mot',
          term: ' Ataraxie ',
          level: 'Littéraire',
          definition: 'Tranquillité de l’âme.',
          examples: ['a', 'b', 'c', 'd'],
          distractors: ['x', 'y', 'z', 'w'],
          origin: null,
        },
      ],
    });
    expect(r.cards[0].level).toBe('litteraire');
    expect(r.cards[0].term).toBe('Ataraxie');
    expect(r.cards[0].examples).toHaveLength(3);
    expect(r.cards[0].distractors).toHaveLength(3);
    expect(r.cards[0].origin).toBeUndefined();
  });
  it('rejette une carte sans distracteurs', () => {
    expect(() =>
      generateResponseSchema.parse({
        cards: [
          {
            kind: 'formule',
            term: 'x',
            level: 'solennel',
            definition: 'abc',
            examples: ['e'],
            distractors: [],
          },
        ],
      }),
    ).toThrow();
  });
});
