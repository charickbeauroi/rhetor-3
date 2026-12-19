import { create } from 'zustand';
import { db } from '@/db/db';
import { completeCard } from '@/ai/services';
import { AllProvidersFailed } from '@/ai/router';
import { toast } from './toastStore';

interface PendingState {
  running: boolean;
  done: number;
  total: number;
  run(): Promise<void>;
}

/** Complétion en lot des cartes ajoutées hors ligne (pendingCompletion). */
export const usePending = create<PendingState>((set, get) => ({
  running: false,
  done: 0,
  total: 0,
  run: async () => {
    if (get().running) return;
    const todo = await db.cards.filter((c) => !!c.pendingCompletion).toArray();
    if (!todo.length) return;
    set({ running: true, done: 0, total: todo.length });
    let ok = 0;
    try {
      for (const c of todo) {
        try {
          const updated = await completeCard(c);
          await db.cards.put({ ...updated, updatedAt: Date.now() });
          ok++;
        } catch (e) {
          if (e instanceof AllProvidersFailed) {
            toast('Aucune IA disponible pour le moment. Les cartes restent en attente.', {
              tone: 'erreur',
            });
            break;
          }
        }
        set({ done: get().done + 1 });
      }
    } finally {
      set({ running: false });
      if (ok)
        toast(`${ok} carte${ok > 1 ? 's' : ''} complétée${ok > 1 ? 's' : ''}`, { tone: 'succes' });
    }
  },
}));
