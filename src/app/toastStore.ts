import { create } from 'zustand';
import { uid } from '@/lib/id';

export interface Toast {
  id: string;
  message: string;
  tone?: 'neutre' | 'succes' | 'erreur';
  action?: { label: string; run: () => void };
  duration?: number;
}

interface ToastState {
  toasts: Toast[];
  push(t: Omit<Toast, 'id'>): string;
  dismiss(id: string): void;
}

export const useToasts = create<ToastState>((set, get) => ({
  toasts: [],
  push: (t) => {
    const id = uid();
    set({ toasts: [...get().toasts.slice(-2), { ...t, id }] });
    if (t.duration !== 0) setTimeout(() => get().dismiss(id), t.duration ?? 3200);
    return id;
  },
  dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
}));

export const toast = (message: string, opts: Omit<Toast, 'id' | 'message'> = {}) =>
  useToasts.getState().push({ message, ...opts });

/** Toast « Annuler » de 5 s après une suppression. */
export const undoToast = (message: string, undo: () => Promise<void>) =>
  toast(message, {
    duration: 5000,
    action: {
      label: 'Annuler',
      run: () => {
        undo().then(
          () => toast('Restauré'),
          () => toast('Restauration impossible', { tone: 'erreur' }),
        );
      },
    },
  });
