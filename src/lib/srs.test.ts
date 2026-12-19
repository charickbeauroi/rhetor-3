import { describe, expect, it } from 'vitest';
import { initialSrs, schedule } from './srs';
import { DAY } from './dates';

const NOW = 1_700_000_000_000;

describe('SM-2 simplifié', () => {
  it('première bonne réponse → 1 jour', () => {
    const s = schedule(initialSrs(NOW), 4, NOW);
    expect(s.repetitions).toBe(1);
    expect(s.interval).toBe(1);
    expect(s.dueAt).toBe(NOW + DAY);
  });
  it('deuxième → 3 jours, troisième → interval × ease', () => {
    let s = schedule(initialSrs(NOW), 4, NOW);
    s = schedule(s, 4, NOW);
    expect(s.interval).toBe(3);
    const ease = s.ease;
    s = schedule(s, 4, NOW);
    expect(s.interval).toBeCloseTo(3 * ease, 1);
  });
  it('« À revoir » remet à zéro', () => {
    let s = schedule(initialSrs(NOW), 5, NOW);
    s = schedule(s, 5, NOW);
    s = schedule(s, 0, NOW);
    expect(s.repetitions).toBe(0);
    expect(s.interval).toBe(0);
    expect(s.dueAt).toBeLessThanOrEqual(NOW + DAY);
  });
  it('ease : Facile +0.1, Bien inchangé, Difficile −0.14, plancher 1.3', () => {
    expect(schedule(initialSrs(NOW), 5, NOW).ease).toBeCloseTo(2.6);
    expect(schedule(initialSrs(NOW), 4, NOW).ease).toBeCloseTo(2.5);
    expect(schedule(initialSrs(NOW), 3, NOW).ease).toBeCloseTo(2.36);
    let s = initialSrs(NOW);
    for (let i = 0; i < 30; i++) s = schedule(s, 3, NOW);
    expect(s.ease).toBe(1.3);
  });
});
