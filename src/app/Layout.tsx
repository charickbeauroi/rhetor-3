import { Suspense } from 'react';
import { ThemeToggle } from './ThemeToggle';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Gamepad2,
  LifeBuoy,
  Home,
  LibraryBig,
  Plus,
  Settings,
  ChartNoAxesColumn,
  WifiOff,
  BookOpen,
  ShieldCheck,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useOnline, spring } from './hooks';
import { Logo } from '@/components/Logo';
import { INTRO } from '@/lib/intro';
import { AppSwitcher } from '@/features/suite/AppSwitcher';
import { InkNib } from '@/components/InkNib';
import { InkNib } from '@/components/InkNib';
import { useBackgroundTasks } from './background';
import { isAddPath, lastAddTab } from '@/features/add/AddTabs';
import { AIStatus } from './AIStatus';
import { HeaderAccount, SidebarAccount } from './AccountMenu';
import { PracticeNudge } from './PracticeNudge';
import { useIsTeam } from '@/sync/access';
import { PaywallSheet } from '@/features/premium/Paywall';
import { ExpiryNudge } from '@/features/premium/ExpiryNudge';

const NAV = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/collection', label: 'Ma collection', icon: LibraryBig },
  { to: '#ajouter', label: 'Ajouter', icon: Plus },
  { to: '/reviser', label: 'Réviser', icon: BookOpen },
  { to: '/jouer', label: 'Jouer', icon: Gamepad2 },
  { to: '/statistiques', label: 'Statistiques', icon: ChartNoAxesColumn },
  { to: '/admin', label: 'Admin', icon: ShieldCheck },
  { to: '/guide', label: 'Guide', icon: LifeBuoy },
  { to: '/parametres', label: 'Paramètres', icon: Settings },
];

function OfflineBadge({ onColor }: { onColor?: boolean }) {
  const online = useOnline();
  return (
    <AnimatePresence>
      {!online && (
        <motion.span
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium ${
            onColor ? 'bg-white/15 text-white' : 'bg-ink/5 text-muted'
          }`}
          role="status"
        >
          <WifiOff size={13} /> Hors ligne
        </motion.span>
      )}
    </AnimatePresence>
  );
}

/** « Ajouter » : toujours mis en avant (rond « + » plein et lumineux), pas seulement quand il est ouvert. */
function AddNavItem() {
  const loc = useLocation();
  const active = isAddPath(loc.pathname);
  return (
    <NavLink
      to={lastAddTab()}
      aria-current={active ? 'page' : undefined}
      className={`relative my-0.5 flex min-h-[46px] items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-ink transition-colors ${
        active ? 'bg-accent-soft' : 'hover:bg-ink/[0.04]'
      }`}
    >
      <span
        className="-ml-1 flex h-7 w-7 items-center justify-center rounded-full text-accent-ink transition-transform active:scale-90"
        style={{
          background: 'linear-gradient(135deg, rgb(var(--accent2)) -40%, rgb(var(--accent)) 100%)',
          boxShadow: '0 4px 12px -2px rgb(var(--accent) / 0.5)',
        }}
      >
        <Plus size={17} strokeWidth={2.4} />
      </span>
      Ajouter
    </NavLink>
  );
}

function Sidebar() {
  const team = useIsTeam();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line/70 bg-surface/50 px-4 py-6 lg:flex">
      <div className="mb-7 px-3">
        <Logo className="h-11" draw={INTRO} shine />
        <div className="-ml-2.5 mt-2 flex flex-wrap items-center gap-1">
          <AIStatus />
          <OfflineBadge />
          <AppSwitcher />
        </div>
      </div>
      <nav
        className="no-scrollbar -mx-2 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-2"
        aria-label="Navigation principale"
      >
        {NAV.filter((n) => n.to !== '/admin' || team).map(({ to, label, icon: Icon, end }) =>
          to === '#ajouter' ? (
            <AddNavItem key={to} />
          ) : (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-[15px] transition-colors ${
                  isActive
                    ? 'font-medium text-ink'
                    : 'text-muted hover:bg-ink/[0.04] hover:text-ink'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="side-active"
                      transition={spring}
                      className="absolute inset-0 rounded-xl bg-accent-soft"
                    />
                  )}
                  <Icon
                    size={19}
                    strokeWidth={1.7}
                    className={`relative ${isActive ? 'text-accent' : ''}`}
                  />
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ),
        )}
      </nav>
      <div className="mb-2">
        <ThemeToggle variant="sidebar" />
      </div>
      <div className="border-t border-line/70 pt-3">
        <SidebarAccount />
      </div>
    </aside>
  );
}

const TABS = [
  { to: '/', label: 'Accueil', icon: Home, end: true },
  { to: '/collection', label: 'Collection', icon: LibraryBig },
  null,
  { to: '/reviser', label: 'Réviser', icon: BookOpen },
  { to: '/jouer', label: 'Jouer', icon: Gamepad2 },
] as const;

function TabBar() {
  const nav = useNavigate();
  const loc = useLocation();
  return (
    <>
      {/* Fondu sous la barre d'onglets : le contenu s'efface avant le bord de l'écran
          (et avant la barre de gestes d'Android) au lieu d'être coupé net. */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 z-30 lg:hidden"
        style={{
          height: 'calc(env(safe-area-inset-bottom) + 92px)',
          background:
            'linear-gradient(180deg, rgb(var(--bg) / 0) 0%, rgb(var(--bg) / 0.85) 55%, rgb(var(--bg)) 100%)',
        }}
        aria-hidden
      />
      <nav
        aria-label="Navigation principale"
        className="glass fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center justify-around rounded-[26px] px-2 py-1.5 shadow-float lg:hidden"
      >
        {TABS.map((t, i) =>
          t === null ? (
            <button
              key={i}
              onClick={() => nav(lastAddTab())}
              aria-label="Ajouter des cartes"
              aria-current={isAddPath(loc.pathname) ? 'page' : undefined}
              className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-ink shadow-soft transition active:scale-90"
            >
              <Plus size={24} strokeWidth={2} />
            </button>
          ) : (
            <NavLink
              key={t.to}
              to={t.to}
              end={'end' in t ? t.end : undefined}
              className={({ isActive }) =>
                `relative flex min-h-[48px] min-w-[60px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10.5px] font-medium transition-colors ${
                  isActive ? 'text-accent' : 'text-muted'
                }`
              }
            >
              <t.icon size={22} strokeWidth={1.7} />
              {t.label}
            </NavLink>
          ),
        )}
      </nav>
    </>
  );
}

function MobileHeader() {
  const team = useIsTeam();
  return (
    <header className="header-glass pt-safe sticky top-0 z-30 rounded-b-[22px] text-white lg:hidden">
      <div className="flex h-14 items-center gap-2 px-4">
        <NavLink to="/" className="flex items-center gap-2.5" aria-label="Accueil">
          <Logo tone="white" className="h-9" draw={INTRO} shine />
        </NavLink>
        <div className="ml-auto flex items-center gap-0.5">
          <OfflineBadge onColor />
          <AppSwitcher onColor />
          <ThemeToggle variant="header" />
          {team && (
            <NavLink
              to="/admin"
              className="btn-icon text-white/90 hover:bg-white/15 hover:text-white"
              aria-label="Espace admin"
            >
              <ShieldCheck size={20} strokeWidth={1.8} />
            </NavLink>
          )}
          <NavLink
            to="/guide"
            className="btn-icon text-white/90 hover:bg-white/15 hover:text-white"
            aria-label="Guide : bonnes pratiques et astuces"
          >
            <LifeBuoy size={20} strokeWidth={1.8} />
          </NavLink>
          <NavLink
            to="/parametres"
            className="btn-icon text-white/90 hover:bg-white/15 hover:text-white"
            aria-label="Paramètres"
          >
            <Settings size={20} strokeWidth={1.8} />
          </NavLink>
          <HeaderAccount />
        </div>
      </div>
    </header>
  );
}

export function Layout() {
  const loc = useLocation();
  useBackgroundTasks();
  return (
    <div className="min-h-full">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2"
      >
        Aller au contenu
      </a>
      <Sidebar />
      <MobileHeader />
      <main id="main" className="pb-32 lg:pb-12 lg:pl-[248px]">
        <motion.div
          key={loc.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: [0.2, 0.8, 0.2, 1] }}
          className="mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6 lg:px-10 lg:pt-10"
        >
          <Suspense
            fallback={
              <div className="flex justify-center pt-20" role="status" aria-label="Chargement">
                <InkNib className="h-12" />
              </div>
            }
          >
            <Suspense
              fallback={
                <div className="flex justify-center pt-20" role="status" aria-label="Chargement">
                  <InkNib className="h-12" />
                </div>
              }
            >
              <Outlet />
            </Suspense>
          </Suspense>
        </motion.div>
      </main>
      <TabBar />
      <PaywallSheet />
      <ExpiryNudge />
      <PracticeNudge />
    </div>
  );
}
