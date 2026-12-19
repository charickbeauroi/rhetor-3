import { describe, expect, it } from 'vitest';
import { chunk, parseTerms } from './parse';

describe('lecture d’une liste collée', () => {
  it('une entrée par ligne, puces/numéros retirés, vides ignorées', () => {
    const text = `- éphémère
2. tirer les marons du feu
• « à brûle-pourpoint »

3) sérendipité ;
   avoir maille à partir,`;
    expect(parseTerms(text)).toEqual([
      'éphémère',
      'tirer les marons du feu',
      'à brûle-pourpoint',
      'sérendipité',
      'avoir maille à partir',
    ]);
  });
  it('fusionne les doublons (casse, accents)', () => {
    expect(parseTerms('Éphémère\nephemere\nÉPHÉMÈRE')).toEqual(['Éphémère']);
  });
  it('garde les virgules internes d’une expression', () => {
    expect(parseTerms('qui vivra, verra')).toEqual(['qui vivra, verra']);
  });
  it('découpe en lots', () => {
    expect(chunk([1, 2, 3, 4, 5, 6, 7], 5)).toEqual([
      [1, 2, 3, 4, 5],
      [6, 7],
    ]);
  });
});
