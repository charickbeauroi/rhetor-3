import { AIError } from './types';

const QUOTA_RE = /RESOURCE_EXHAUSTED|insufficient_quota|quota|rate.?limit|credit/i;
// Google renvoie une clé fausse en 400 (et non 401/403).
const BAD_KEY_RE =
  /API_KEY_INVALID|API key not valid|API key expired|invalid api key|invalid_api_key/i;

/** Classe une réponse HTTP en erreur typée (jamais de clé dans le message). */
export async function toAIError(res: Response): Promise<AIError> {
  let body = '';
  try {
    body = (await res.text()).slice(0, 400);
  } catch {
    /* corps illisible */
  }
  const s = res.status;
  const msg = `HTTP ${s}${body ? ` — ${body.replace(/\s+/g, ' ')}` : ''}`;
  if (s === 429 || s === 402 || (s === 400 && QUOTA_RE.test(body)))
    return new AIError('quota', msg, s);
  if (s === 401 || s === 403 || (s === 400 && BAD_KEY_RE.test(body)))
    return new AIError('auth', msg, s);
  if (s >= 500) return new AIError('server', msg, s);
  return new AIError('other', msg, s);
}

export async function postJSON(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal,
      cache: 'no-store',
    });
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'AbortError' || e.name === 'TimeoutError'))
      throw new AIError('timeout', 'Délai dépassé');
    throw new AIError('network', 'Réseau indisponible');
  }
  if (!res.ok) throw await toAIError(res);
  return res.json();
}

/**
 * Requête en flux (SSE) : lit les lignes « data: … », extrait le texte de chaque morceau avec `pick`
 * et appelle `onText` avec le texte cumulé. Renvoie le texte complet.
 */
export async function postStream(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal: AbortSignal | undefined,
  pick: (chunk: unknown) => string,
  onText: (soFar: string) => void,
): Promise<string> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal,
      cache: 'no-store',
    });
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'AbortError' || e.name === 'TimeoutError'))
      throw new AIError('timeout', 'Délai dépassé');
    throw new AIError('network', 'Réseau indisponible');
  }
  if (!res.ok) throw await toAIError(res);
  // Certains fournisseurs ignorent le flux et renvoient une réponse JSON complète.
  if ((res.headers.get('content-type') ?? '').includes('application/json')) {
    let all = '';
    try {
      all = pick(await res.json());
    } catch {
      throw new AIError('server', 'Réponse illisible');
    }
    onText(all);
    return all;
  }
  if (!res.body) {
    // Pas de flux disponible : on lit tout d'un coup.
    const raw = await res.text();
    let all = '';
    for (const line of raw.split('\n')) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const d = t.slice(5).trim();
      if (!d || d === '[DONE]') continue;
      try {
        all += pick(JSON.parse(d));
      } catch {
        /* morceau illisible ignoré */
      }
    }
    onText(all);
    return all;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let all = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl: number;
      while ((nl = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (!line.startsWith('data:')) continue;
        const d = line.slice(5).trim();
        if (!d || d === '[DONE]') continue;
        try {
          const piece = pick(JSON.parse(d));
          if (piece) {
            all += piece;
            onText(all);
          }
        } catch {
          /* morceau illisible ignoré */
        }
      }
    }
  } catch (e) {
    if (e instanceof DOMException && (e.name === 'AbortError' || e.name === 'TimeoutError'))
      throw new AIError('timeout', 'Délai dépassé');
    throw new AIError('network', 'Connexion interrompue');
  }
  return all;
}
