import { describe, expect, it } from 'vitest';
import type { DailyStat, GameSession } from '@/db/types';
import { DAY, todayKey } from '@/lib/dates';
import { bestStreak, computeStreak } from '@/lib/streak';
import { formatPart, mainPart, reconcile, snapshot, stateOf } from './badges';
import { levelOf } from './levels';

const NOW = new Date('2026-12-16T15:00:00').getTime();
const day = (i: number): DailyStat => ({
  date: todayKey(new Date(NOW - i * DAY)),
  reviewed: 3,
  added: 0,
  points: 100,
});
const exam = (i: number, correct: number, total = 10): GameSession => ({
  id: String(i) + correct,
  date: NOW - i * DAY,
  mode: 'def-terme',
  content: 'melange',
  score: 0,
  correct,
  total,
  bestStreak: 0,
  kind: 'examen',
});

describe('séries', () => {
  it('compte les jours consécutifs, même si aujourd’hui n’est pas encore actif', () => {
    const stats = [1, 2, 3].map(day);
    expect(computeStreak(stats, new Date(NOW))).toBe(3);
    expect(computeStreak([day(0), day(2)], new Date(NOW))).toBe(1);
    expect(bestStreak([day(5), day(4), day(3), day(1)])).toBe(3);
  });
});

describe('niveaux', () => {
  it('donne le niveau et la progression', () => {
    expect(levelOf(0).name).toBe('Apprenti');
    expect(levelOf(300).name).toBe('Curieux');
    expect(levelOf(750).progress).toBeCloseTo(0.5);
    expect(levelOf(99999).next).toBeNull();
  });
});

describe('badges', () => {
  it('Étincelle au premier examen à 80 %, Lauriers après 5 d’affilée', () => {
    const s = snapshot({
      stats: [],
      exams: [5, 4, 3, 2, 1].map((i) => exam(i, 8)),
      cardCount: 10,
      folderCount: 0,
      now: NOW,
    });
    expect(s.met.b1).toBe(true);
    expect(s.met.b4).toBe(true);
    const broken = snapshot({
      stats: [],
      exams: [...[5, 4, 3, 2].map((i) => exam(i, 8)), exam(1, 6)],
      cardCount: 10,
      folderCount: 0,
      now: NOW,
    });
    expect(broken.met.b4).toBe(false);
  });

  it('un badge perdu se reconquiert, Étincelle ne se perd jamais', () => {
    const met = {
      b1: true,
      b2: true,
      b3: false,
      b4: false,
      b5: false,
      b6: false,
      b7: false,
      b8: false,
      b9: false,
    };
    const a = reconcile(met, {}, 1);
    expect(a.gained).toEqual(['b1', 'b2']);
    const b = reconcile({ ...met, b1: false, b2: false }, a.next, 2);
    expect(b.lost).toEqual(['b2']);
    expect(stateOf('b1', b.next)).toBe('obtenu');
    expect(stateOf('b2', b.next)).toBe('perdu');
    expect(stateOf('b3', b.next)).toBe('verrouille');
    const c = reconcile(met, b.next, 3);
    expect(c.gained).toEqual(['b2']);
    expect(stateOf('b2', c.next)).toBe('obtenu');
  });
});

describe('progression des badges', () => {
  it('donne la progression de chaque critère', () => {
    const s = snapshot({ stats: [], exams: [], cardCount: 12, folderCount: 2 });
    expect(formatPart(s.parts.b3[0])).toBe('12 / 50 cartes');
    expect(formatPart(mainPart(s.parts.b5))).toBe('12 / 200 cartes');
    expect(formatPart(s.parts.b9[2])).toBe('0 % / 90 % de réussite');
  });
});
