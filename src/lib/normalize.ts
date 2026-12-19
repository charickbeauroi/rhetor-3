/** Normalisation pour la détection de doublons : minuscules, sans accents, sans ponctuation. */
export function normalizeTerm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function dedupe<T extends { term: string }>(items: T[], known: Iterable<string>): T[] {
  const seen = new Set<string>();
  for (const k of known) seen.add(normalizeTerm(k));
  const out: T[] = [];
  for (const it of items) {
    const n = normalizeTerm(it.term);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(it);
  }
  return out;
}

/** Trouve le terme (ou une forme proche) dans une phrase, pour le mettre en évidence ou le masquer. */
export function findTermSpan(sentence: string, term: string): [number, number] | null {
  const strip = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const s = strip(sentence);
  const t = strip(term).trim();
  if (!t) return null;
  let i = s.indexOf(t);
  if (i >= 0) return [i, i + t.length];
  // forme conjuguée/accordée : on cherche le radical des mots significatifs
  const words = t.split(/\s+/).filter((w) => w.length > 2);
  if (words.length === 0) return null;
  const stem = (w: string) => w.slice(0, Math.max(3, Math.ceil(w.length * 0.7)));
  const first = stem(words[0]);
  i = s.indexOf(first);
  if (i < 0) return null;
  // étend jusqu'à la fin du dernier mot du terme trouvé
  const last = stem(words[words.length - 1]);
  let endIdx = words.length > 1 ? s.indexOf(last, i + first.length) : i;
  if (endIdx < 0 || endIdx - i > t.length + 20) endIdx = i;
  const tail = s.slice(endIdx).match(/^[\p{L}-]+/u);
  return [i, endIdx + (tail ? tail[0].length : first.length)];
}

/**
 * Type d'une carte d'après sa phrase : entre guillemets → citation ; sinon formule
 * (connecteur, tournure). L'utilisateur ou l'IA peuvent corriger.
 */
export function guessKind(term: string): 'formule' | 'citation' {
  return /^[«"“]/.test(term.trim()) ? 'citation' : 'formule';
}
