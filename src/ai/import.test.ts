import { describe, expect, it } from 'vitest';
import { improveSchemaFor, termsBatchSchemaFor } from './schemas';
import { cardsFromTermsPrompt } from './prompts/cardsFromTerms';
import { improveCardPrompt } from './prompts/improveCard';
import { DEFAULT_LIMITS } from '@/lib/limits';

const L = DEFAULT_LIMITS;
const full = (over: Record<string, unknown> = {}) => ({
  input: 'tirer les marons du feu',
  term: 'tirer les marrons du feu',
  corrected: true,
  kind: 'citation',
  level: 'courant',
  definition: 'Prendre des risques au seul profit d’un autre.',
  examples: ['Il a tiré les marrons du feu pour son associé.'],
  distractors: ['a', 'b', 'c'],
  ...over,
});

describe('import en lot', () => {
  it('le prompt liste les entrées dans l’ordre et demande la correction', () => {
    const p = cardsFromTermsPrompt({ terms: ['éphémère', 'tirer les marons du feu'], limits: L });
    expect(p.user).toContain('1. éphémère\n2. tirer les marons du feu');
    expect(p.user).toContain('exactement 2 fiche(s)');
    expect(p.user).toMatch(/orthographe/);
  });
  it('accepte une fiche corrigée et une entrée inconnue', () => {
    const r = termsBatchSchemaFor(L, 2).parse({
      cards: [full(), { input: 'blorgu', term: 'blorgu', unknown: true, note: 'Inconnu' }],
    });
    expect(r.cards[0].term).toBe('tirer les marrons du feu');
    expect(r.cards[1].unknown).toBe(true);
  });
  it('rejette un lot incomplet (→ correction par l’IA)', () => {
    expect(termsBatchSchemaFor(L, 3).safeParse({ cards: [full(), full()] }).success).toBe(false);
  });
  it('rejette une fiche sans distracteurs ou trop longue', () => {
    expect(
      termsBatchSchemaFor(L, 1).safeParse({ cards: [full({ distractors: [] })] }).success,
    ).toBe(false);
    expect(
      termsBatchSchemaFor(L, 1).safeParse({ cards: [full({ definition: 'x'.repeat(300) })] })
        .success,
    ).toBe(false);
  });
});

describe('amélioration d’une fiche', () => {
  it('le prompt demande des retouches minimales et la correction du terme', () => {
    const p = improveCardPrompt({ term: 'sérendipitée', definition: 'hasard heureux' }, L);
    expect(p.user).toContain('MINIMALES');
    expect(p.user).toContain('sérendipitée');
  });
  it('valide une réponse, accepte « unknown » seul', () => {
    expect(
      improveSchemaFor(L).safeParse({
        term: 'sérendipité',
        definition: 'Découverte heureuse par hasard.',
      }).success,
    ).toBe(true);
    expect(improveSchemaFor(L).safeParse({ unknown: true, term: 'blorgu' }).success).toBe(true);
    expect(improveSchemaFor(L).safeParse({ term: 'x', definition: 'd'.repeat(400) }).success).toBe(
      false,
    );
  });
});
