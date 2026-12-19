import { normalizeTerm } from '@/lib/normalize';

export const MAX_IMPORT = 60;

/** Découpe une liste collée : une entrée par ligne, puces et numéros retirés, doublons fusionnés. */
export function parseTerms(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const t = raw
      .replace(/^\s*(?:[-•*·–—>]+|\d+\s*[.)\-:]|[a-z]\s*\))\s*/i, '')
      .replace(/^["«“'’]+|["»”]+$/g, '')
      .replace(/[\s,;.]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const n = normalizeTerm(t);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(t);
  }
  return out;
}

export function chunk<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}
