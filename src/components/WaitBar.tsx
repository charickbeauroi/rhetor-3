import { useEffect, useRef, useState } from 'react';
import { ProgressBar } from './AIProgress';

/**
 * Attente d'une IA dont on ne connaît pas l'avancement exact : la barre avance selon la durée
 * habituelle (`expected`, en secondes), ralentit à l'approche de la fin sans jamais dépasser 95 %,
 * et affiche le temps restant estimé. `done` (0–1) fixe un avancement réel quand on le connaît.
 */
export function useEta(active: boolean, expected: number, done?: number) {
  const started = useRef(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    started.current = Date.now();
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 400);
    return () => clearInterval(t);
  }, [active]);
  const elapsed = active ? Math.max(0, (now - started.current) / 1000) : 0;
  const timed = 95 * (1 - Math.exp((-1.4 * elapsed) / Math.max(1, expected)));
  const real = done === undefined ? 0 : Math.max(0, Math.min(1, done)) * 100;
  const pct = Math.round(Math.min(97, Math.max(timed, real)));
  const left = Math.max(0, Math.round(expected - elapsed));
  const eta =
    left > 60
      ? `environ ${Math.ceil(left / 60)} min restantes`
      : left > 3
        ? `environ ${left} s restantes`
        : 'presque fini…';
  return { pct, eta, elapsed };
}

/** Barre d'attente prête à l'emploi : titre, pourcentage et temps restant estimé. */
export function WaitBar({
  active = true,
  expected,
  label,
  done,
  detail,
}: {
  active?: boolean;
  expected: number;
  label: string;
  done?: number;
  detail?: string;
}) {
  const { pct, eta } = useEta(active, expected, done);
  return <ProgressBar pct={pct} label={label} detail={detail ? `${detail} · ${eta}` : eta} />;
}
