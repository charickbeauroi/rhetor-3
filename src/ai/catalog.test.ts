import { describe, expect, it } from 'vitest';
import type { Provider } from '@/db/types';
import { CATALOG, catalogOf, nextLabel } from './catalog';

const prov = (over: Partial<Provider>): Provider => ({
  id: Math.random().toString(36),
  label: 'x',
  type: 'openai-compatible',
  model: 'm',
  apiKey: 'k',
  priority: 0,
  enabled: true,
  ...over,
});

describe('catalogue des IA', () => {
  it('ne propose que des IA gratuites (pas OpenAI, DeepSeek ni Claude)', () => {
    const ids = CATALOG.map((c) => c.id);
    expect(ids).not.toContain('openai');
    expect(ids).not.toContain('deepseek');
    expect(ids).not.toContain('anthropic');
    expect(CATALOG.every((c) => c.keyUrl.startsWith('https://'))).toBe(true);
  });

  it('reconnaît les anciennes clés par leur adresse', () => {
    expect(catalogOf(prov({ baseUrl: 'https://api.groq.com/openai/v1/' })).id).toBe('groq');
    expect(catalogOf(prov({ type: 'gemini' })).id).toBe('gemini');
    expect(catalogOf(prov({ baseUrl: 'https://api.openai.com/v1' })).id).toBe('custom');
    expect(catalogOf(prov({ catalogId: 'cohere' })).id).toBe('cohere');
  });

  it('numérote les clés de la même IA', () => {
    const gemini = CATALOG[0];
    expect(nextLabel(gemini, [])).toBe('Gemini');
    const one = [prov({ type: 'gemini', label: 'Gemini' })];
    expect(nextLabel(gemini, one)).toBe('Gemini 2');
    const two = [...one, prov({ type: 'gemini', label: 'Gemini 2' })];
    expect(nextLabel(gemini, two)).toBe('Gemini 3');
    // Une clé renommée ne bloque pas la numérotation.
    const renamed = [prov({ type: 'gemini', label: 'Perso' }), prov({ label: 'Gemini 2' })];
    expect(nextLabel(gemini, renamed)).toBe('Gemini 3');
  });
});
