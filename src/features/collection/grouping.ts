/** Recherche et rangements de la collection (fonctions pures, testées). */
import type { Card, Folder } from '@/db/types';
import { normalizeTerm } from '@/lib/normalize';
import { UNKNOWN_AUTHOR } from '@/lib/text';

export type CollectionView = 'dossiers' | 'mots' | 'expressions' | 'recents';

export const VIEW_LABEL: Record<CollectionView, string> = {
  dossiers: 'Dossiers',
  expressions: 'Citations',
  mots: 'Formules',
  recents: 'Récents',
};

export interface SearchHit {
  /** Variante trouvée (si la phrase elle-même ne correspond pas). */
  synonym?: string;
}

/** Recherche sur la phrase, l'auteur et les variantes, sans accents ni majuscules. */
export function searchHit(
  c: Pick<Card, 'term' | 'synonyms'> & Partial<Pick<Card, 'author'>>,
  query: string,
): SearchHit | null {
  const q = normalizeTerm(query);
  if (!q) return {};
  if (normalizeTerm(c.term).includes(q)) return {};
  if (c.author && normalizeTerm(c.author).includes(q)) return {};
  const syn = (c.synonyms ?? []).find((s) => normalizeTerm(s).includes(q));
  return syn ? { synonym: syn } : null;
}

export interface Group {
  key: string;
  title: string;
  color?: string;
  muted?: boolean;
  cards: Card[];
}

const coll = new Intl.Collator('fr', { sensitivity: 'base' });
const DAY = 86_400_000;

function startOfDay(t: number) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Lettre de rangement : première lettre sans accent (« É » → « E »), sinon « # ». */
export function letterOf(term: string) {
  const l = normalizeTerm(term.replace(/^(l’|l'|s’|s'|se |à |a )/i, ''))
    .charAt(0)
    .toUpperCase();
  return /[A-Z]/.test(l) ? l : '#';
}

/** Groupe de date d'ajout : Aujourd'hui, Hier, Cette semaine, Ce mois-ci, puis par mois. */
export function dateGroup(t: number, now = Date.now()): { key: string; title: string } {
  const today = startOfDay(now);
  if (t >= today) return { key: 'today', title: 'Aujourd’hui' };
  if (t >= today - DAY) return { key: 'yesterday', title: 'Hier' };
  if (t >= today - 6 * DAY) return { key: 'week', title: 'Cette semaine' };
  const d = new Date(t);
  const n = new Date(now);
  if (d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth())
    return { key: 'month', title: 'Ce mois-ci' };
  const title = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  return {
    key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
    title: title.charAt(0).toUpperCase() + title.slice(1),
  };
}

export function groupCards(
  cards: Card[],
  view: CollectionView,
  folders: Folder[],
  sortInFolder: (a: Card, b: Card) => number,
  now = Date.now(),
): Group[] {
  if (view === 'dossiers') {
    const ids = new Set(folders.map((f) => f.id));
    const out: Group[] = folders.map((f) => ({
      key: f.id,
      title: f.name,
      color: f.color,
      cards: cards.filter((c) => c.folderId === f.id).sort(sortInFolder),
    }));
    out.push({
      key: 'non-rangees',
      title: 'Non rangées',
      color: '#9A97A8',
      muted: true,
      cards: cards.filter((c) => !c.folderId || !ids.has(c.folderId)).sort(sortInFolder),
    });
    return out.filter((g) => g.cards.length);
  }
  if (view === 'expressions') {
    // Citations rangées par auteur ; « Auteur inédit » et sans auteur à la fin.
    const m = new Map<string, Card[]>();
    for (const c of cards.filter((x) => x.kind === 'citation')) {
      const a = c.author?.trim() || '';
      m.set(a, [...(m.get(a) ?? []), c]);
    }
    const last = (a: string) => !a || normalizeTerm(a) === normalizeTerm(UNKNOWN_AUTHOR);
    return [...m.entries()]
      .sort(([a], [b]) => Number(last(a)) - Number(last(b)) || coll.compare(a, b))
      .map(([a, cs]) => ({
        key: a || '—',
        title: a || 'Sans auteur',
        muted: last(a),
        cards: cs.sort((x, y) => coll.compare(x.term, y.term)),
      }));
  }
  if (view === 'mots') {
    const kind = 'formule';
    const m = new Map<string, Card[]>();
    for (const c of cards.filter((x) => x.kind === kind)) {
      const l = letterOf(c.term);
      m.set(l, [...(m.get(l) ?? []), c]);
    }
    return [...m.entries()]
      .sort(([a], [b]) => (a === '#' ? 1 : b === '#' ? -1 : a.localeCompare(b)))
      .map(([l, cs]) => ({
        key: l,
        title: l === '#' ? 'Autres' : l,
        cards: cs.sort((a, b) => coll.compare(a.term, b.term)),
      }));
  }
  const m = new Map<string, Group>();
  for (const c of [...cards].sort((a, b) => b.createdAt - a.createdAt)) {
    const g = dateGroup(c.createdAt, now);
    if (!m.has(g.key)) m.set(g.key, { ...g, cards: [] });
    m.get(g.key)!.cards.push(c);
  }
  return [...m.values()];
}
