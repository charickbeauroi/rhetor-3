import { useEffect, useRef, useState } from 'react';
import { useIsDark, useOnline } from '@/app/hooks';
import { renderGoogleButton } from '@/sync/googleSignIn';

/** Bouton officiel « Continuer avec Google », avec un repli sobre hors ligne ou en cas d'échec. */
export function GoogleButton() {
  const online = useOnline();
  const dark = useIsDark();
  const boxRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<'chargement' | 'pret' | 'echec'>('chargement');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const box = boxRef.current;
    const slot = slotRef.current;
    if (!online || !box || !slot) return;
    let alive = true;
    setState('chargement');
    renderGoogleButton(slot, { width: box.clientWidth, dark })
      .then(() => alive && setState('pret'))
      .catch(() => alive && setState('echec'));
    return () => {
      alive = false;
    };
  }, [online, dark, attempt]);

  const message = !online
    ? 'La connexion demande Internet.'
    : state === 'echec'
      ? 'Google ne répond pas pour le moment.'
      : null;

  return (
    <div ref={boxRef} className="w-full">
      <div
        ref={slotRef}
        className={`flex min-h-[44px] justify-center ${online && state === 'pret' ? '' : 'hidden'}`}
      />
      {online && state === 'chargement' && (
        <div className="h-[44px] w-full animate-pulse rounded-full bg-ink/[0.05]" aria-hidden />
      )}
      {message && (
        <div className="rounded-2xl bg-ink/[0.03] p-3 text-center text-[14px] text-muted">
          {message}
          {online && (
            <button
              type="button"
              className="ml-2 font-medium text-accent underline-offset-2 hover:underline"
              onClick={() => setAttempt((n) => n + 1)}
            >
              Réessayer
            </button>
          )}
        </div>
      )}
    </div>
  );
}
