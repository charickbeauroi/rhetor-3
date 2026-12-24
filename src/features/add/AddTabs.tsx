import { Clapperboard, ListPlus, PenLine, Sparkles } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

export const ADD_TABS = [
  { to: '/generer', label: 'Générer', icon: Sparkles },
  { to: '/ajouter', label: 'Écrire', icon: PenLine },
  { to: '/importer', label: 'Importer', icon: ListPlus },
  { to: '/video', label: 'Vidéo', icon: Clapperboard },
] as const;

const KEY = 'rhetor.ajouter.onglet';

/** Le dernier onglet utilisé de la page « Ajouter » (Générer par défaut). */
export function lastAddTab(): string {
  try {
    const v = localStorage.getItem(KEY);
    if (v && ADD_TABS.some((t) => t.to === v)) return v;
  } catch {
    /* stockage indisponible */
  }
  return '/generer';
}

/** Les trois façons d'ajouter des cartes, dans un seul menu « Ajouter ». */
export const isAddPath = (path: string) =>
  ADD_TABS.some((t) => path === t.to || path.startsWith(`${t.to}/`));

/** En-tête commun de la page « Ajouter » : titre, onglets, puis la phrase de l'onglet. */
export function AddHeader({ children }: { children?: ReactNode }) {
  const loc = useLocation();
  useEffect(() => {
    const t = ADD_TABS.find((x) => x.to === loc.pathname);
    if (!t) return;
    try {
      localStorage.setItem(KEY, t.to);
    } catch {
      /* stockage indisponible */
    }
  }, [loc.pathname]);
  return (
    <header className="mb-6">
      <h1 className="section-title">Ajouter</h1>
      <nav
        className="mt-4 flex w-full max-w-md rounded-2xl bg-ink/[0.05] p-1"
        aria-label="Façons d’ajouter des cartes"
      >
        {ADD_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            replace
            className={({ isActive }) =>
              `flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl text-[14px] font-medium transition ${
                isActive ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon size={16} className={isActive ? 'text-accent' : ''} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      {children && <p className="mt-3 text-[15px] text-muted">{children}</p>}
    </header>
  );
}
