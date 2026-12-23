import { create } from 'zustand';
import { STORAGE_PREFIX } from './app';
import { currentUser, fetchAccess, isAdmin, touchProfile } from './cloud';

/**
 * Accès au compte Rhetor : un seul accès, activé par l'admin, valable pour les trois apps.
 * Le dernier état connu est gardé sur l'appareil pour que l'app marche hors ligne.
 */
type Status = 'unknown' | 'active' | 'inactive';

interface AccessState {
  status: Status;
  checking: boolean;
  check(): Promise<void>;
}

const CACHE_KEY = `${STORAGE_PREFIX}-access`;

function cached(uid: string): Status {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as {
      uid?: string;
      active?: boolean;
    } | null;
    if (c?.uid === uid) return c.active ? 'active' : 'inactive';
  } catch {
    /* rien en cache */
  }
  return 'unknown';
}

function remember(uid: string, active: boolean) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, active, at: Date.now() }));
  } catch {
    /* stockage indisponible */
  }
}

let profileTouched = '';

export const useAccess = create<AccessState>((set, get) => ({
  status: 'unknown',
  checking: false,
  check: async () => {
    const u = currentUser();
    if (!u) return set({ status: 'unknown' });
    if (isAdmin(u)) {
      remember(u.uid, true);
      set({ status: 'active' });
    } else if (get().status === 'unknown') set({ status: cached(u.uid) });
    if (!navigator.onLine) return;
    if (profileTouched !== u.uid) {
      profileTouched = u.uid;
      void touchProfile().catch(() => (profileTouched = ''));
    }
    if (isAdmin(u)) return;
    set({ checking: true });
    const active = await fetchAccess();
    set({ checking: false });
    if (active === null) return; // vérification impossible : on garde l'état connu
    remember(u.uid, active);
    set({ status: active ? 'active' : 'inactive' });
  },
}));

/** À appeler au démarrage : vérifie l'accès, puis régulièrement et au retour en ligne. */
export function initAccess() {
  const run = () => void useAccess.getState().check();
  run();
  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run();
  });
  setInterval(run, 15 * 60 * 1000);
}
