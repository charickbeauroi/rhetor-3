import { describe, expect, it } from 'vitest';
import { newCard } from '@/db/defaults';
import { buildQuestion } from './buildQuestions';
import { kitBatchSchemaFor, sortSchemaFor } from '@/ai/schemas';
import { DEFAULT_LIMITS } from '@/lib/limits';

const mk = (term: string, definition: string, extra = {}) =>
  newCard({ term, definition, examples: [`Elle aime le mot ${term} ici.`], ...extra });

describe('questions de jeu', () => {
  const joie = mk('joie', 'Sentiment de grand bonheur.', { synonyms: ['allégresse'] });
  const alleg = mk('allégresse', 'Joie très vive.');
  const pool = [
    joie,
    alleg,
    mk('ataraxie', 'Calme total de l’esprit.'),
    mk('vergogne', 'Sentiment de honte.'),
    mk('palinodie', 'Changement complet d’avis.'),
  ];

  it('kit IA complet → question non provisoire', () => {
    const c = mk('aménité', 'Douceur gentille.', {
      distractors: ['a', 'b', 'c'],
      termDistractors: ['x', 'y', 'z'],
    });
    const q = buildQuestion(c, 'def-terme', pool)!;
    expect(q.provisional).toBe(false);
    expect(q.options.sort()).toEqual(['aménité', 'x', 'y', 'z'].sort());
  });

  it('sans kit : pièges pris dans la collection, jamais un synonyme', () => {
    for (let i = 0; i < 20; i++) {
      const q = buildQuestion(joie, 'def-terme', pool)!;
      expect(q.provisional).toBe(true);
      expect(q.options).not.toContain('allégresse');
      expect(q.options).toContain('joie');
    }
  });
});

describe('schémas : kits et rangement', () => {
  it('kit par lot : accepte les kits complets, ignore les identifiants inconnus', () => {
    const r = kitBatchSchemaFor(DEFAULT_LIMITS, ['a', 'b']).parse({
      kits: [
        { id: 'a', distractors: ['1', '2', '3'], termDistractors: ['x', 'y', 'z'] },
        {
          id: 'b',
          distractors: ['1', '2', '3', '4'],
          termDistractors: ['x', 'y', 'z'],
          example: 'Une phrase.',
        },
        { id: 'zzz', distractors: ['1', '2', '3'], termDistractors: ['x', 'y', 'z'] },
      ],
    });
    expect(r.kits.map((k) => k.id)).toEqual(['a', 'b']);
    expect(r.kits[1].distractors).toHaveLength(3);
  });
  it('kit refusé sans mots pièges', () => {
    expect(
      kitBatchSchemaFor(DEFAULT_LIMITS, ['a']).safeParse({
        kits: [{ id: 'a', distractors: ['1', '2', '3'], termDistractors: [] }],
      }).success,
    ).toBe(false);
  });
  it('rangement : au moins 60 % des cartes rangées', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    expect(
      sortSchemaFor(ids).safeParse({ assignments: [{ id: 'a', folder: 'Nature' }] }).success,
    ).toBe(false);
    expect(
      sortSchemaFor(ids).safeParse({
        assignments: ids.slice(0, 3).map((id) => ({ id, folder: 'Nature' })),
      }).success,
    ).toBe(true);
  });
});
