import { useEffect, useState } from 'react';
import { Toggle } from '@/components/Toggle';
import { toast } from '@/app/toastStore';
import { useSettings, useOnline } from '@/app/hooks';
import { updateSettings } from '@/db/repo';
import { useAuth } from '@/sync/authStore';
import {
  disableReminder,
  enableReminder,
  localTimeZone,
  pushSupport,
  testNotification,
} from '@/pwa/push';

/** Paramètres › Rappel quotidien : une notification par jour, à l'heure choisie. */
export function ReminderSection() {
  const s = useSettings();
  const account = useAuth((a) => a.account);
  const online = useOnline();
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const time = s.reminder?.time ?? '19:00';
  const support = pushSupport();

  // Cet appareil est-il abonné ?
  useEffect(() => {
    if (support !== 'ok') return;
    navigator.serviceWorker.ready
      .then((r) => r.pushManager.getSubscription())
      .then((sub) => setOn(!!sub && !!s.reminder))
      .catch(() => undefined);
  }, [support, s.reminder]);

  const apply = async (enable: boolean, t = time) => {
    setBusy(true);
    try {
      if (enable) {
        await enableReminder(t);
        await updateSettings({ reminder: { time: t, tz: localTimeZone() } });
        setOn(true);
        toast(`Rappel activé chaque jour à ${t.replace(':', ' h ')}`, { tone: 'succes' });
      } else {
        await disableReminder();
        setOn(false);
        toast('Rappel désactivé sur cet appareil');
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Action impossible.', {
        tone: 'erreur',
        duration: 5000,
      });
    } finally {
      setBusy(false);
    }
  };

  const reason =
    support === 'no-server'
      ? 'Le rappel n’est pas disponible dans cette version.'
      : support === 'ios-install'
        ? 'Sur iPhone et iPad, installe d’abord Rhetor III sur l’écran d’accueil (Partager › Sur l’écran d’accueil), puis ouvre l’app depuis son icône.'
        : support === 'unsupported'
          ? 'Ce navigateur ne gère pas les notifications.'
          : support === 'denied'
            ? 'Les notifications sont bloquées pour Rhetor III : autorise-les dans les réglages du navigateur.'
            : !account
              ? 'Connecte-toi à ton compte (Paramètres › Compte) pour recevoir un rappel.'
              : !online
                ? 'Connexion nécessaire pour régler le rappel.'
                : null;

  return (
    <div className="space-y-4">
      <Toggle
        checked={on}
        onChange={(v) => apply(v)}
        disabled={busy || !!reason}
        label="Me rappeler de réviser"
        hint="Une notification par jour, même app fermée, pour ne pas laisser filer ton exercice."
      />
      <div className="flex flex-wrap items-center gap-3">
        <label className="text-[14px] text-muted" htmlFor="rtime">
          Heure du rappel
        </label>
        <input
          id="rtime"
          type="time"
          className="input w-auto"
          value={time}
          disabled={busy}
          onChange={(e) => {
            const t = e.target.value;
            if (!t) return;
            void updateSettings({ reminder: { time: t, tz: localTimeZone() } });
            if (on) void apply(true, t);
          }}
        />
        {on && (
          <button
            className="btn-ghost min-h-[40px] px-3 text-[14px]"
            onClick={() => testNotification().catch(() => toast('Test impossible.'))}
          >
            Tester
          </button>
        )}
      </div>
      {reason && <p className="text-[13px] leading-relaxed text-muted">{reason}</p>}
    </div>
  );
}
