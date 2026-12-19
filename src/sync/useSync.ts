import { useEffect } from 'react';
import { useAuth } from './authStore';
import { syncNow } from './engine';
import { useOnline } from '@/app/hooks';

/** Déclenche la synchronisation : connexion, retour du réseau, retour sur l'app, et toutes les 30 s. */
export function useSync() {
  const account = useAuth((s) => s.account);
  const online = useOnline();
  useEffect(() => {
    if (!account || !online) return;
    void syncNow();
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') void syncNow();
    }, 30_000);
    const onVis = () => document.visibilityState === 'visible' && void syncNow();
    const onHide = () => document.visibilityState === 'hidden' && void syncNow();
    document.addEventListener('visibilitychange', onVis);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [account, online]);
}
