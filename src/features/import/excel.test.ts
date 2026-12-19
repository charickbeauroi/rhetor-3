import { describe, expect, it } from 'vitest';
import { analyze, parseCsv, readPasted } from './excel';

describe('parseCsv', () => {
  it('détecte le point-virgule et gère les guillemets', () => {
    const m = parseCsv('Terme*;Définition*\n"à brûle-pourpoint";"Brusquement; sans préparer"\n');
    expect(m[0]).toEqual(['Terme*', 'Définition*']);
    expect(m[1]).toEqual(['à brûle-pourpoint', 'Brusquement; sans préparer']);
  });
});

describe('analyze', () => {
  it('trie prêtes, doublons et lignes sans définition', () => {
    const res = analyze(
      [
        { term: 'sérendipité', definition: 'Découverte heureuse due au hasard.', folder: 'Idées' },
        { term: 'Sérendipité', definition: 'Doublon dans le fichier.' },
        { term: 'éphémère', definition: 'Déjà connu.' },
        { term: 'tirer les marrons du feu' },
        {
          term: 'prendre la mouche',
          definition: 'Se vexer.',
          synonyms: 'se froisser ; s’offusquer',
        },
      ],
      new Set(['ephemere']),
    );
    expect(res.ready.map((r) => r.card.term)).toEqual(['sérendipité', 'prendre la mouche']);
    expect(res.ready[1].card.kind).toBe('formule');
    expect(res.ready[1].card.synonyms).toEqual(['se froisser', 's’offusquer']);
    expect(res.ready[0].folder).toBe('Idées');
    expect(res.duplicates).toHaveLength(2);
    expect(res.invalid).toEqual([
      { line: 5, term: 'tirer les marrons du feu', reason: 'Sens manquant' },
    ]);
  });

  it('kit incomplet = vide (kit provisoire en jeu)', () => {
    const res = analyze([{ term: 'ire', definition: 'Colère.', d1: 'a', d2: 'b' }], new Set());
    expect(res.ready[0].card.distractors).toEqual([]);
  });
});

describe('code CSV collé', () => {
  it('lit le bloc de code d’une IA, avec ou sans balises', () => {
    const code =
      '```csv\n"Terme*";"Type";"Classe grammaticale";"Définition*"\n"éphémère";"Mot";"adjectif";"Qui ne dure que très peu de temps."\n"avoir le cafard";"";"locution verbale";"Se sentir triste."\n```';
    const rows = readPasted(code);
    expect(rows).toHaveLength(2);
    expect(rows[0].term).toBe('éphémère');
    expect(rows[1].definition).toBe('Se sentir triste.');
  });
  it('accepte des lignes sans titres (ordre du modèle) et un tableau copié', () => {
    expect(readPasted('"sagace";"Mot";"adjectif";"Qui comprend vite."')[0].definition).toBe(
      'Qui comprend vite.',
    );
    expect(readPasted('Terme*\tDéfinition*\nacerbe\tDur et blessant.')[0].term).toBe('acerbe');
  });
});
