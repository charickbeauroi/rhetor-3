import { sendErrorReport } from '@/features/contest/contest';

/** Erreurs sans intérêt : extensions du navigateur, coupures réseau, bruit connu. */
const NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /Failed to fetch|Load failed|NetworkError|network error/i,
  /chrome-extension:|moz-extension:|safari-extension:/i,
  /AbortError|The user aborted|cancell?ed/i,
];

const seen = new Set<string>();
let sent = 0;

/** Envoie une erreur au serveur : au plus 8 par visite, chacune une seule fois. */
export function reportError(error: unknown) {
  const e = error instanceof Error ? error : new Error(String(error ?? 'Erreur inconnue'));
  const message = (e.message || e.name || 'Erreur inconnue').slice(0, 500);
  const stack = (e.stack ?? '').slice(0, 3000);
  if (NOISE.some((r) => r.test(message) || r.test(stack))) return;
  const key = `${message}|${stack.split('\n')[1] ?? ''}`;
  if (seen.has(key) || sent >= 8 || !navigator.onLine) return;
  seen.add(key);
  sent += 1;
  sendErrorReport({ message, stack, page: location.pathname }).catch(() => undefined);
}

/** Écoute les erreurs non rattrapées de toute l'app. */
export function installErrorReporting() {
  addEventListener('error', (ev) => reportError(ev.error ?? ev.message));
  addEventListener('unhandledrejection', (ev) => reportError(ev.reason));
}
