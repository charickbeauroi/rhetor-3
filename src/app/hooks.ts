import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { db } from '@/db/db';
import { mergeSettings } from '@/db/defaults';
import type { Settings } from '@/db/types';
import { useSession } from './sessionStore';

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get('main'), []);
  return useMemo(() => mergeSettings(s), [s]);
}

/** Vrai si l'app est actuellement affichée en sombre (réglage + système en mode auto). */
export function useIsDark(): boolean {
  const { themeMode } = useSettings();
  const [sys, setSys] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)');
    const h = () => setSys(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return themeMode === 'sombre' || (themeMode === 'auto' && sys);
}

export function useOnline(): boolean {
  return useSession((s) => s.online);
}

export function useReducedMotion(): boolean {
  const settings = useSettings();
  const [sys, setSys] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const h = () => setSys(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return settings.reduceMotion || sys;
}

export function useIsDesktop(): boolean {
  const q = '(min-width: 1024px)';
  const [v, setV] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const m = matchMedia(q);
    const h = () => setV(m.matches);
    m.addEventListener('change', h);
    return () => m.removeEventListener('change', h);
  }, []);
  return v;
}

export const spring = { type: 'spring', stiffness: 300, damping: 30 } as const;
