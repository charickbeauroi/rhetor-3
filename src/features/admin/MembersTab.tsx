import { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Download, RefreshCw, Search, ShieldCheck, Users } from 'lucide-react';
import { Avatar } from '@/components/Avatar';
import { Segmented } from '@/components/Segmented';
import { EmptyState } from '@/components/EmptyState';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { normalizeTerm } from '@/lib/normalize';
import { useAccess } from '@/sync/access';
import { ADMIN_EMAILS } from '@/sync/app';
import { accessKind, ACCESS_DAYS, APP_IDS, lastSeen, setAccess, type Member } from '@/sync/admin';

import { errorText, useMembers } from './members';
import { ago, APP_INFO } from './userStats';
import { UserSheet } from './UserSheet';

const frDate = (t?: number) =>
  t
    ? new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

/** Liste des inscrits au format CSV (point-virgule, pour Excel en français). */
function exportCsv(list: Member[], team: Set<string>) {
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const day = (t?: number) => (t ? new Date(t).toLocaleDateString('fr-FR') : '');
  const rows = [
    ['Nom', 'E-mail', 'Inscrit le', 'Dernière visite', 'Accès', 'Jusqu’au', 'Apps', 'Cartes'],
    ...list.map((m) => [
      m.name,
      m.email,
      day(m.joined),
      day(lastSeen(m) || undefined),
      team.has(m.email.toLowerCase()) ? 'Équipe' : m.active ? accessKind(m) : 'Gratuit',
      m.active ? day(m.until) : '',
      APP_IDS.filter((a) => m.seen[a])
        .map((a) => APP_INFO[a].name)
        .join(', '),
      APP_IDS.reduce((n, a) => n + (m.usage[a]?.cards ?? 0), 0),
    ]),
  ];
  const csv = '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `inscrits-rhetor-${new Date().toLocaleDateString('en-CA')}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

type Filter = 'tous' | 'actifs' | 'attente';

/** Propriétaire ou membre de l'équipe : accès toujours ouvert. */
export function useTeamEmails() {
  const team = useMembers((s) => s.team);
  return useMemo(
    () => new Set([...ADMIN_EMAILS, ...(team ?? []).map((t) => t.email.toLowerCase())]),
    [team],
  );
}

export function MembersTab() {
  const { members, loading, error, load, patch } = useMembers();
  const perms = useAccess((s) => s.perms);
  const teamEmails = useTeamEmails();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('tous');
  const [openUid, setOpenUid] = useState<string | null>(null);
  const open = members?.find((m) => m.uid === openUid) ?? null;
  const [busy, setBusy] = useState('');

  useEffect(() => {
    void load();
  }, [load]);

  const isTeam = (m: Member) => teamEmails.has(m.email.toLowerCase());

  const list = useMemo(() => {
    const n = normalizeTerm(q);
    return (members ?? []).filter((m) => {
      const on = m.active || teamEmails.has(m.email.toLowerCase());
      return (
        (filter === 'tous' || (filter === 'actifs' ? on : !on)) &&
        (!n || normalizeTerm(`${m.name} ${m.email}`).includes(n))
      );
    });
  }, [members, q, filter, teamEmails]);

  const counts = useMemo(() => {
    const all = members ?? [];
    const act = all.filter((m) => m.active || teamEmails.has(m.email.toLowerCase())).length;
    return { all: all.length, act, wait: all.length - act };
  }, [members, teamEmails]);

  /** Offre `days` jours d'accès (sans paiement), ou coupe l'accès si `days` est null. */
  const applyAccess = async (m: Member, days: number | null) => {
    if (
      days === null &&
      !(await confirmDialog({
        title: `Couper l’accès de ${m.name || m.email} ?`,
        message:
          'Cette personne repasse en version gratuite dans Rhetor I, II et III. Ses cartes restent.',
        confirmLabel: 'Couper l’accès',
        danger: true,
      }))
    )
      return;
    setBusy(m.uid);
    try {
      const on = days !== null;
      const until = await setAccess(m, on, days ?? undefined);
      patch(m.uid, {
        active: on,
        activatedAt: Date.now(),
        until,
        offered: on,
        trial: false,
        beta: false,
        promo: undefined,
      });
      toast(
        on ? `Accès offert à ${m.name || m.email} jusqu’au ${frDate(until)}.` : 'Accès coupé.',
        { tone: 'succes' },
      );
    } catch (e) {
      toast(errorText(e));
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="card-surface p-5 sm:p-6">
      <div className="mb-1 flex items-center gap-3">
        <h2 className="flex-1 text-[16px] font-semibold">Inscrits</h2>
        <button
          className="btn-soft min-h-[38px] px-3 text-[13.5px]"
          onClick={() => exportCsv(list, teamEmails)}
          disabled={!list.length}
          aria-label="Exporter la liste affichée (Excel)"
        >
          <Download size={16} /> Exporter
        </button>
        <button
          className="btn-icon"
          onClick={() => void load(true)}
          aria-label="Actualiser la liste"
          disabled={loading}
        >
          <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>
      <p className="mb-4 text-[13.5px] text-muted">
        {counts.all} inscrit{counts.all > 1 ? 's' : ''} · {counts.act} avec accès · {counts.wait} en
        attente. Une personne apparaît ici après sa première connexion à l’une des apps.
      </p>
      <div className="mb-3 flex flex-col gap-2 sm:flex-row">
        <label className="relative flex-1">
          <Search
            size={17}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            className="input pl-10"
            placeholder="Rechercher un nom ou un e-mail"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Rechercher un inscrit"
          />
        </label>
        <div className="sm:w-[300px]">
          <Segmented
            label="Filtrer les inscrits"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'tous', label: 'Tous' },
              { value: 'actifs', label: 'Accès' },
              { value: 'attente', label: 'Gratuits' },
            ]}
          />
        </div>
      </div>

      {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
      {!error && members === null && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[68px] animate-pulse rounded-2xl bg-ink/5" />
          ))}
        </div>
      )}
      {members && list.length === 0 && (
        <EmptyState
          icon={<Users size={26} strokeWidth={1.6} />}
          title={members.length ? 'Aucun résultat' : 'Personne pour le moment'}
          text={
            members.length
              ? 'Change la recherche ou le filtre.'
              : 'Les inscrits apparaissent ici après leur première connexion.'
          }
        />
      )}
      <ul className="divide-y divide-line/70">
        {list.map((m) => {
          const team = isTeam(m);
          return (
            <li key={m.uid} className="flex items-center gap-3 py-3">
              <button
                className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left transition active:scale-[0.99] disabled:active:scale-100"
                onClick={() => setOpenUid(m.uid)}
                disabled={!perms.stats && !perms.access}
                aria-label={
                  perms.stats || perms.access ? `Voir le détail de ${m.name || m.email}` : undefined
                }
              >
                <Avatar photo={m.photo} name={m.name || m.email} size={42} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[15px] font-medium">{m.name || m.email}</span>
                    {team && (
                      <ShieldCheck size={15} className="shrink-0 text-accent" aria-label="Équipe" />
                    )}
                  </span>
                  <span className="block truncate text-[13px] text-muted">{m.email}</span>
                  <span className="mt-0.5 flex flex-wrap gap-x-2 text-[12px] text-muted">
                    <span>Vu {ago(lastSeen(m))}</span>
                    {!team && m.until && (
                      <span className={m.active ? 'text-success' : 'text-danger'}>
                        {m.active
                          ? `${accessKind(m)} jusqu’au ${frDate(m.until)}`
                          : `Expiré le ${frDate(m.until)}`}
                      </span>
                    )}
                    {APP_IDS.filter((a) => m.seen[a]).map((a) => (
                      <span key={a} className="text-ink/70">
                        {APP_INFO[a].name.replace('Rhetor ', 'R')}
                        {m.usage[a] ? ` · ${m.usage[a]!.cards} cartes` : ''}
                      </span>
                    ))}
                  </span>
                </span>
                {(perms.stats || perms.access) && (
                  <ChevronRight size={18} className="shrink-0 text-muted" />
                )}
              </button>
              {team ? (
                <span className="chip chip-on shrink-0 text-[13px]">Équipe</span>
              ) : perms.access ? (
                <button
                  className={`shrink-0 ${m.active ? 'chip chip-on' : 'chip'} min-w-[96px] justify-center text-[13px]`}
                  onClick={() => void applyAccess(m, m.active ? null : ACCESS_DAYS)}
                  disabled={busy === m.uid}
                  aria-pressed={m.active}
                >
                  {busy === m.uid ? '…' : m.active ? 'Activé' : 'Activer'}
                </button>
              ) : (
                <span className={`chip shrink-0 text-[13px] ${m.active ? 'chip-on' : ''}`}>
                  {m.active ? 'Activé' : 'Gratuit'}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {open && (
        <UserSheet
          member={open}
          stats={perms.stats}
          busy={busy === open.uid}
          onAccess={perms.access && !isTeam(open) ? (days) => applyAccess(open, days) : undefined}
          onClose={() => setOpenUid(null)}
        />
      )}
    </section>
  );
}
