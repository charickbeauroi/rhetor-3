import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import { useOnline } from '@/app/hooks';
import { useAccess, useIsTeam } from '@/sync/access';
import { APP_NAME } from '@/sync/app';
import { MembersTab } from './MembersTab';
import { PromoTab } from './PromoTab';
import { MessagesTab } from './MessagesTab';
import { StatsTab } from './StatsTab';
import { DailyTab } from './SeriesTab';
import { TeamTab } from './TeamTab';
import { ContestTab } from './ContestTab';

type Tab = 'series' | 'concours' | 'users' | 'promo' | 'stats' | 'messages' | 'team';

const TAB_KEY = 'admin-tab';

export function AdminPage() {
  const team = useIsTeam();
  const perms = useAccess((s) => s.perms);
  const online = useOnline();
  const tabs = (
    [
      { value: 'series', label: 'Cartes du jour', ok: perms.series },
      { value: 'concours', label: 'Concours', ok: perms.series },
      { value: 'users', label: 'Utilisateurs', ok: perms.access || perms.stats },
      { value: 'promo', label: 'Codes promo', ok: perms.access },
      { value: 'stats', label: 'Statistiques', ok: perms.stats },
      { value: 'messages', label: 'Messages', ok: perms.series || perms.stats },
      { value: 'team', label: 'Équipe', ok: perms.team },
    ] as const
  ).filter((t) => t.ok);
  const [tab, setTab] = useState<Tab>(() => {
    try {
      return (sessionStorage.getItem(TAB_KEY) as Tab | null) ?? 'series';
    } catch {
      return 'series';
    }
  });
  const current = tabs.find((t) => t.value === tab)?.value ?? tabs[0]?.value;
  useEffect(() => {
    try {
      if (current) sessionStorage.setItem(TAB_KEY, current);
    } catch {
      /* rien */
    }
  }, [current]);

  if (!team) return <Navigate to="/" replace />;

  return (
    <div className="space-y-5 pb-8">
      <header>
        <h1 className="section-title">Espace admin</h1>
        <p className="mt-1 text-[15px] text-muted">
          Un seul accès ouvre Rhetor I, II et III. Les séries créées ici vont aux utilisateurs de{' '}
          {APP_NAME}.
        </p>
      </header>
      {!online && (
        <div className="card-surface flex items-center gap-3 p-4 text-[14px] text-muted">
          <WifiOff size={18} className="shrink-0 text-accent" />
          Hors ligne : l’espace admin a besoin d’Internet. Tu peux quand même préparer une série.
        </div>
      )}
      {tabs.length > 1 && current && (
        <nav
          aria-label="Rubriques de l’espace admin"
          className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
        >
          {tabs.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={current === t.value}
              onClick={() => setTab(t.value)}
              className={`chip shrink-0 ${current === t.value ? 'chip-on' : ''}`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      )}
      {current === 'series' && <DailyTab />}
      {current === 'concours' && <ContestTab />}
      {current === 'users' && <MembersTab />}
      {current === 'promo' && <PromoTab />}
      {current === 'stats' && <StatsTab />}
      {current === 'messages' && <MessagesTab />}
      {current === 'team' && <TeamTab />}
    </div>
  );
}
