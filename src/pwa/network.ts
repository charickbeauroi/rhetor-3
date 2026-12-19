import { useSession } from '@/app/sessionStore';
import type { BeforeInstallPromptEvent } from '@/app/sessionStore';

export function initNetworkAndInstall() {
  const set = useSession.getState().setOnline;
  window.addEventListener('online', () => set(true));
  window.addEventListener('offline', () => set(false));
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useSession.getState().setInstallEvent(e as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => useSession.getState().setInstallEvent(null));
  // Limite le risque d'effacement des données par le navigateur.
  navigator.storage?.persist?.().catch(() => undefined);
}

export function isIOS(): boolean {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone(): boolean {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}
