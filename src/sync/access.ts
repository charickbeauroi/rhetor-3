import { create } from 'zustand';
import { db } from '@/db/db';
import { computeStreak } from '@/lib/streak';
import { levelOf } from '@/features/progress/levels';
import { STORAGE_PREFIX } from './app';
import {
  ALL_PERMS,
  currentUser,
  fetchAccess,
  isAdmin,
  NO_PERMS,
  touchProfile,
  type Perms,
  type UsageSummary,
} from './cloud';

/**
 * Accès au compte Rhetor : un seul accès, activé par l'équipe, valable pour les trois apps.
 * Le dernier état connu (et les droits d'équipe) est gardé sur l'appareil pour marcher hors ligne.
 */
type Status = 'unknown' | 'active' | 'inactive';

interface AccessState {
  status: Status;
  checking: boolean;
  /** Droits d'équipe (tous faux pour un utilisateur ordinaire). */
  perms: Perms;
  /** Fin de l'accès payé (ou de l'essai), si connue. */
  until?: number;
  /** Accès d'essai (7 jours offerts à l'inscription). */
  trial?: boolean;
  check(): Promise<void>;
}

const CACHE_KEY = `${STORAGE_PREFIX}-access`;
const TOUCH_KEY = `${STORAGE_PREFIX}-profile-touched`;

function cached(uid: string): { status: Status; perms: Perms; until?: number } {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as {
      uid?: string;
      active?: boolean;
      perms?: Perms;
      until?: number;
    } | null;
    if (c?.uid === uid)
      return {
        // Hors ligne, un accès arrivé à échéance repasse en version gratuite.
        status: c.active && (c.until ?? Infinity) > Date.now() ? 'active' : 'inactive',
        perms: { ...NO_PERMS, ...(c.perms ?? {}) },
        until: c.until,
      };
  } catch {
    /* rien en cache */
  }
  return { status: 'unknown', perms: NO_PERMS };
}

function remember(uid: string, active: boolean, perms: Perms, until?: number) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ uid, active, perms, until, at: Date.now() }));
  } catch {
    /* stockage indisponible */
  }
}

/** Résumé de l'utilisation de cette app, pour la liste des inscrits de l'équipe. */
async function summary(): Promise<UsageSummary> {
  const [cards, folders, stats] = await Promise.all([
    db.cards.toArray(),
    db.folders.toArray(),
    db.dailyStats.toArray(),
  ]);
  const inbox = folders.find((f) => f.name === 'Cartes reçues')?.id;
  const points = stats.reduce((n, s) => n + (s.points ?? 0), 0);
  return {
    cards: cards.length,
    folders: folders.length,
    points,
    level: levelOf(points).name,
    streak: computeStreak(stats),
    saved: cards.filter((c) => (inbox && c.folderId === inbox) || c.tags?.includes('reçue')).length,
  };
}

/** Fiche mise à jour au plus une fois par heure et par compte. */
async function maybeTouch(uid: string) {
  try {
    const last = JSON.parse(localStorage.getItem(TOUCH_KEY) ?? 'null') as {
      uid?: string;
      at?: number;
    } | null;
    if (last?.uid === uid && Date.now() - (last.at ?? 0) < 60 * 60 * 1000) return;
    await touchProfile(await summary());
    localStorage.setItem(TOUCH_KEY, JSON.stringify({ uid, at: Date.now() }));
  } catch {
    /* on réessaiera plus tard */
  }
}

export const useAccess = create<AccessState>((set, get) => ({
  status: 'unknown',
  checking: false,
  perms: NO_PERMS,
  check: async () => {
    const u = currentUser();
    if (!u) return set({ status: 'unknown', perms: NO_PERMS });
    if (isAdmin(u)) {
      remember(u.uid, true, ALL_PERMS);
      set({ status: 'active', perms: ALL_PERMS });
    } else if (get().status === 'unknown') set(cached(u.uid));
    if (!navigator.onLine) return;
    void maybeTouch(u.uid);
    if (isAdmin(u)) return;
    set({ checking: true });
    const res = await fetchAccess();
    set({ checking: false });
    if (res === null) return; // vérification impossible : on garde l'état connu
    remember(u.uid, res.active, res.perms, res.until);
    set({
      status: res.active ? 'active' : 'inactive',
      perms: res.perms,
      until: res.until,
      trial: res.trial,
    });
  },
}));

/** Vrai si le compte a au moins un droit d'équipe (affiche l'espace admin). */
export const useIsTeam = () =>
  useAccess((s) => s.perms.series || s.perms.access || s.perms.stats || s.perms.team);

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
