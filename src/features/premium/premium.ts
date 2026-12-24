import { create } from 'zustand';
import { useAccess } from '@/sync/access';
import { cloudEnabled } from '@/sync/cloud';
import { normalizeTerm } from '@/lib/normalize';

/**
 * Version gratuite et compte activé.
 * - Gratuit (compte connecté, non activé) : cartes Rhetor par défaut, révision et jeu.
 * - Activé (payant, 1 an, valable pour les trois apps) : tout le reste.
 */
export const PRICE = '6 000 F CFA';
export const PRICE_PERIOD = 'par an';

/** Le compte est-il activé ? (hors React) */
export const isPremium = () => !cloudEnabled || useAccess.getState().status === 'active';

/** Le compte est-il activé ? (dans un composant) */
export const usePremium = () => useAccess((s) => !cloudEnabled || s.status === 'active');

interface PaywallState {
  open: boolean;
  /** Ce que la personne voulait faire (« Générer des cartes »…). */
  reason?: string;
  show(reason?: string): void;
  hide(): void;
}

export const usePaywall = create<PaywallState>((set) => ({
  open: false,
  show: (reason) => set({ open: true, reason }),
  hide: () => set({ open: false }),
}));

/** Vrai si l'action est permise ; sinon ouvre la fenêtre d'activation. */
export function requirePremium(reason?: string): boolean {
  if (isPremium()) return true;
  usePaywall.getState().show(reason);
  return false;
}

/** Carte Rhetor par défaut : ni modifiable, ni supprimable. */
export const isBuiltin = (c?: { builtin?: boolean } | null) => c?.builtin === true;
export const BUILTIN_TEXT = 'Carte Rhetor : elle ne peut être ni modifiée ni supprimée.';

/** Identifiant fixe d'une carte par défaut : le même sur tous les appareils (pas de doublon). */
export const defaultCardId = (term: string) => `rhetor-${normalizeTerm(term).replace(/\s+/g, '-')}`;
