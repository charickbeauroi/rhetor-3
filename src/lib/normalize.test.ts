import { describe, expect, it } from 'vitest';
import { dedupe, findTermSpan, normalizeTerm, guessKind } from './normalize';
import { computePoints } from './score';

describe('normalisation', () => {
  it('ignore casse, accents, ponctuation', () => {
    expect(normalizeTerm('  Éphémère ! ')).toBe('ephemere');
    expect(normalizeTerm('Tirer les marrons du feu.')).toBe(
      normalizeTerm('tirer les MARRONS du feu'),
    );
    expect(normalizeTerm('À brûle-pourpoint')).toBe('a brule pourpoint');
  });
  it('dédoublonne contre la collection et à l’intérieur du lot', () => {
    const out = dedupe(
      [{ term: 'Ubiquité' }, { term: 'ubiquite' }, { term: 'Sérendipité' }],
      ['sérendipité'],
    );
    expect(out.map((x) => x.term)).toEqual(['Ubiquité']);
  });
  it('trouve un terme conjugué dans une phrase', () => {
    const s = 'Elle procrastinait chaque matin.';
    const span = findTermSpan(s, 'procrastiner');
    expect(span).not.toBeNull();
    expect(s.slice(span![0], span![1])).toBe('procrastinait');
  });
});

describe('points', () => {
  it('0 si faux, base + bonus sinon', () => {
    expect(computePoints(false, 1000, 3)).toBe(0);
    expect(computePoints(true, 10_000, 1)).toBe(10);
    expect(computePoints(true, 0, 1)).toBe(15);
    expect(computePoints(true, 10_000, 10)).toBe(15);
  });
});

describe('guessKind', () => {
  it('entre guillemets → citation ; sinon formule', () => {
    expect(guessKind('en dépit de')).toBe('formule');
    expect(guessKind('à l’instar de')).toBe('formule');
    expect(guessKind(' « Je pense, donc je suis. » ')).toBe('citation');
    expect(guessKind('"Veni, vidi, vici"')).toBe('citation');
  });
});
