import { useEffect, useMemo, useState } from 'react';
import { DAY } from '@/lib/dates';
import { lastSeen, type Member } from '@/sync/admin';
import { contestApi, type PromoCode } from '@/features/contest/contest';

const nf = (n: number) => n.toLocaleString('fr-FR');
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '—');
const dayKey = (t: number) => new Date(t).toLocaleDateString('en-CA');

function Figure({ value, label, hint }: { value: string; label: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-ink/[0.04] p-3.5">
      <div className="text-[21px] font-semibold leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-[12.5px] text-muted">{label}</div>
      {hint && <div className="mt-0.5 text-[11.5px] text-muted/80">{hint}</div>}
    </div>
  );
}

/** Statistiques › Croissance : inscriptions, retours, conversions et codes promo. */
export function GrowthSection({ members, team }: { members: Member[]; team: Set<string> }) {
  const [codes, setCodes] = useState<PromoCode[] | null>(null);
  useEffect(() => {
    contestApi
      .adminPromo()
      .then((r) => setCodes(r.codes))
      .catch(() => setCodes(null));
  }, []);

  const g = useMemo(() => {
    const now = Date.now();
    const users = members.filter((m) => !team.has(m.email.toLowerCase()));
    const days = Array.from({ length: 30 }, (_, i) => dayKey(now - (29 - i) * DAY));
    const perDay = new Map(days.map((d) => [d, 0]));
    for (const m of users) {
      if (!m.joined) continue;
      const k = dayKey(m.joined);
      if (perDay.has(k)) perDay.set(k, (perDay.get(k) ?? 0) + 1);
    }
    const back = (d: number) => {
      const old = users.filter((m) => m.joined && m.joined <= now - d * DAY);
      return {
        n: old.filter((m) => lastSeen(m) >= (m.joined ?? 0) + d * DAY).length,
        of: old.length,
      };
    };
    const on = users.filter((m) => m.active);
    return {
      bars: days.map((d) => ({ d, n: perDay.get(d) ?? 0 })),
      month: [...perDay.values()].reduce((a, b) => a + b, 0),
      week: days.slice(-7).reduce((n, d) => n + (perDay.get(d) ?? 0), 0),
      d1: back(1),
      d7: back(7),
      d30: back(30),
      total: users.length,
      on: on.length,
      paid: on.filter((m) => !m.trial && !m.offered && !m.promo).length,
      trial: on.filter((m) => m.trial).length,
      offered: on.filter((m) => m.offered).length,
      promo: on.filter((m) => !m.offered && m.promo).length,
    };
  }, [members, team]);

  const max = Math.max(1, ...g.bars.map((b) => b.n));
  const topCodes = (codes ?? [])
    .filter((c) => c.used > 0)
    .sort((a, b) => b.used - a.used)
    .slice(0, 5);

  return (
    <section className="card-surface space-y-5 p-5 sm:p-6">
      <h2 className="text-[16px] font-semibold">Croissance</h2>

      <div>
        <div className="mb-2 flex items-baseline justify-between text-[13px] text-muted">
          <span>Inscriptions par jour (30 jours)</span>
          <span className="tabular-nums">
            {nf(g.week)} cette semaine · {nf(g.month)} en 30 jours
          </span>
        </div>
        <div
          className="flex h-28 items-end gap-[3px]"
          role="img"
          aria-label={`${g.month} inscriptions en 30 jours`}
        >
          {g.bars.map((b) => (
            <div
              key={b.d}
              className="flex-1 rounded-t bg-accent/80"
              style={{ height: `${Math.max(3, (b.n / max) * 100)}%`, opacity: b.n ? 1 : 0.25 }}
              title={`${new Date(b.d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} : ${b.n}`}
            />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11.5px] text-muted">
          <span>il y a 30 jours</span>
          <span>aujourd’hui</span>
        </div>
      </div>

      <div>
        <h3 className="label">Ils reviennent</h3>
        <div className="grid grid-cols-3 gap-2">
          <Figure
            value={pct(g.d1.n, g.d1.of)}
            label="après 1 jour"
            hint={`${g.d1.n} sur ${g.d1.of}`}
          />
          <Figure
            value={pct(g.d7.n, g.d7.of)}
            label="après 7 jours"
            hint={`${g.d7.n} sur ${g.d7.of}`}
          />
          <Figure
            value={pct(g.d30.n, g.d30.of)}
            label="après 30 jours"
            hint={`${g.d30.n} sur ${g.d30.of}`}
          />
        </div>
        <p className="mt-2 text-[12px] text-muted">
          Part des inscrits revenus au moins une fois après ce délai (hors équipe).
        </p>
      </div>

      <div>
        <h3 className="label">Accès</h3>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Figure
            value={pct(g.on, g.total)}
            label="des inscrits ont un accès"
            hint={`${g.on} sur ${g.total}`}
          />
          <Figure value={nf(g.paid)} label="payés (ou bêta)" />
          <Figure value={nf(g.trial)} label="essais de 7 jours en cours" />
          <Figure value={nf(g.offered)} label="accès offerts" />
          <Figure value={nf(g.promo)} label="par code promo" />
          <Figure value={nf(g.total - g.on)} label="en version gratuite" />
        </div>
      </div>

      {topCodes.length > 0 && (
        <div>
          <h3 className="label">Codes promo les plus utilisés</h3>
          <ul className="divide-y divide-line/70">
            {topCodes.map((c) => (
              <li key={c.code} className="flex items-center gap-3 py-2 text-[14px]">
                <span className="flex-1 font-mono font-medium">{c.code}</span>
                <span className="tabular-nums text-muted">
                  {c.used} / {c.max}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
