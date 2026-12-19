/** Rappel quotidien (notifications push). Pas encore de serveur d'envoi dans Rhetor III. */
export type PushSupport = 'ok' | 'no-server' | 'unsupported' | 'ios-install' | 'denied';

export function pushSupport(): PushSupport {
  return 'no-server';
}

async function registration() {
  const reg = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((r) => setTimeout(() => r(null), 8000)),
  ]);
  if (!reg) throw new Error('Le service de l’app n’est pas prêt : recharge la page et réessaie.');
  return reg;
}

export const localTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

/**
 * Rhetor III n'a pas encore de serveur d'envoi (le rappel quotidien de Rhetor I s'appuie sur
 * une tâche planifiée côté serveur). Le rappel reste donc indisponible ici.
 */
export async function enableReminder(time: string): Promise<void> {
  void time;
  throw new Error('Rappel indisponible dans cette version.');
}

/** Coupe le rappel sur cet appareil. */
export async function disableReminder(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const reg = await registration().catch(() => null);
  const sub = await reg?.pushManager.getSubscription();
  await sub?.unsubscribe().catch(() => undefined);
}

/** Envoie une notification de test locale (sans serveur). */
export async function testNotification() {
  const reg = await registration();
  await reg.showNotification('Rhetor III', {
    body: 'C’est ainsi que ton rappel apparaîtra.',
    icon: '/pwa-192.png',
    tag: 'rhetor3-test',
  });
}
