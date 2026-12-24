import { create } from 'zustand';
import type { Card } from '@/db/types';

/** Ce que la bulle d'une carte doit savoir. */
export interface CardMenuTarget {
  /** Contenu de la carte (pour l'image à partager). */
  card: Pick<Card, 'term' | 'kind' | 'pos' | 'definition' | 'examples'> & {
    favorite?: boolean;
    builtin?: boolean;
  };
  /** Identifiant si la carte est déjà dans la collection. */
  savedId?: string;
  /** Pour une carte pas encore enregistrée (Générer, cartes du jour) : l'enregistre. */
  save?: (favorite: boolean) => Promise<string | undefined>;
}

interface MenuState {
  target: CardMenuTarget | null;
  x: number;
  y: number;
  open: (t: CardMenuTarget, x: number, y: number) => void;
  close: () => void;
}

export const useCardMenu = create<MenuState>((set) => ({
  target: null,
  x: 0,
  y: 0,
  open: (target, x, y) => set({ target, x, y }),
  close: () => set({ target: null }),
}));
