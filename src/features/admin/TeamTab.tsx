import { useEffect, useState } from 'react';
import { Crown, Trash2, UserPlus } from 'lucide-react';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { ADMIN_EMAILS } from '@/sync/app';
import { currentUser, NO_PERMS, type Perms } from '@/sync/cloud';
import { removeTeamMember, saveTeamMember } from '@/sync/admin';
import { errorText, useMembers } from './members';

const PERM_LIST: { key: keyof Perms; label: string; hint: string }[] = [
  { key: 'series', label: 'Séries', hint: 'Créer, publier et supprimer des séries de cartes' },
  { key: 'access', label: 'Accès', hint: 'Activer ou couper l’accès des inscrits' },
  { key: 'stats', label: 'Statistiques', hint: 'Voir l’utilisation et le détail de chaque compte' },
  { key: 'team', label: 'Équipe', hint: 'Ajouter des membres et changer leurs droits' },
];

function PermChips({
  value,
  onChange,
  disabled,
}: {
  value: Perms;
  onChange: (p: Perms) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {PERM_LIST.map((p) => (
        <button
          key={p.key}
          type="button"
          className="chip text-[13.5px]"
          aria-pressed={value[p.key]}
          title={p.hint}
          disabled={disabled}
          onClick={() => onChange({ ...value, [p.key]: !value[p.key] })}
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export function TeamTab() {
  const { team, error, load, setTeam } = useMembers();
  const [email, setEmail] = useState('');
  const [perms, setPerms] = useState<Perms>({ ...NO_PERMS, series: true });
  const [busy, setBusy] = useState('');
  const me = currentUser()?.email?.toLowerCase() ?? '';

  useEffect(() => {
    void load();
  }, [load]);

  const add = async () => {
    const e = email.trim().toLowerCase();
    if (!isEmail(e)) return toast('Écris une adresse e-mail valide.', { tone: 'erreur' });
    if (ADMIN_EMAILS.includes(e)) return toast('Ce compte a déjà tous les droits.');
    if (!Object.values(perms).some(Boolean))
      return toast('Coche au moins un droit.', { tone: 'erreur' });
    const exists = team?.some((t) => t.email === e);
    setBusy('add');
    try {
      await saveTeamMember(e, perms, me, !exists);
      const next = [...(team ?? []).filter((t) => t.email !== e), { email: e, perms, addedBy: me }];
      setTeam(next.sort((a, b) => a.email.localeCompare(b.email)));
      setEmail('');
      toast(exists ? 'Droits mis à jour.' : `${e} fait partie de l’équipe.`, { tone: 'succes' });
    } catch (err) {
      toast(errorText(err), { tone: 'erreur' });
    } finally {
      setBusy('');
    }
  };

  const change = async (e: string, p: Perms) => {
    if (!Object.values(p).some(Boolean))
      return toast('Garde au moins un droit, ou retire la personne de l’équipe.');
    setBusy(e);
    try {
      await saveTeamMember(e, p, me, false);
      setTeam((team ?? []).map((t) => (t.email === e ? { ...t, perms: p } : t)));
    } catch (err) {
      toast(errorText(err), { tone: 'erreur' });
    } finally {
      setBusy('');
    }
  };

  const remove = async (e: string) => {
    if (
      !(await confirmDialog({
        title: `Retirer ${e} de l’équipe ?`,
        message:
          'Cette personne perd ses droits d’admin. Son accès aux apps dépendra de nouveau de l’activation.',
        confirmLabel: 'Retirer',
        danger: true,
      }))
    )
      return;
    setBusy(e);
    try {
      await removeTeamMember(e);
      setTeam((team ?? []).filter((t) => t.email !== e));
    } catch (err) {
      toast(errorText(err), { tone: 'erreur' });
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-5">
      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-1 text-[16px] font-semibold">Ajouter un membre</h2>
        <p className="mb-4 text-[13.5px] text-muted">
          La personne se connecte avec ce compte Google. Elle a accès aux trois apps et voit
          l’espace admin avec les droits cochés.
        </p>
        <label className="label" htmlFor="team-email">
          Adresse Gmail
        </label>
        <input
          id="team-email"
          className="input"
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="prenom.nom@gmail.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void add()}
        />
        <div className="label mt-4">Droits</div>
        <PermChips value={perms} onChange={setPerms} />
        <ul className="mt-3 space-y-0.5 text-[12.5px] text-muted">
          {PERM_LIST.map((p) => (
            <li key={p.key}>
              <span className="font-medium text-ink/80">{p.label}</span> : {p.hint.toLowerCase()}
            </li>
          ))}
        </ul>
        <button
          className="btn-primary mt-5 w-full sm:w-auto"
          onClick={() => void add()}
          disabled={busy === 'add'}
        >
          <UserPlus size={18} /> Ajouter à l’équipe
        </button>
      </section>

      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-3 text-[16px] font-semibold">Équipe</h2>
        {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
        <ul className="divide-y divide-line/70">
          {ADMIN_EMAILS.map((e) => (
            <li key={e} className="flex items-center gap-3 py-3">
              <Crown size={18} className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-medium">{e}</span>
                <span className="text-[12.5px] text-muted">Propriétaire · tous les droits</span>
              </span>
            </li>
          ))}
          {team === null && !error && (
            <li className="py-3">
              <div className="h-[52px] animate-pulse rounded-2xl bg-ink/5" />
            </li>
          )}
          {team?.map((t) => (
            <li key={t.email} className="py-3">
              <div className="mb-2 flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                  {t.email}
                  {t.email === me && <span className="text-muted"> (toi)</span>}
                </span>
                <button
                  className="btn-icon h-9 w-9"
                  onClick={() => void remove(t.email)}
                  disabled={busy === t.email}
                  aria-label={`Retirer ${t.email} de l’équipe`}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              <PermChips
                value={t.perms}
                onChange={(p) => void change(t.email, p)}
                disabled={busy === t.email}
              />
            </li>
          ))}
        </ul>
        {team?.length === 0 && (
          <p className="pt-1 text-[14px] text-muted">
            Personne d’autre dans l’équipe pour le moment.
          </p>
        )}
      </section>
    </div>
  );
}
