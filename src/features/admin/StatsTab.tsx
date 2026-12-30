import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { DAY } from '@/lib/dates';
import { APP_IDS, lastSeen, type Member } from '@/sync/admin';
import { useMembers } from './members';
import { useTeamEmails } from './MembersTab';
import { ago, APP_INFO } from './userStats';
import { UserSheet } from './UserSheet';
import { GrowthSection } from './GrowthSection';

const nf = (n: number) => n.toLocaleString('fr-FR');

function Tile({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="card-surface p-4">
      <div className="text-[24px] font-semibold leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-[12.5px] text-muted">{label}</div>
    </div>
  );
}

export function StatsTab() {
  const { members, loading, error, load } = useMembers();
  const teamEmails = useTeamEmails();
  const [open, setOpen] = useState<Member | null>(null);

  useEffect(() => {
    void load();
  }, [load]);

  const view = useMemo(() => {
    if (!members) return null;
    const now = Date.now();
    const on = members.filter((m) => m.active || teamEmails.has(m.email.toLowerCase()));
    const seenSince = (d: number) => members.filter((m) => lastSeen(m) >= now - d * DAY).length;
    const apps = APP_IDS.map((a) => {
      const users = members.filter((m) => m.seen[a]);
      const usage = users.map((m) => m.usage[a]).filter(Boolean);
      return {
        id: a,
        users: users.length,
        week: users.filter((m) => (m.seen[a] ?? 0) >= now - 7 * DAY).length,
        cards: usage.reduce((n, u) => n + (u?.cards ?? 0), 0),
        points: usage.reduce((n, u) => n + (u?.points ?? 0), 0),
        saved: usage.reduce((n, u) => n + (u?.saved ?? 0), 0),
        top: users
          .filter((m) => m.usage[a])
          .sort((x, y) => (y.usage[a]?.points ?? 0) - (x.usage[a]?.points ?? 0))
          .slice(0, 5),
      };
    });
    return {
      total: members.length,
      on: on.length,
      wait: members.length - on.length,
      today: seenSince(1),
      week: seenSince(7),
      month: seenSince(30),
      apps,
    };
  }, [members, teamEmails]);

  if (error) return <p className="card-surface p-5 text-[14px]">{error}</p>;
  if (!view)
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="h-[82px] animate-pulse rounded-3xl bg-ink/5" />
        ))}
      </div>
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <p className="flex-1 text-[13.5px] text-muted">
          Chiffres mis à jour par chaque app, au plus une fois par heure, quand l’utilisateur
          l’ouvre.
        </p>
        <button
          className="btn-icon"
          onClick={() => void load(true)}
          aria-label="Actualiser les statistiques"
          disabled={loading}
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile value={nf(view.total)} label="inscrits" />
        <Tile value={nf(view.on)} label="avec accès" />
        <Tile value={nf(view.wait)} label="en attente d’activation" />
        <Tile value={nf(view.today)} label="actifs aujourd’hui" />
        <Tile value={nf(view.week)} label="actifs cette semaine" />
        <Tile value={nf(view.month)} label="actifs ce mois" />
      </div>

      {members && <GrowthSection members={members} team={teamEmails} />}

      {view.apps.map((a) => (
        <section key={a.id} className="card-surface p-5 sm:p-6">
          <h2 className="mb-4 text-[16px] font-semibold">{APP_INFO[a.id].name}</h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              [nf(a.users), 'utilisateurs'],
              [nf(a.week), 'actifs (7 jours)'],
              [nf(a.cards), 'cartes au total'],
              [nf(a.saved), 'cartes reçues enregistrées'],
            ].map(([v, l]) => (
              <div key={l} className="rounded-2xl bg-ink/[0.04] p-3.5">
                <div className="text-[21px] font-semibold leading-none tabular-nums">{v}</div>
                <div className="mt-1 text-[12.5px] text-muted">{l}</div>
              </div>
            ))}
          </div>
          {a.top.length > 0 && (
            <>
              <h3 className="label mt-5">Les plus actifs</h3>
              <ul className="divide-y divide-line/70">
                {a.top.map((m, i) => {
                  const u = m.usage[a.id]!;
                  return (
                    <li key={m.uid}>
                      <button
                        className="flex w-full items-center gap-3 py-2.5 text-left"
                        onClick={() => setOpen(m)}
                      >
                        <span className="w-4 text-[13px] tabular-nums text-muted">{i + 1}</span>
                        <Avatar photo={m.photo} name={m.name || m.email} size={34} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14.5px] font-medium">
                            {m.name || m.email}
                          </span>
                          <span className="block text-[12.5px] text-muted">
                            {u.level} · {nf(u.points)} points · {nf(u.cards)} cartes · série{' '}
                            {u.streak} j
                          </span>
                        </span>
                        <span className="shrink-0 text-[12px] text-muted">{ago(m.seen[a.id])}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      ))}
      {open && <UserSheet member={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
