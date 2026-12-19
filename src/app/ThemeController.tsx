import { useEffect } from 'react';
import { useSettings } from './hooks';
import { configureFeedback } from '@/lib/haptics';
import { THEME_COLOR } from '@/styles/palettes';
import { COLOR_ROLES, hexToTriplet } from '@/lib/color';

/** Applique mode clair/sombre/auto + palette, et les préférences de retour. */
export function ThemeController() {
  const s = useSettings();

  useEffect(() => {
    const root = document.documentElement;
    const m = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = s.themeMode === 'sombre' || (s.themeMode === 'auto' && m.matches);
      root.classList.toggle('dark', dark);
      root.dataset.palette = s.palette;
      // Couleurs du texte choisies par l'utilisateur pour ce mode ; sinon celles de la palette.
      const overrides = dark ? s.colors.dark : s.colors.light;
      for (const { role } of COLOR_ROLES) {
        const t = overrides[role] ? hexToTriplet(overrides[role]!) : null;
        if (t) root.style.setProperty(`--c-${role}`, t);
        else root.style.removeProperty(`--c-${role}`);
      }
      const meta = document.querySelector('meta[name="theme-color"]');
      const c = THEME_COLOR[s.palette] ?? THEME_COLOR.lavande;
      meta?.setAttribute('content', dark ? c.dark : c.light);
      try {
        localStorage.setItem(
          'rhetor3-theme',
          JSON.stringify({ mode: s.themeMode, palette: s.palette }),
        );
      } catch {
        /* stockage indisponible */
      }
    };
    apply();
    m.addEventListener('change', apply);
    return () => m.removeEventListener('change', apply);
  }, [s.themeMode, s.palette, s.colors]);

  useEffect(() => {
    configureFeedback({ haptics: s.haptics, sounds: s.sounds });
  }, [s.haptics, s.sounds]);

  return null;
}
