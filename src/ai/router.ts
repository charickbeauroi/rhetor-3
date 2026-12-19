import type { ZodType } from 'zod';
import type { Provider } from '@/db/types';
import { todayKey } from '@/lib/dates';
import { AIError, type AIAdapter, type ChatMessage } from './types';
import { extractJson } from './json';

export interface RouterDeps {
  loadProviders(): Promise<Provider[]>;
  updateProvider(id: string, patch: Partial<Provider>): Promise<void>;
  /** Retourne la clé en clair (déchiffrée si besoin). */
  getKey(p: Provider): Promise<string>;
  adapterFor(type: string): AIAdapter;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  quotaPauseHours?: number;
  timeoutMs?: number;
  onActive?: (p: Provider) => void;
}

export interface Attempt {
  provider: string;
  error: string;
  kind: AIError['kind'];
}

/** Demande interrompue par l'appelant (délai global dépassé, connexion perdue) : aucune clé n'est pénalisée. */
export class AIAborted extends Error {
  constructor(public reason: 'timeout' | 'offline' | 'cancel') {
    super(
      reason === 'timeout'
        ? 'L’IA n’a pas répondu à temps'
        : reason === 'offline'
          ? 'La connexion a été perdue'
          : 'Demande annulée',
    );
    this.name = 'AIAborted';
  }
}

/** Raison d'un arrêt demandé par l'appelant (lue dans `signal.reason`). */
export function abortReason(signal: AbortSignal): AIAborted['reason'] {
  const r: unknown = signal.reason;
  if (r === 'offline' || r === 'timeout' || r === 'cancel') return r;
  return 'cancel';
}

/** Signal qui s'arrête dès que l'un des signaux donnés s'arrête (sans dépendre d'AbortSignal.any). */
export function anySignal(signals: (AbortSignal | undefined)[]): AbortSignal {
  const ctrl = new AbortController();
  for (const s of signals) {
    if (!s) continue;
    if (s.aborted) {
      ctrl.abort(s.reason);
      break;
    }
    s.addEventListener('abort', () => ctrl.abort(s.reason), { once: true });
  }
  return ctrl.signal;
}

export class AllProvidersFailed extends Error {
  constructor(public attempts: Attempt[]) {
    super('Aucune IA disponible pour le moment');
    this.name = 'AllProvidersFailed';
  }
}

const MIN = 60_000;
const HOUR = 60 * MIN;

/** Fournisseurs utilisables maintenant, triés par priorité. */
export function usableProviders(list: Provider[], now: number): Provider[] {
  return list
    .filter((p) => p.enabled && !p.invalid && (!p.pausedUntil || p.pausedUntil <= now))
    .sort((a, b) => a.priority - b.priority);
}

export function pausePatch(
  kind: AIError['kind'],
  now: number,
  quotaHours: number,
  msg: string,
): Partial<Provider> {
  switch (kind) {
    case 'quota':
      return { pausedUntil: now + quotaHours * HOUR, lastError: msg };
    case 'auth':
      return { invalid: true, lastError: msg };
    case 'server':
    case 'timeout':
    case 'network':
      return { pausedUntil: now + 5 * MIN, lastError: msg };
    default:
      return { lastError: msg };
  }
}

// Seule une erreur serveur mérite un second essai sur la même IA ; un délai dépassé ferait attendre deux fois.
const TRANSIENT = new Set(['server']);

/**
 * Appelle les fournisseurs dans l'ordre jusqu'à obtenir un JSON valide.
 * Quota / clé invalide / 5xx / timeout → bascule silencieuse vers le suivant.
 * JSON invalide → 1 nouvelle tentative avec message de correction, puis bascule.
 */
export async function runJSON<T>(
  deps: RouterDeps,
  req: {
    system: string;
    user: string;
    temperature?: number;
    maxTokens?: number;
    onText?: (soFar: string) => void;
    /** Arrêt demandé par l'appelant (délai global, connexion perdue). */
    signal?: AbortSignal;
  },
  schema: ZodType<T, unknown>,
): Promise<{ data: T; provider: Provider }> {
  const outer = req.signal;
  const stopIfAborted = () => {
    if (outer?.aborted) throw new AIAborted(abortReason(outer));
  };
  stopIfAborted();
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const quotaHours = deps.quotaPauseHours ?? 6;
  const timeoutMs = deps.timeoutMs ?? 90_000;
  const attempts: Attempt[] = [];
  const list = usableProviders(await deps.loadProviders(), now());

  for (const p of list) {
    stopIfAborted();
    const adapter = deps.adapterFor(p.type);
    let apiKey: string;
    try {
      apiKey = await deps.getKey(p);
    } catch {
      attempts.push({ provider: p.label, error: 'Clé verrouillée', kind: 'auth' });
      continue;
    }
    let messages: ChatMessage[] = [{ role: 'user', content: req.user }];
    // Compteur d'appels du jour (affiché dans Paramètres, propre à l'appareil).
    const day = todayKey(new Date(now()));
    let calls = p.usage?.date === day ? p.usage.calls : 0;
    let jsonRetries = 0;
    let transientRetries = 0;

    while (true) {
      try {
        stopIfAborted();
        const perCall =
          typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal
            ? AbortSignal.timeout(timeoutMs)
            : undefined;
        const signal = outer ? anySignal([outer, perCall]) : perCall;
        deps.onActive?.(p);
        calls++;
        await deps.updateProvider(p.id, { usage: { date: day, calls } });
        const text = await adapter.complete(
          {
            system: req.system,
            messages,
            json: true,
            temperature: req.temperature,
            maxTokens: req.maxTokens,
            onText: req.onText,
          },
          { apiKey, model: p.model, baseUrl: p.baseUrl, signal },
        );
        let parsed: unknown;
        try {
          parsed = extractJson(text);
        } catch {
          throw new AIError('bad-json', 'JSON illisible');
        }
        const result = schema.safeParse(parsed);
        if (!result.success) {
          throw new AIError(
            'bad-json',
            `JSON non conforme : ${result.error.issues
              .slice(0, 3)
              .map((i) => `${i.path.join('.')} ${i.message}`)
              .join(' ; ')}`,
          );
        }
        await deps.updateProvider(p.id, {
          lastUsedAt: now(),
          lastError: undefined,
          pausedUntil: undefined,
        });
        return { data: result.data, provider: p };
      } catch (e) {
        // Arrêt voulu par l'appelant : on s'arrête là, sans mettre la clé en pause.
        stopIfAborted();
        const err =
          e instanceof AIError
            ? e
            : new AIError('other', e instanceof Error ? e.message : String(e));
        if (err.kind === 'bad-json' && jsonRetries < 1) {
          jsonRetries++;
          // Un seul message utilisateur, complété : certains modèles (Gemini 3.x) refusent
          // une conversation contenant une fausse réponse de l'IA.
          messages = [
            {
              role: 'user',
              content: `${req.user}\n\nATTENTION : une première réponse n'était pas valide (${err.message}). Renvoie UNIQUEMENT l'objet JSON demandé, conforme au schéma et aux limites de longueur, sans aucun texte autour.`,
            },
          ];
          continue;
        }
        if (TRANSIENT.has(err.kind) && transientRetries < 1) {
          transientRetries++;
          await sleep(600);
          continue;
        }
        attempts.push({ provider: p.label, error: err.message, kind: err.kind });
        await deps.updateProvider(p.id, pausePatch(err.kind, now(), quotaHours, err.message));
        if (err.kind === 'network' && typeof navigator !== 'undefined' && !navigator.onLine) {
          throw new AllProvidersFailed(attempts);
        }
        break; // fournisseur suivant
      }
    }
  }
  throw new AllProvidersFailed(attempts);
}
