import { SYSTEM_LEXICOGRAPHE } from './shared';

/** Rangement de cartes dans des dossiers thématiques (existants ou nouveaux). */
export function sortFoldersPrompt(
  cards: { id: string; term: string; definition: string }[],
  folders: string[],
) {
  const user = `Range ces cartes de vocabulaire dans des dossiers THÉMATIQUES.

Dossiers existants : ${folders.length ? folders.map((f) => `« ${f} »`).join(', ') : '(aucun)'}

Cartes :
${cards.map((c) => `- ${c.id} : ${c.term} — ${c.definition.slice(0, 90)}`).join('\n')}

Consignes :
- Pour chaque carte, choisis le dossier existant qui convient le mieux, en recopiant son nom EXACTEMENT.
- Si aucun ne convient, invente un nouveau dossier : un thème clair et général, 1 à 3 mots, avec majuscule initiale (ex. « Caractère », « Émotions », « Nature », « Argent », « Temps », « Parole »). Évite les dossiers trop précis : regroupe.
- Crée le moins de nouveaux dossiers possible (6 au plus pour ce lot) ; chaque nouveau dossier doit regrouper idéalement plusieurs cartes.
- Chaque carte va dans UN seul dossier.

Schéma JSON exact :
{ "assignments": [ { "id": "string", "folder": "nom du dossier" } ] }`;
  return { system: SYSTEM_LEXICOGRAPHE, user, temperature: 0.2, maxTokens: 4000 };
}
