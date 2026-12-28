import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { InkNib } from './InkNib';

/**
 * Progression réelle d'une génération IA : la réponse arrive au fil de l'eau et l'on compte
 * les éléments terminés (une clé qui ferme chaque élément, ex. "termDistractors").
 * Avant le premier élément, la barre avance doucement jusqu'à ~10 % sans jamais promettre plus.
 */
export function countKey(text: string, key: string) {
  let n = 0;
  let i = text.indexOf(key);
  while (i >= 0) {
    n++;
    i = text.indexOf(key, i + key.length);
  }
  return n;
}

interface State {
  active: boolean;
  total: number;
  done: number;
  creep: number;
  startedAt: number;
}

export function useAIProgress(key = '"termDistractors"') {
  const [s, set] = useState<State>({ active: false, total: 1, done: 0, creep: 0, startedAt: 0 });
  const [now, setNow] = useState(0);
  const lastDone = useRef(0);

  useEffect(() => {
    if (!s.active) return;
    const t = setInterval(() => {
      setNow(Date.now());
      set((cur) => (cur.done === 0 && cur.creep < 10 ? { ...cur, creep: cur.creep + 0.6 } : cur));
    }, 500);
    return () => clearInterval(t);
  }, [s.active]);

  const start = useCallback((total: number) => {
    lastDone.current = 0;
    set({ active: true, total: Math.max(1, total), done: 0, creep: 0, startedAt: Date.now() });
    setNow(Date.now());
  }, []);
  const onText = useCallback(
    (text: string) => {
      const n = countKey(text, key);
      if (n !== lastDone.current) {
        lastDone.current = n;
        set((cur) => ({ ...cur, done: Math.min(n, cur.total) }));
      }
    },
    [key],
  );
  /** Pour un travail en plusieurs lots : fixe directement le nombre d'éléments faits. */
  const setDone = useCallback(
    (n: number) => set((cur) => ({ ...cur, done: Math.min(n, cur.total) })),
    [],
  );
  const finish = useCallback(() => set((cur) => ({ ...cur, active: false, done: cur.total })), []);

  const ratio = s.done / s.total;
  // 10 % pour la réflexion de l'IA, 85 % pour les éléments, les 5 derniers % à la vérification.
  const pct = Math.round(Math.max(s.creep, s.done ? 10 + ratio * 85 : 0));
  const elapsed = s.active ? (now - s.startedAt) / 1000 : 0;
  const step =
    s.done === 0
      ? elapsed > 20
        ? 'Encore un instant, l’IA peaufine…'
        : 'Recherche des citations…'
      : s.done < s.total
        ? 'Vérification des sources…'
        : 'Vérification des doublons…';
  return { ...s, pct, step, start, onText, setDone, finish };
}

export function ProgressBar({
  pct,
  label,
  detail,
}: {
  pct: number;
  label?: string;
  detail?: string;
}) {
  return (
    <div
      className="flex w-full items-center gap-3"
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <InkNib pct={pct} className="h-11" />
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex items-baseline justify-between gap-3 text-[13px]">
          <span className="min-w-0 font-medium leading-snug text-ink">{label}</span>
          <span className="shrink-0 tabular-nums text-muted">{pct} %</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-ink/[0.07]">
          <motion.div
            className="h-full rounded-full bg-accent"
            initial={false}
            animate={{ width: `${pct}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 24 }}
          />
        </div>
        {detail && (
          <p className="mt-1.5 text-[12.5px] text-muted" aria-live="polite">
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}
