import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Search, Star } from 'lucide-react';
import { Sheet } from '@/components/Sheet';
import { Avatar } from '@/components/Avatar';
import { Segmented } from '@/components/Segmented';
import { BadgeArt } from '@/features/progress/BadgeArt';
import { RANK_LABEL } from '@/features/progress/badges';
import { normalizeTerm } from '@/lib/normalize';
import { APP_ID } from '@/sync/app';
import {
  accessKind,
  APP_IDS,
  fetchUserRows,
  lastSeen,
  type AppId,
  type Member,
} from '@/sync/admin';
import { errorText } from './members';
import { ago, APP_INFO, userStats, type UserStats } from './userStats';

const nf = (n: number) => n.toLocaleString('fr-FR');

function Tile({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="rounded-2xl bg-ink/[0.04] p-3.5">
      <div className="text-[21px] font-semibold leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-[12.5px] text-muted">{label}</div>
    </div>
  );
}

function Bars({ title, rows, total }: { title: string; rows: [string, number][]; total: number }) {
  if (!rows.length) return null;
  return (
    <div>
      <h3 className="label">{title}</h3>
      <ul className="space-y-1.5">
        {rows.map(([k, n]) => (
          <li key={k} className="text-[14px]">
            <div className="flex justify-between">
              <span>{k}</span>
              <span className="tabular-nums text-muted">{nf(n)}</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/5">
              <div
                className="h-full rounded-full bg-accent"
                style={{ width: `${total ? (n / total) * 100 : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Spark({ values }: { values: number[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="flex h-16 items-end gap-[3px]" aria-hidden>
      {values.map((v, i) => (
        <div
          key={i}
          className={`flex-1 rounded-t-[3px] ${v ? 'bg-accent' : 'bg-ink/10'}`}
          style={{ height: `${Math.max(6, (v / max) * 100)}%` }}
        />
      ))}
    </div>
  );
}

/** Durées d'accès offert, en jours. */
const OFFERS: [number, string][] = [
  [30, '1 mois'],
  [90, '3 mois'],
  [180, '6 mois'],
  [365, '1 an'],
  [730, '2 ans'],
];

function AccessBox({
  member,
  busy,
  onAccess,
}: {
  member: Member;
  busy: boolean;
  onAccess: (days: number | null) => Promise<void>;
}) {
  return (
    <div className="rounded-2xl bg-ink/[0.04] p-4">
      <h3 className="label">{member.active ? 'Prolonger l’accès (offert)' : 'Activer (offert)'}</h3>
      <div className="flex flex-wrap gap-2">
        {OFFERS.map(([days, label]) => (
          <button key={days} className="chip" disabled={busy} onClick={() => void onAccess(days)}>
            {member.active ? `+ ${label}` : label}
          </button>
        ))}
        {member.active && (
          <button className="chip text-danger" disabled={busy} onClick={() => void onAccess(null)}>
            Désactiver
          </button>
        )}
      </div>
      <p className="mt-2 text-[12.5px] text-muted">
        {member.active
          ? 'La durée s’ajoute à la date de fin actuelle. Aucun paiement demandé.'
          : 'Le compte s’active tout de suite sur Rhetor I, II et III, sans paiement.'}
      </p>
    </div>
  );
}

export function UserSheet({
  member,
  stats = true,
  busy = false,
  onAccess,
  onClose,
}: {
  member: Member;
  /** Droit « statistiques » : sinon, seule la gestion de l'accès s'affiche. */
  stats?: boolean;
  busy?: boolean;
  onAccess?: (days: number | null) => Promise<void>;
  onClose: () => void;
}) {
  const here = APP_ID as AppId;
  const first: AppId = member.seen[here] ? here : (APP_IDS.find((a) => member.seen[a]) ?? here);
  const [app, setApp] = useState<AppId>(first);
  const [data, setData] = useState<UserStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    if (!stats) return;
    fetchUserRows(member.uid, app)
      .then((rows) => alive && setData(userStats(rows, app)))
      .catch((e: unknown) => alive && setError(errorText(e)));
    return () => {
      alive = false;
    };
  }, [member.uid, app, stats]);

  const cards = useMemo(() => {
    const n = normalizeTerm(q);
    const list = (data?.cards ?? []).filter(
      (c) => !n || normalizeTerm(`${c.term} ${c.definition} ${c.folder ?? ''}`).includes(n),
    );
    return all || n ? list : list.slice(0, 20);
  }, [data, q, all]);

  const info = APP_INFO[app];
  const earned = data?.badges.filter((b) => b.state === 'obtenu') ?? [];

  return (
    <Sheet open onClose={onClose} title="Détail du compte" wide>
      <div className="space-y-5">
        <div className="flex items-center gap-3">
          <Avatar photo={member.photo} name={member.name || member.email} size={52} />
          <div className="min-w-0">
            <div className="truncate text-[17px] font-semibold">{member.name || member.email}</div>
            <div className="truncate text-[13.5px] text-muted">{member.email}</div>
            <div className="text-[12.5px] text-muted">
              {member.active
                ? member.until
                  ? `${accessKind(member)} jusqu’au ${new Date(member.until).toLocaleDateString('fr-FR')}`
                  : 'Accès activé'
                : member.until
                  ? `Accès expiré le ${new Date(member.until).toLocaleDateString('fr-FR')}`
                  : 'Gratuit'}{' '}
              · vu {ago(lastSeen(member))}
            </div>
          </div>
        </div>

        {onAccess && <AccessBox member={member} busy={busy} onAccess={onAccess} />}

        {stats && (
          <>
            <Segmented
              label="App"
              value={app}
              onChange={setApp}
              options={APP_IDS.map((a) => ({ value: a, label: APP_INFO[a].name }))}
            />
            <p className="-mt-2 text-[12.5px] text-muted">
              {member.seen[app]
                ? `Dernière visite dans ${info.name} : ${ago(member.seen[app])}.`
                : `N’a pas encore ouvert ${info.name}.`}
            </p>

            {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
            {!error && !data && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-[66px] animate-pulse rounded-2xl bg-ink/5" />
                ))}
              </div>
            )}
            {data && (
              <>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <Tile value={nf(data.cards.length)} label="cartes" />
                  <Tile value={data.level.name} label={`niveau · ${nf(data.points)} points`} />
                  <Tile value={`${data.streak} j`} label={`série · record ${data.best} j`} />
                  <Tile
                    value={data.success30 === null ? '—' : `${Math.round(data.success30 * 100)} %`}
                    label="réussite aux examens (30 j)"
                  />
                  <Tile value={nf(data.reviewed)} label="cartes révisées" />
                  <Tile value={nf(data.exams)} label={`examens · ${nf(data.games)} parties`} />
                  <Tile value={`${data.activeDays30} / 30`} label="jours actifs ce mois" />
                  <Tile value={nf(data.favorites)} label="favoris" />
                </div>

                <div>
                  <h3 className="label">Points des 30 derniers jours</h3>
                  <Spark values={data.points30} />
                  <p className="mt-1 text-[12.5px] text-muted">
                    Dernière activité :{' '}
                    {data.lastActivity
                      ? new Date(`${data.lastActivity}T12:00:00`).toLocaleDateString('fr-FR', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        })
                      : 'aucune'}
                  </p>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <Bars title="Par type" rows={data.byKind} total={data.cards.length} />
                  <Bars title="Par niveau" rows={data.byLevel} total={data.cards.length} />
                </div>

                <div>
                  <h3 className="label">
                    Trophées · {earned.length} / {data.badges.length}
                  </h3>
                  {earned.length ? (
                    <ul className="flex flex-wrap gap-3">
                      {earned.map((b) => (
                        <li key={b.id} className="flex w-[84px] flex-col items-center text-center">
                          <BadgeArt id={b.id} state={b.state} size={56} />
                          <span className="mt-1 text-[12.5px] font-medium leading-tight">
                            {b.name}
                          </span>
                          <span className="text-[11.5px] text-muted">
                            {RANK_LABEL[b.rank as keyof typeof RANK_LABEL]}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[14px] text-muted">Aucun trophée pour le moment.</p>
                  )}
                </div>

                {data.folders.length > 0 && (
                  <div>
                    <h3 className="label">Dossiers · {data.folders.length}</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {data.folders.map((f) => (
                        <span key={f.name} className="chip text-[13px]">
                          {f.name} <span className="text-muted">{f.count}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="label">Cartes · {nf(data.cards.length)}</h3>
                  {data.cards.length > 0 && (
                    <label className="relative mb-2 block">
                      <Search
                        size={17}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
                      />
                      <input
                        className="input pl-10"
                        placeholder="Chercher dans ses cartes"
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        aria-label="Chercher dans ses cartes"
                      />
                    </label>
                  )}
                  <ul className="divide-y divide-line/70">
                    {cards.map((c) => (
                      <li key={c.id} className="py-2.5">
                        <div className="flex items-baseline gap-2">
                          <span className="term-font text-[16px] text-accent">{c.term}</span>
                          {c.favorite && (
                            <Star
                              size={13}
                              className="shrink-0 fill-current text-accent"
                              aria-label="Favori"
                            />
                          )}
                          <span className="ml-auto shrink-0 text-[12px] text-muted">
                            {info.kinds[c.kind]?.replace(/s$/, '') ?? c.kind} ·{' '}
                            {info.levels[c.level] ?? c.level}
                          </span>
                        </div>
                        <p className="line-clamp-2 text-[13.5px] text-muted">{c.definition}</p>
                        <p className="text-[12px] text-muted/80">
                          {c.folder ? `${c.folder} · ` : ''}
                          vue {c.seen} fois · {c.correct} bonnes réponses · {c.wrong} erreurs
                        </p>
                      </li>
                    ))}
                  </ul>
                  {!all && !q && data.cards.length > 20 && (
                    <button className="btn-ghost mt-1 w-full" onClick={() => setAll(true)}>
                      Voir les {nf(data.cards.length)} cartes
                    </button>
                  )}
                  {data.cards.length === 0 && (
                    <p className="text-[14px] text-muted">Aucune carte dans {info.name}.</p>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}
