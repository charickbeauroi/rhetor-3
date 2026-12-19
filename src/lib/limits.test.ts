import { describe, expect, it } from 'vitest';
import { DEFAULT_LIMITS, limitsRule } from './limits';
import { completeSchemaFor, generateSchemaFor } from '@/ai/schemas';
import { generateCardsPrompt } from '@/ai/prompts/generateCards';

const L = { ...DEFAULT_LIMITS, definition: 50, example: 40, examplesCount: 1, synonymsCount: 2 };
const card = (over: Record<string, unknown> = {}) => ({
  kind: 'formule',
  term: 'Ataraxie',
  level: 'solennel',
  definition: 'Tranquillité de l’âme.',
  examples: [
    'Le sage vise l’ataraxie.',
    'Une phrase d’exemple beaucoup trop longue pour la limite fixée ici.',
  ],
  synonyms: ['quiétude', 'paix', 'sérénité'],
  origin: 'x'.repeat(500),
  distractors: ['Peur du vide.', 'Trouble moteur.', 'Indifférence feinte.'],
  ...over,
});

describe('règles de longueur', () => {
  it('le prompt annonce les limites choisies', () => {
    const p = generateCardsPrompt({
      kinds: ['formule'],
      levels: ['solennel'],
      count: 2,
      known: [],
      limits: L,
    });
    expect(p.user).toContain('sens (definition) : 50 caractères');
    expect(p.user).toContain('exactement 1 exemple');
    expect(limitsRule(L)).toContain('2 au plus');
  });

  it('recoupe exemples et synonymes, retire l’origine trop longue', () => {
    const r = generateSchemaFor(L).parse({ cards: [card()] });
    expect(r.cards[0].examples).toEqual(['Le sage vise l’ataraxie.']);
    expect(r.cards[0].synonyms).toHaveLength(2);
    expect(r.cards[0].origin).toBeUndefined();
  });

  it('écarte une carte à la définition trop longue, garde les autres', () => {
    const r = generateSchemaFor(L).parse({
      cards: [card({ term: 'Long', definition: 'd'.repeat(80) }), card()],
    });
    expect(r.cards.map((c) => c.term)).toEqual(['Ataraxie']);
  });

  it('rejette la réponse si toutes les cartes dépassent (→ correction par l’IA)', () => {
    const res = generateSchemaFor(L).safeParse({ cards: [card({ definition: 'd'.repeat(80) })] });
    expect(res.success).toBe(false);
    expect(res.error?.issues[0].message).toContain('sens > 50');
  });

  it('tolère un léger dépassement (10 %)', () => {
    expect(
      generateSchemaFor(L).safeParse({ cards: [card({ definition: 'd'.repeat(54) })] }).success,
    ).toBe(true);
  });

  it('complétion : définition trop longue rejetée', () => {
    expect(completeSchemaFor(L).safeParse({ definition: 'd'.repeat(90) }).success).toBe(false);
    expect(completeSchemaFor(L).safeParse({ definition: 'Courte.' }).success).toBe(true);
  });
});
