import { AnnouncementBanner } from './AnnouncementBanner';
import { useLiveQuery } from 'dexie-react-hooks';
import { motion } from 'framer-motion';
import {
  Flame,
  Gamepad2,
  Sparkles,
  Download,
  BookOpen,
  ChevronRight,
  PenLine,
  Trophy,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ContestCard } from '@/features/contest/ContestCard';
import { db } from '@/db/db';
import { HomeDecks } from '@/features/inbox/HomeDecks';
import { SuiteShoutout } from '@/features/suite/RhetorSuite';
import { ProgressRing } from '@/components/ProgressRing';
import { useSettings, spring } from '@/app/hooks';
import { todayKey, DAY } from '@/lib/dates';
import { plural } from '@/lib/text';
import { computeStreak } from '@/lib/streak';
import { updateSettings } from '@/db/repo';
import { useProgress } from '@/features/progress/useProgress';
import { unseenLosses } from '@/features/progress/ProgressWatcher';
import { BadgeArt } from '@/features/progress/BadgeArt';
import { badgeById } from '@/features/progress/badges';
import { FreeBanner } from '@/features/premium/Paywall';
import { LevelTestCard } from '@/features/levelTest/LevelTestPage';

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Bonne nuit';
  if (h < 18) return 'Bonjour';
  return 'Bonsoir';
}

export function HomePage() {
  const settings = useSettings();
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const stats = useLiveQuery(() => db.dailyStats.toArray(), []);
  const today = stats?.find((s) => s.date === todayKey());
  const reviewed = today?.reviewed ?? 0;
  const streak = stats ? computeStreak(stats) : 0;
  const now = Date.now();
  const total = (cards ?? []).filter((c) => c.definition).length;
  const needExport =
    (cards?.length ?? 0) >= 10 &&
    (!settings.lastExportAt || now - settings.lastExportAt > 30 * DAY);

  const progress = useProgress();
  const lost = useLiveQuery(unseenLosses, [settings.badges, settings.lostSeen]) ?? [];

  const fade = (i: number) => ({
    initial: { opacity: 0, y: 12 },
    animate: { opacity: 1, y: 0 },
    transition: { ...spring, delay: i * 0.05 },
  });

  const goalCard = (
    <section className="card-surface flex items-center gap-6 p-6" aria-label="Objectif du jour">
      <ProgressRing value={reviewed / settings.dailyGoal} size={104} stroke={10}>
        <span className="text-[26px] font-semibold tabular-nums leading-none">{reviewed}</span>
        <span className="mt-1 text-[12px] text-muted">/ {settings.dailyGoal}</span>
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-muted">Objectif du jour</div>
        <div className="mt-1 text-[19px] font-semibold leading-snug">
          {reviewed >= settings.dailyGoal
            ? 'Objectif atteint. Bravo.'
            : `Encore ${plural(settings.dailyGoal - reviewed, 'carte')}`}
        </div>
        <div className="mt-3 flex flex-wrap gap-2 text-[13px]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 font-medium text-accent">
            <Flame size={14} /> {plural(streak, 'jour')} de suite
          </span>
          {progress && (
            <Link
              to="/statistiques"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink/5 px-3 py-1 text-muted transition hover:text-ink"
            >
              <Trophy size={14} /> {progress.level.name} · {progress.points.toLocaleString('fr-FR')}{' '}
              pts
            </Link>
          )}
        </div>
      </div>
    </section>
  );

  const lostBanner = lost.length > 0 && (
    <div className="flex items-center gap-3 rounded-2xl bg-ink/[0.03] px-4 py-3 text-[14px]">
      <BadgeArt id={lost[0].id} state="perdu" size={34} />
      <span className="flex-1 text-muted">
        Ton badge <b className="text-ink">{badgeById(lost[0].id).name}</b> s’est éteint.{' '}
        {badgeById(lost[0].id).criterion.replace(/\.$/, '')} pour le reconquérir.
      </span>
      <button
        className="shrink-0 text-[13px] font-medium text-accent"
        onClick={() =>
          updateSettings({
            lostSeen: [...(settings.lostSeen ?? []), ...lost.map((l) => l.key)].slice(-30),
          })
        }
      >
        Compris
      </button>
    </div>
  );

  const examLeft = settings.examDay !== todayKey();

  const exportHint = needExport && (
    <div className="flex items-center gap-3 rounded-2xl bg-ink/[0.03] px-4 py-3 text-[14px]">
      <Download size={17} className="shrink-0 text-muted" />
      <span className="flex-1 text-muted">
        Pense à sauvegarder ta collection (aucun export depuis 30 jours).
      </span>
      <Link to="/parametres#donnees" className="font-medium text-accent">
        Exporter
      </Link>
    </div>
  );

  const tile =
    'group card-surface flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-float active:scale-[0.98]';
  const shortcut =
    'flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-ink/[0.04] active:scale-[0.99]';

  return (
    <div className="space-y-8 lg:space-y-10">
      <motion.header {...fade(0)} className="text-center lg:text-left">
        <p className="text-[14px] font-medium text-muted">
          {new Date().toLocaleDateString('fr-FR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </p>
        <h1 className="section-title mt-1">
          {greeting()}
          {settings.profile?.nickname ? `, ${settings.profile.nickname}` : ''}.
        </h1>
        <p className="mt-1 text-[15px] text-muted">Tes 10 cartes du jour</p>
      </motion.header>

      <AnnouncementBanner />
      <FreeBanner />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        {/* Colonne gauche (ordinateur) / haut (téléphone) : les cartes du jour. */}
        <motion.section {...fade(1)} aria-label="Cartes à découvrir" className="pb-2 lg:pt-2">
          <HomeDecks />
          <div className="mt-6 space-y-4">
            <ContestCard />
            <LevelTestCard onlyWhenDue />
          </div>
        </motion.section>

        {/* Ordinateur : colonne de droite. */}
        <div className="hidden space-y-5 lg:block">
          <motion.div {...fade(2)}>{goalCard}</motion.div>

          <motion.section
            {...fade(3)}
            className="card-surface flex items-center gap-5 p-6"
            aria-label="Réviser"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <BookOpen size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-muted">Réviser</div>
              <div className="mt-0.5 text-[19px] font-semibold leading-snug">
                {total ? `${plural(total, 'carte')} dans ta collection` : 'Collection vide'}
              </div>
            </div>
            <Link
              to="/reviser"
              className={`${total ? 'btn-primary' : 'btn-soft'} min-h-[44px] shrink-0 px-5`}
            >
              Réviser
            </Link>
          </motion.section>

          <motion.section {...fade(4)} className="card-surface p-3" aria-label="Raccourcis">
            <div className="px-3 pb-1 pt-2 text-[13px] font-medium text-muted">Raccourcis</div>
            <Link to="/jouer" className={shortcut}>
              <Gamepad2 size={20} className="text-accent" />
              <span className="flex-1">
                <span className="block text-[15px] font-semibold">Jouer</span>
                <span className="block text-[13px] text-muted">
                  {examLeft ? 'Ton examen du jour t’attend' : 'Examen fait · entraînement libre'}
                </span>
              </span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
            <Link to="/generer" className={shortcut}>
              <Sparkles size={20} className="text-accent" />
              <span className="flex-1">
                <span className="block text-[15px] font-semibold">Générer</span>
                <span className="block text-[13px] text-muted">
                  Des citations et formules nouvelles
                </span>
              </span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
            <Link to="/ajouter" className={shortcut}>
              <PenLine size={20} className="text-accent" />
              <span className="flex-1">
                <span className="block text-[15px] font-semibold">Ajouter</span>
                <span className="block text-[13px] text-muted">Une phrase entendue ou lue</span>
              </span>
              <ChevronRight size={18} className="text-muted" />
            </Link>
          </motion.section>

          {lostBanner}
          {exportHint}
        </div>

        {/* Téléphone : comme avant. */}
        <div className="space-y-6 lg:hidden">
          <motion.div {...fade(2)}>{goalCard}</motion.div>
          <motion.div {...fade(3)} className="grid gap-3 sm:grid-cols-3">
            <Link to="/reviser" className={tile}>
              <BookOpen size={22} className="text-accent" />
              <div className="mt-4 text-[16px] font-semibold">Réviser</div>
              <div className="text-[14px] text-muted">
                {total ? plural(total, 'carte') : 'Collection vide'}
              </div>
            </Link>
            <Link to="/jouer" className={tile}>
              <Gamepad2 size={22} className="text-accent" />
              <div className="mt-4 text-[16px] font-semibold">Jouer</div>
              <div className="text-[14px] text-muted">
                {examLeft ? 'Examen du jour' : 'Entraînement'}
              </div>
            </Link>
            <Link to="/generer" className={tile}>
              <Sparkles size={22} className="text-accent" />
              <div className="mt-4 text-[16px] font-semibold">Générer</div>
              <div className="text-[14px] text-muted">Découvrir des citations</div>
            </Link>
          </motion.div>
          {lostBanner}
          {exportHint}
        </div>
      </div>

      <motion.div {...fade(5)}>
        <SuiteShoutout />
      </motion.div>
    </div>
  );
}
