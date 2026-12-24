/** Rappel quotidien : notification envoyée par le serveur Rhetor à l'heure choisie. */
import { idToken } from '@/sync/cloud';
import { APP_ID } from '@/sync/app';

export type PushSupport = 'ok' | 'no-server' | 'unsupported' | 'ios-install' | 'denied';

const BASE = (
  (import.meta.env.VITE_CONTEST_API as string | undefined) ?? 'https://rhetor-admin.pages.dev'
).replace(/\/$/, '');

const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent);
const standalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

export function pushSupport(): PushSupport {
  if (!('serviceWorker' in navigator) || !('Notification' in window)) {
    return isIos() && !standalone() ? 'ios-install' : 'unsupported';
  }
  if (!('PushManager' in window)) return isIos() && !standalone() ? 'ios-install' : 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return 'ok';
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

function keyBytes(b64: string): Uint8Array {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

async function api(path: string, body?: unknown) {
  const headers: Record<string, string> = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    headers.Authorization = `Bearer ${await idToken()}`;
  }
  const r = await fetch(`${BASE}/api/contest/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await r.json().catch(() => ({}))) as { error?: string; key?: string };
  if (!r.ok) throw new Error(data.error ?? 'Rappel impossible pour le moment.');
  return data;
}

/** Heure locale « HH:MM » → minute de la journée en temps universel. */
function utcMinute(time: string): number {
  const [h, m] = time.split(':').map(Number);
  const local = new Date();
  local.setHours(h, m, 0, 0);
  return local.getUTCHours() * 60 + local.getUTCMinutes();
}

/** Active (ou met à jour) le rappel quotidien sur cet appareil. */
export async function enableReminder(time: string): Promise<void> {
  if (pushSupport() !== 'ok') throw new Error('Notifications indisponibles sur cet appareil.');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('Autorise les notifications pour recevoir le rappel.');
  const reg = await registration();
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await api('push/key');
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: keyBytes(key!) as BufferSource,
    });
  }
  await api('push/subscribe', { app: APP_ID, endpoint: sub.endpoint, minute: utcMinute(time) });
}

/** Coupe le rappel sur cet appareil. */
export async function disableReminder(): Promise<void> {
  if (!('serviceWorker' in navigator)) return;
  const reg = await registration().catch(() => null);
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await api('push/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
  await sub?.unsubscribe().catch(() => undefined);
}

/** Envoie une notification de test locale (sans serveur). */
export async function testNotification() {
  const reg = await registration();
  await reg.showNotification('Rhetor', {
    body: 'C’est ainsi que ton rappel apparaîtra.',
    icon: '/pwa-192.png',
    tag: 'rhetor-test',
  });
}
