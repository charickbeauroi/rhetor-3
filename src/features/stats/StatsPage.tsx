import { useLiveQuery } from 'dexie-react-hooks';
import { Flame, GraduationCap, Sparkles, Star, Target, TrendingUp, Trophy } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { db } from '@/db/db';
import { DAY, todayKey } from '@/lib/dates';
import { bestStreak } from '@/lib/streak';
import { KIND_LABEL, LEVEL_LABEL, plural } from '@/lib/text';
import { useSettings } from '@/app/hooks';
import { BADGES, formatPart, mainPart, stateOf } from '@/features/progress/badges';
import { BadgeShowcase, useShowcase } from '@/features/progress/BadgeShowcase';
import { LevelCard } from '@/features/progress/LevelCard';
import { BadgeArt } from '@/features/progress/BadgeArt';
import { useProgress } from '@/features/progress/useProgress';
import { ResetDialog } from '@/features/settings/ResetDialog';
import { BarChart, Breakdown, Heatmap, LineChart, type Point } from './charts';
import { LevelTestCard } from '@/features/levelTest/LevelTestPage';

const short = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const long = (d: Date) =>
  d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });

function Block({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="card-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-3">
        <h2 className="flex-1 text-[16px] font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Tile({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="card-surface p-4">
      <div className="text-accent">{icon}</div>
      <div className="mt-2 text-[24px] font-semibold leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-[12.5px] text-muted">{label}</div>
    </div>
  );
}

export function StatsPage() {
  const [resetOpen, setResetOpen] = useState(false);
  const settings = useSettings();
  const p = useProgress();
  const data = useLiveQuery(async () => {
    const [stats, exams, cards, folders] = await Promise.all([
      db.dailyStats.toArray(),
      db.gameSessions.toArray(),
      db.cards.toArray(),
      db.folders.toArray(),
    ]);
    return { stats, exams: exams.filter((e) => e.kind === 'examen'), cards, folders };
  }, []);
  const showcase = useShowcase((s) => s.show);

  const view = useMemo(() => {
    if (!data) return null;
    const byDate = new Map(data.stats.map((s) => [s.date, s]));
    const now = new Date();
    const dayAt = (i: number) => new Date(now.getTime() - i * DAY);
    // Points sur 30 jours
    const points30: Point[] = Array.from({ length: 30 }, (_, k) => {
      const d = dayAt(29 - k);
      return { label: short(d), title: long(d), value: byDate.get(todayKey(d))?.points ?? 0 };
    });
    // Semaine en cours (depuis lundi)
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    const week = data.stats
      .filter((s) => new Date(`${s.date}T12:00:00`) >= monday)
      .reduce((n, s) => n + s.points, 0);
    const today = byDate.get(todayKey())?.points ?? 0;
    // Réussite aux examens (30 derniers jours)
    const examPts: Point[] = data.exams
      .filter((e) => e.date >= now.getTime() - 30 * DAY)
      .sort((a, b) => a.date - b.date)
      .map((e) => ({
        label: short(new Date(e.date)),
        title: long(new Date(e.date)),
        value: e.total ? Math.round((e.correct / e.total) * 100) : 0,
      }));
    // Cartes ajoutées par semaine (12 semaines)
    const weeks: Point[] = Array.from({ length: 12 }, (_, k) => {
      const start = new Date(monday.getTime() - (11 - k) * 7 * DAY);
      const end = start.getTime() + 7 * DAY;
      const n = data.cards.filter(
        (c) => c.createdAt >= start.getTime() && c.createdAt < end,
      ).length;
      return { label: short(start), title: `Semaine du ${short(start)}`, value: n };
    });
    // Régularité : 17 semaines, du lundi au dimanche
    const first = new Date(monday.getTime() - 16 * 7 * DAY);
    const days = Array.from({ length: 17 * 7 }, (_, i) => {
      const d = new Date(first.getTime() + i * DAY);
      const key = todayKey(d);
      return { date: key, value: d > now ? 0 : (byDate.get(key)?.reviewed ?? 0), title: long(d) };
    });
    const activeDays = data.stats.filter((s) => s.reviewed > 0).length;
    // Mots les plus ratés
    const missed = data.cards
      .filter((c) => c.stats.wrong > 0)
      .sort((a, b) => b.stats.wrong - a.stats.wrong || a.stats.correct - b.stats.correct)
      .slice(0, 8);
    // Répartition
    const count = <T extends string>(vals: T[]) => {
      const m = new Map<T, number>();
      for (const v of vals) m.set(v, (m.get(v) ?? 0) + 1);
      return m;
    };
    const kinds = count(data.cards.map((c) => c.kind));
    const levels = count(data.cards.map((c) => c.level));
    const folderName = new Map(data.folders.map((f) => [f.id, f.name]));
    const folders = [
      ...count(data.cards.map((c) => (c.folderId && folderName.get(c.folderId)) || 'Non rangées')),
    ]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    return {
      points30,
      week,
      today,
      examPts,
      weeks,
      days,
      activeDays,
      missed,
      best: bestStreak(data.stats),
      examsCount: data.exams.length,
      kinds: [...kinds].map(([k, v]) => ({ label: KIND_LABEL[k], value: v })),
      levels: (['courant', 'soutenu', 'litteraire', 'solennel'] as const)
        .filter((l) => levels.get(l))
        .map((l) => ({ label: LEVEL_LABEL[l], value: levels.get(l)! })),
      folders: folders.map(([label, value]) => ({ label, value })),
    };
  }, [data]);

  if (!p || !view) return null;
  const history = settings.badges ?? {};
  const owned = BADGES.filter((b) => stateOf(b.id, history) === 'obtenu').length;
  const lv = p.level;

  return (
    <div className="space-y-5">
      <header className="mb-1">
        <h1 className="section-title">Statistiques</h1>
        <p className="mt-1 text-[15px] text-muted">Tes points, tes séries et tes badges.</p>
      </header>

      <LevelCard index={lv.index} points={p.points} onReset={() => setResetOpen(true)} />
      <LevelTestCard />
      <ResetDialog kind={resetOpen ? 'stats' : null} onClose={() => setResetOpen(false)} />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile icon={<Star size={18} />} value={view.today} label="points aujourd’hui" />
        <Tile icon={<TrendingUp size={18} />} value={view.week} label="cette semaine" />
        <Tile
          icon={<Trophy size={18} />}
          value={p.points.toLocaleString('fr-FR')}
          label="au total"
        />
        <Tile icon={<Flame size={18} />} value={plural(p.streak, 'jour')} label="série en cours" />
        <Tile
          icon={<Target size={18} />}
          value={plural(view.best, 'jour')}
          label="meilleure série"
        />
        <Tile
          icon={<GraduationCap size={18} />}
          value={p.success30 === null ? '—' : `${Math.round(p.success30 * 100)} %`}
          label="réussite (30 j)"
        />
      </div>

      <Block
        title="Badges"
        action={
          <div className="flex items-center gap-3">
            <span className="text-[13px] tabular-nums text-muted">
              {owned} / {BADGES.length}
            </span>
            <button
              className="btn min-h-[36px] rounded-full bg-accent-soft px-3.5 text-[13px] font-semibold text-accent"
              onClick={() => showcase()}
            >
              <Sparkles size={14} /> Voir la vitrine
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-3 items-start gap-x-2 gap-y-6 sm:grid-cols-5 lg:grid-cols-9">
          {BADGES.map((x) => {
            const st = stateOf(x.id, history);
            const part = mainPart(p.parts[x.id]);
            return (
              <button
                key={x.id}
                onClick={() => showcase(x.id)}
                className="flex flex-col items-center rounded-2xl px-1 pb-2 pt-2 text-center transition hover:bg-ink/[0.03] active:scale-[0.97]"
                aria-label={`${x.name}, ${st === 'obtenu' ? 'obtenu' : st === 'perdu' ? 'perdu, à reconquérir' : `à gagner, ${formatPart(part)}`}`}
              >
                <BadgeArt id={x.id} state={st} size={60} />
                <div
                  className={`mt-2.5 text-[12.5px] font-semibold leading-tight ${st === 'obtenu' ? '' : 'text-ink/75'}`}
                >
                  {x.name}
                </div>
                <div className="mt-1 text-[11px] leading-tight tabular-nums text-muted">
                  {st === 'obtenu' ? 'Obtenu' : formatPart(part)}
                </div>
              </button>
            );
          })}
        </div>
      </Block>

      <div className="grid gap-5 lg:grid-cols-2">
        <Block title="Points des 30 derniers jours">
          <LineChart data={view.points30} />
        </Block>
        <Block title="Réussite aux examens">
          <LineChart
            data={view.examPts}
            max={100}
            unit=" %"
            emptyText="Passe ton premier examen dans Jouer."
          />
        </Block>
        <Block title="Cartes ajoutées par semaine">
          <BarChart data={view.weeks} />
        </Block>
        <Block
          title="Régularité"
          action={
            <span className="text-[13px] text-muted">
              {plural(view.activeDays, 'jour actif', 'jours actifs')}
            </span>
          }
        >
          <Heatmap days={view.days} />
        </Block>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Block
          title="Mots les plus ratés"
          action={
            view.missed.length > 0 && (
              <Link
                to={`/reviser?ids=${view.missed.map((c) => c.id).join(',')}`}
                className="text-[13px] font-medium text-accent"
              >
                Les réviser
              </Link>
            )
          }
        >
          {view.missed.length ? (
            <ul className="divide-y divide-line/70">
              {view.missed.map((c) => (
                <li key={c.id} className="flex items-center gap-3 py-2.5">
                  <span className="term-font flex-1 truncate text-[16px] text-term">{c.term}</span>
                  <span className="text-[13px] tabular-nums text-muted">
                    {c.stats.wrong} raté{c.stats.wrong > 1 ? 's' : ''} sur {c.stats.seen}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-muted">Aucune phrase ratée pour l’instant. Bravo !</p>
          )}
        </Block>
        <Block title="Répartition de ta collection">
          <div className="space-y-5">
            <Breakdown rows={view.kinds} />
            <Breakdown rows={view.levels} />
            <Breakdown rows={view.folders} />
          </div>
        </Block>
      </div>

      <BadgeShowcase />
    </div>
  );
}
