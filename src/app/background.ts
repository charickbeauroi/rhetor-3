import { useEffect, useRef } from 'react';
import { db } from '@/db/db';
import { catchUpKits } from '@/ai/background';
import { useOnline, useSettings } from './hooks';
import { usePending } from './pendingStore';
import { toast } from './toastStore';
import { processPending } from '@/features/oral/oral';
import { ensureDefaultCards } from '@/features/starter/starterPack';

export function useBackgroundTasks() {
  const online = useOnline();
  const ready = useSettings().onboardingDone;

  // Capsules « Prendre la parole » présentes par défaut (après la synchro du début).
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => {
      void ensureDefaultCards().then((n) => {
        if (n > 0)
          toast(`${n} capsules mémo ajoutées dans le dossier « Prendre la parole »`, {
            tone: 'succes',
          });
      });
    }, 15000);
    return () => clearTimeout(t);
  }, [ready]);
  const wasOffline = useRef(!navigator.onLine);

  useEffect(() => {
    if (!online) {
      wasOffline.current = true;
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      if (cancelled) return;
      const pending = await db.cards.filter((c) => !!c.pendingCompletion).count();
      if (pending > 0) {
        toast(`${pending} carte${pending > 1 ? 's' : ''} en attente de complétion`, {
          action: { label: 'Compléter', run: () => usePending.getState().run() },
          duration: 8000,
        });
      }
      wasOffline.current = false;
      // Exercices oraux enregistrés hors ligne : corrigés maintenant.
      const oral = await processPending().catch(() => 0);
      if (oral > 0)
        toast(oral > 1 ? `${oral} exercices oraux corrigés` : '1 exercice oral corrigé', {
          tone: 'succes',
        });
      // Kits d'exercices manquants puis renouvellement des pièges, par lots de 10 cartes.
      for (let i = 0; i < 5 && !cancelled; i++) {
        const n = await catchUpKits(2).catch(() => 0);
        if (n === 0) break;
        await new Promise((r) => setTimeout(r, 4000));
      }
    }, 2500);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [online]);
}
