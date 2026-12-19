import { Moon, Sun } from 'lucide-react';
import { updateSettings } from '@/db/repo';
import { haptic } from '@/lib/haptics';
import { useIsDark } from './hooks';

/**
 * Bascule clair / sombre en un toucher. Depuis « Automatique », passe à l'inverse de
 * l'apparence actuelle. Le choix est enregistré (et synchronisé) dans les réglages.
 */
export function ThemeToggle({ variant }: { variant: 'sidebar' | 'header' }) {
  const dark = useIsDark();
  const toggle = () => {
    haptic(6);
    void updateSettings({ themeMode: dark ? 'clair' : 'sombre' });
  };
  const label = dark ? 'Passer en mode clair' : 'Passer en mode sombre';
  const Icon = dark ? Sun : Moon;
  if (variant === 'header')
    return (
      <button
        type="button"
        onClick={toggle}
        className="btn-icon text-white/90 hover:bg-white/15 hover:text-white"
        aria-label={label}
        title={label}
      >
        <Icon size={20} strokeWidth={1.8} />
      </button>
    );
  return (
    <button
      type="button"
      onClick={toggle}
      className="flex min-h-[40px] w-full items-center gap-3 rounded-xl px-3 text-[14px] font-medium text-muted transition hover:bg-ink/[0.04] hover:text-ink"
      aria-label={label}
    >
      <Icon size={18} strokeWidth={1.7} />
      {dark ? 'Mode clair' : 'Mode sombre'}
    </button>
  );
}
