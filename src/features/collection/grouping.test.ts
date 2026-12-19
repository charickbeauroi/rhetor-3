import { describe, expect, it } from 'vitest';
import type { Card } from '@/db/types';
import { newCard } from '@/db/defaults';
import { dateGroup, groupCards, letterOf, searchHit } from './grouping';

const NOW = new Date('2026-12-16T15:00:00').getTime();
const DAY = 86_400_000;
const card = (term: string, extra: Partial<Card> = {}) =>
  ({ ...newCard({ term, definition: 'd' }), ...extra }) as Card;

describe('recherche', () => {
  it('trouve la phrase, l’auteur ou une variante, sans accents, jamais le sens', () => {
    const q = card('« Je pense, donc je suis. »', { kind: 'citation', author: 'René Descartes' });
    expect(searchHit(q, 'descartes')).toEqual({});
    const c = card('affable', { synonyms: ['aimable', 'avenant'], definition: 'gentil' });
    expect(searchHit(c, 'AFF')).toEqual({});
    expect(searchHit(c, 'avénant')).toEqual({ synonym: 'avenant' });
    expect(searchHit(c, 'gentil')).toBeNull();
  });
});

describe('rangements', () => {
  it('range par lettre et par date', () => {
    expect(letterOf('Éphémère')).toBe('E');
    expect(letterOf('1789')).toBe('#');
    expect(dateGroup(NOW - 1000, NOW).title).toBe('Aujourd’hui');
    expect(dateGroup(NOW - DAY, NOW).title).toBe('Hier');
    expect(dateGroup(NOW - 4 * DAY, NOW).title).toBe('Cette semaine');
    expect(dateGroup(new Date('2026-10-03').getTime(), NOW).title).toBe('Octobre 2026');
  });

  it('groupe les mots par lettre et les dossiers dans l’ordre', () => {
    const cards = [
      card('zèle', { kind: 'formule' }),
      card('affable', { kind: 'formule', folderId: 'f1' }),
      card('faire mouche', { kind: 'citation' }),
    ];
    const g = groupCards(cards, 'mots', [], () => 0, NOW);
    expect(g.map((x) => x.title)).toEqual(['A', 'Z']);
    const d = groupCards(
      cards,
      'dossiers',
      [{ id: 'f1', name: 'Caractère', color: '#000', order: 0, createdAt: 0, updatedAt: 0 }],
      () => 0,
      NOW,
    );
    const a = groupCards(
      [
        card('« b »', { kind: 'citation', author: 'Auteur inédit' }),
        card('« a »', { kind: 'citation', author: 'Victor Hugo' }),
        card('« c »', { kind: 'citation', author: 'Albert Camus' }),
      ],
      'expressions',
      [],
      () => 0,
      NOW,
    );
    expect(a.map((x) => x.title)).toEqual(['Albert Camus', 'Victor Hugo', 'Auteur inédit']);
    expect(d.map((x) => [x.title, x.cards.length])).toEqual([
      ['Caractère', 1],
      ['Non rangées', 2],
    ]);
  });
});
