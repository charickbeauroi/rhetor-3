import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Dumbbell, Flame, Globe2, GraduationCap, Mic, RotateCcw, X } from 'lucide-react';
import { db } from '@/db/db';
import { useSettings } from '@/app/hooks';
import { todayKey } from '@/lib/dates';
import { APP_ID } from '@/sync/app';
import { contestDoneToday } from '@/features/contest/contest';

/**
 * Rappel de pratique quotidienne : une fenêtre soignée, de temps en temps (2 fois par jour au
 * plus, à 3 h d'écart), seulement si l'entraînement du jour n'est pas fait, et jamais pendant
 * une révision, un jeu ou un exercice. Message : c'est la pratique de chaque jour qui fait progresser.
 */
const KEY = 'rhetor.rappel-pratique';
const MAX_PER_DAY = 2;
const GAP = 3 * 60 * 60 * 1000;
const DELAY = 40_000;
const QUIET = [
  '/reviser',
  '/jouer',
  '/oral',
  '/utilise-le',
  '/admin',
  '/parametres',
  '/video',
  '/concours',
];

const MESSAGES: { title: string; text: string }[] = [
  {
    title: 'Lire ne suffit pas.',
    text: 'Un mot que l’on n’emploie pas s’oublie en quelques jours. C’est en t’exerçant chaque jour qu’il devient vraiment le tien.',
  },
  {
    title: 'La régularité fait l’orateur.',
    text: '10 minutes par jour valent mieux que 2 heures le dimanche. Ta progression se joue maintenant.',
  },
  {
    title: 'Ta mémoire a besoin de toi.',
    text: 'Les cartes que tu révises aujourd’hui sont celles que tu sauras dire demain, sans chercher.',
  },
  {
    title: 'Sans exercice, pas de progrès.',
    text: 'Collectionner des cartes ne change pas ta façon de parler. Les réviser, les jouer, les dire à voix haute, si.',
  },
  {
    title: 'Chaque jour compte.',
    text: 'Ceux qui s’expriment avec aisance ne sont pas nés ainsi : ils se sont exercés, un peu, tous les jours.',
  },
  {
    title: 'Ta série t’attend.',
    text: 'Un petit entraînement aujourd’hui garde ta série vivante et ancre tes nouveaux mots pour de bon.',
  },
];

interface Seen {
  day: string;
  count: number;
  last: number;
  msg: number;
}

function readSeen(): Seen {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Seen | null;
    if (s && s.day === todayKey()) return s;
    return { day: todayKey(), count: 0, last: 0, msg: s?.msg ?? 0 };
  } catch {
    return { day: todayKey(), count: 0, last: 0, msg: 0 };
  }
}

interface Today {
  reviewed: number;
  goal: number;
  exam: boolean;
  oral: boolean;
  contest: boolean;
}

async function today(goal: number, examDay?: string): Promise<Today> {
  const start = new Date(`${todayKey()}T00:00:00`).getTime();
  const [stat, sessions] = await Promise.all([
    db.dailyStats.get(todayKey()),
    db.gameSessions.where('date').aboveOrEqual(start).toArray(),
  ]);
  return {
    reviewed: stat?.reviewed ?? 0,
    goal,
    exam: examDay === todayKey() || sessions.some((g) => g.kind === 'examen'),
    oral: sessions.some((g) => (g.kind as string) === 'oral'),
    contest: contestDoneToday(),
  };
}

export function PracticeNudge() {
  const s = useSettings();
  const loc = useLocation();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [t, setT] = useState<Today | null>(null);
  const [msg, setMsg] = useState(0);
  const quiet = QUIET.some((p) => loc.pathname.startsWith(p));
  const enabled = s.practiceNudges !== false && s.onboardingDone;

  useEffect(() => {
    if (!enabled || quiet || open) return;
    const timer = setTimeout(() => {
      void (async () => {
        const seen = readSeen();
        if (seen.count >= MAX_PER_DAY || Date.now() - seen.last < GAP) return;
        if (document.visibilityState !== 'visible') return;
        const now = await today(s.dailyGoal, s.examDay);
        const done = now.reviewed >= now.goal && now.exam && now.contest;
        if (done) return;
        const next = (seen.msg + 1) % MESSAGES.length;
        localStorage.setItem(
          KEY,
          JSON.stringify({ day: seen.day, count: seen.count + 1, last: Date.now(), msg: next }),
        );
        setMsg(next);
        setT(now);
        setOpen(true);
      })();
    }, DELAY);
    return () => clearTimeout(timer);
  }, [enabled, quiet, open, loc.pathname, s.dailyGoal, s.examDay]);

  const steps = useMemo(() => {
    if (!t) return [];
    const list = [
      {
        key: 'revision',
        icon: RotateCcw,
        label: `Révision : ${Math.min(t.reviewed, t.goal)} / ${t.goal} cartes`,
        done: t.reviewed >= t.goal,
        to: '/reviser',
      },
      {
        key: 'examen',
        icon: GraduationCap,
        label: 'Examen du jour',
        done: t.exam,
        to: '/jouer',
      },
    ];
    list.push({
      key: 'concours',
      icon: Globe2,
      label: 'Concours mondial du jour',
      done: t.contest,
      to: '/concours',
    });
    if ((APP_ID as string) === 'r3')
      list.push({ key: 'oral', icon: Mic, label: 'Un exercice oral', done: t.oral, to: '/oral' });
    return list;
  }, [t]);

  const first = steps.find((x) => !x.done);
  const m = MESSAGES[msg];
  const close = () => setOpen(false);

  return (
    <AnimatePresence>
      {open && t && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/40 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
          role="dialog"
          aria-modal="true"
          aria-labelledby="nudge-title"
        >
          <motion.div
            className="relative w-full max-w-[420px] overflow-hidden rounded-[28px] bg-surface shadow-float"
            initial={{ y: 40, scale: 0.94, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 30, scale: 0.96, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative bg-gradient-to-br from-accent to-accent/70 px-6 pb-7 pt-8 text-center text-white">
              <button
                className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white/90 hover:bg-white/25"
                onClick={close}
                aria-label="Fermer"
              >
                <X size={18} />
              </button>
              <motion.div
                className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20"
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
              >
                <Flame size={32} />
              </motion.div>
              <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-white/80">
                L’exercice quotidien est souverain
              </div>
              <h2 id="nudge-title" className="term-font mt-1 text-[27px] font-medium leading-tight">
                {m.title}
              </h2>
            </div>
            <div className="space-y-4 px-6 pb-6 pt-5">
              <p className="text-[15px] leading-relaxed text-ink/85">{m.text}</p>
              <ul className="space-y-2">
                {steps.map((x) => (
                  <li
                    key={x.key}
                    className={`flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[14px] ${
                      x.done ? 'bg-success/10 text-success' : 'bg-ink/[0.04]'
                    }`}
                  >
                    {x.done ? <Check size={17} /> : <x.icon size={17} className="text-accent" />}
                    <span className={x.done ? 'line-through opacity-80' : 'font-medium'}>
                      {x.label}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                className="btn-primary w-full"
                onClick={() => {
                  close();
                  nav(first?.to ?? '/reviser');
                }}
              >
                <Dumbbell size={18} /> Je m’exerce maintenant
              </button>
              <button className="btn-ghost w-full text-[14px]" onClick={close}>
                Plus tard
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
