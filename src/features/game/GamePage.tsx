import { useLiveQuery } from 'dexie-react-hooks';
import { motion, useAnimationControls } from 'framer-motion';
import {
  BookOpen,
  Check,
  ChevronRight,
  Flame,
  Gamepad2,
  GraduationCap,
  Mic,
  PenTool,
  Sparkles,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ContestCard } from '@/features/contest/ContestCard';
import { db } from '@/db/db';
import { bumpDaily, updateSettings } from '@/db/repo';
import type { Card, ExamMode, GameContent, GameMode } from '@/db/types';
import { confirmDialog } from '@/components/Confirm';
import { Confetti } from '@/components/Confetti';
import { useCardMenu } from '@/features/cardmenu/store';
import { useLongPress } from '@/features/cardmenu/useLongPress';
import { ShareButtons } from '@/features/share/ShareButtons';
import { renderResultImage } from '@/features/share/images';
import { todayKey } from '@/lib/dates';
import { Card3D, Highlighted } from '@/components/Card3D';
import { CardStack } from '@/components/CardStack';
import { EmptyState } from '@/components/EmptyState';
import { Segmented } from '@/components/Segmented';
import { buildGame, type Question } from './buildQuestions';
import { computePoints } from '@/lib/score';
import { schedule } from '@/lib/srs';
import { haptic, tone } from '@/lib/haptics';
import { uid } from '@/lib/id';
import { plural } from '@/lib/text';
import { spring, useReducedMotion, useSettings } from '@/app/hooks';

const MODES: { id: GameMode; title: string; text: string }[] = [
  {
    id: 'def-terme',
    title: 'Sens → phrase',
    text: 'Retrouve la citation ou la formule à partir de son sens.',
  },
  { id: 'terme-def', title: 'Phrase → sens', text: 'Choisis le bon sens.' },
  { id: 'trou', title: 'Phrase à trou', text: 'Complète l’exemple avec la bonne phrase.' },
];
const CONTENTS: { value: GameContent; label: string }[] = [
  { value: 'citation', label: 'Citations' },
  { value: 'formule', label: 'Formules' },
  { value: 'technique', label: 'Techniques' },
  { value: 'melange', label: 'Tout' },
];

type Outcome = 'win' | 'lose' | 'timeout';
interface Answer {
  q: Question;
  chosen: string | null;
  outcome: Outcome;
  points: number;
}

/** Compte à rebours d'une carte (pause quand l'onglet est caché). */
function useCountdown(running: boolean, limitMs: number, key: number, onExpire: () => void) {
  const [left, setLeft] = useState(limitMs);
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    setLeft(limitMs);
    if (!running) return;
    let last = performance.now();
    let remaining = limitMs;
    let raf = 0;
    const tick = (t: number) => {
      if (!document.hidden) remaining -= t - last;
      last = t;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) expire.current();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running, limitMs, key]);
  return left;
}

/** Anneau du minuteur, posé sur la carte. */
function TimerRing({ left, limit }: { left: number; limit: number }) {
  const r = 15;
  const c = 2 * Math.PI * r;
  const low = left <= 3000;
  return (
    <div
      className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center"
      role="timer"
      aria-label={`${Math.ceil(left / 1000)} secondes restantes`}
    >
      <svg width="40" height="40" className="-rotate-90" aria-hidden>
        <circle cx="20" cy="20" r={r} fill="none" strokeWidth="3" className="stroke-ink/10" />
        <circle
          cx="20"
          cy="20"
          r={r}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - left / limit)}
          className={low ? 'stroke-danger/70' : 'stroke-accent'}
        />
      </svg>
      <span
        className={`absolute text-[12px] font-semibold tabular-nums ${low ? 'text-danger' : 'text-ink/70'}`}
      >
        {Math.ceil(left / 1000)}
      </span>
    </div>
  );
}

/** Fond F4 « Halo » des cartes d'examen : lueur douce de la palette et quelques points. */
function HaloBg() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 75% at 50% 16%, rgb(var(--accent-soft)) 0%, rgb(var(--surface)) 68%)',
        }}
      />
      {[
        ['14%', '16%', 4],
        ['84%', '25%', 3],
        ['22%', '80%', 3],
        ['78%', '86%', 4],
        ['90%', '12%', 2],
      ].map(([l, t, sz], i) => (
        <span
          key={i}
          className="absolute rounded-full bg-accent/25"
          style={{ left: l, top: t, width: sz as number, height: sz as number }}
        />
      ))}
    </div>
  );
}

const MODE_LABEL: Record<GameMode, string> = {
  'def-terme': 'Sens → phrase',
  'terme-def': 'Phrase → sens',
  trou: 'Phrase à trou',
};

function ModeTag({ mode }: { mode: GameMode }) {
  return (
    <span className="absolute left-5 top-5 rounded-full bg-surface/75 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-accent backdrop-blur">
      {MODE_LABEL[mode]}
    </span>
  );
}

function QuestionFront({ q }: { q: Question }) {
  const tech = q.card.kind === 'technique';
  return (
    <div className="relative flex h-full flex-col items-center justify-center px-6 py-8 text-center">
      <HaloBg />
      <ModeTag mode={q.mode} />
      <div className="relative w-full">
        {q.mode === 'terme-def' && (
          <>
            {tech && (
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-meta">
                Situation
              </div>
            )}
            <h2 className="term-font text-[34px] font-medium leading-tight text-term">
              {q.prompt}
            </h2>
            <svg viewBox="0 0 120 14" className="mx-auto mt-6 w-28 text-accent" aria-hidden>
              <path d="M2 12 Q60 -4 118 12" fill="none" stroke="currentColor" strokeOpacity=".3" />
            </svg>
            {q.card.pos && <div className="mt-2 text-[13px] italic text-meta">{q.card.pos}</div>}
          </>
        )}
        {q.mode === 'def-terme' && (
          <p className="rounded-2xl bg-surface/80 px-5 py-6 text-[18px] leading-relaxed text-definition shadow-soft backdrop-blur">
            {q.prompt}
          </p>
        )}
        {q.mode === 'trou' && q.blank && (
          <p className="rounded-2xl bg-surface/80 px-5 py-6 text-[18px] italic leading-relaxed text-example shadow-soft backdrop-blur">
            « {q.blank.before}
            <span
              className="mx-1 inline-block min-w-[80px] border-b-2 border-highlight align-baseline"
              aria-label="blanc"
            />
            {q.blank.after} »
          </p>
        )}
      </div>
      <div className="term-font absolute bottom-6 text-[13px] italic text-muted">
        {tech
          ? q.mode === 'terme-def'
            ? 'Quelle est la clé ?'
            : 'Pour quelle situation ?'
          : q.mode === 'terme-def'
            ? 'Que veut-elle dire ?'
            : q.mode === 'trou'
              ? 'Quelle phrase manque ?'
              : 'Quelle est cette phrase ?'}
      </div>
    </div>
  );
}

/** Verso Halo : la bonne réponse, centrée, avec une pastille de résultat sobre en bas. */
function AnswerBack({ q, a }: { q: Question; a?: Answer }) {
  const label =
    a?.outcome === 'win'
      ? a.points
        ? `Réussi · +${a.points}`
        : 'Réussi'
      : a?.outcome === 'timeout'
        ? 'Temps écoulé'
        : 'Raté';
  const ex = q.card.examples?.[0];
  return (
    <div className="relative flex h-full flex-col items-center px-6 pb-16 pt-8 text-center">
      <HaloBg />
      <div className="relative flex w-full flex-1 flex-col items-center justify-center">
        {q.mode === 'trou' && q.blank ? (
          <>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-meta">
              La phrase complète
            </div>
            <p className="mt-3 rounded-2xl bg-surface/85 px-5 py-5 text-[16px] italic leading-relaxed text-example shadow-soft">
              « {q.blank.before}
              <span className="font-semibold not-italic text-highlight">{q.card.term}</span>
              {q.blank.after} »
            </p>
            <p className="mt-3 text-[13.5px] text-meta">
              {q.card.term} : {q.card.definition}
            </p>
          </>
        ) : (
          <>
            <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-meta">
              {a?.outcome === 'win' ? 'Bonne réponse' : 'La bonne réponse'}
            </div>
            <h3 className="term-font mt-2 text-[28px] font-medium leading-tight text-term">
              {q.card.term}
            </h3>
            {q.card.pos && <div className="text-[12.5px] italic text-meta">{q.card.pos}</div>}
            {q.card.kind === 'technique' && q.card.reflex && (
              <div className="mt-1 text-[13px] font-semibold uppercase tracking-[0.12em] text-accent">
                Réflexe : {q.card.reflex}
              </div>
            )}
            <p className="mt-4 rounded-2xl bg-surface/85 px-5 py-4 text-[15.5px] leading-relaxed text-definition shadow-soft">
              {q.card.kind === 'technique' && <span className="font-semibold">Clé : </span>}
              {q.card.definition}
            </p>
            {ex && (
              <p className="mt-3 text-[13.5px] italic leading-relaxed text-example">
                <Highlighted sentence={ex} term={q.card.term} />
              </p>
            )}
          </>
        )}
      </div>
      {a && (
        <span
          className={`absolute bottom-5 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 rounded-full px-3 py-1.5 text-[12.5px] font-medium ${
            a.outcome === 'win' ? 'bg-success/12 text-success' : 'bg-danger/10 text-danger'
          }`}
        >
          {a.outcome === 'win' ? (
            <Check size={13} />
          ) : a.outcome === 'timeout' ? (
            <Timer size={13} />
          ) : (
            <X size={13} />
          )}{' '}
          {label}
        </span>
      )}
    </div>
  );
}

export function GamePage() {
  const settings = useSettings();
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const nav = useNavigate();
  const reduce = useReducedMotion();
  const [content, setContent] = useState<GameContent>('melange');
  const [mode, setMode] = useState<GameMode>('def-terme');
  const [trainLength, setTrainLength] = useState(settings.gameLength);
  /** Partie en cours : examen du jour (points) ou entraînement libre. */
  const [kind, setKind] = useState<'examen' | 'entrainement'>('entrainement');
  const examMode: ExamMode = settings.examMode ?? 'melange';
  const examDone = settings.examDay === todayKey();
  const todayExam = useLiveQuery(
    async () =>
      (await db.gameSessions.where('date').aboveOrEqual(startOfToday()).toArray()).find(
        (g) => g.kind === 'examen',
      ),
    [],
  );
  const untilMidnight = useUntilMidnight();
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [halo, setHalo] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(0);
  const [finished, setFinished] = useState(false);
  const startedAt = useRef(performance.now());
  const shake = useAnimationControls();
  const limitMs = settings.gameTimer * 1000;

  const available = useMemo(
    () => (cards ? buildGame(cards, content, mode, 999).length : 0),
    [cards, content, mode],
  );
  const examAvailable = useMemo(
    () => (cards ? buildGame(cards, 'melange', examMode, 999).length : 0),
    [cards, examMode],
  );

  const start = (k: 'examen' | 'entrainement' = kind) => {
    if (!cards) return;
    setKind(k);
    setQuestions(
      k === 'examen'
        ? buildGame(cards, 'melange', examMode, settings.gameLength)
        : buildGame(cards, content, mode, trainLength),
    );
    setIdx(0);
    setAnswers([]);
    setScore(0);
    setStreak(0);
    setBest(0);
    setFlipped(false);
    setFinished(false);
    startedAt.current = performance.now();
    if (k === 'examen') void updateSettings({ examDay: todayKey() });
  };

  const startExam = async () => {
    if (
      !(await confirmDialog({
        title: 'Commencer l’examen du jour ?',
        message: `${plural(Math.min(settings.gameLength, examAvailable), 'question')} · ${EXAM_MODE_LABEL[examMode]}. Un seul essai par jour : si tu quittes en route, l’examen compte avec tes réponses.`,
        confirmLabel: 'C’est parti',
      }))
    )
      return;
    start('examen');
  };

  const q = questions?.[idx];
  const current = answers[idx];
  const answered = !!current;

  const resolve = useCallback(
    async (opt: string | null) => {
      if (!q || answers[idx]) return;
      const outcome: Outcome = opt === null ? 'timeout' : opt === q.answer ? 'win' : 'lose';
      const correct = outcome === 'win';
      const newStreak = correct ? streak + 1 : 0;
      const pts =
        kind === 'examen'
          ? computePoints(correct, performance.now() - startedAt.current, newStreak, limitMs)
          : 0;
      setAnswers((a) => {
        const n = a.slice();
        n[idx] = { q, chosen: opt, outcome, points: pts };
        return n;
      });
      setStreak(newStreak);
      setBest((b) => Math.max(b, newStreak));
      setScore((s) => s + pts);
      setFlipped(true);
      setHalo(true);
      setTimeout(() => setHalo(false), 2000);
      if (correct) {
        haptic([8, 40, 12]);
        tone('ok');
      } else {
        haptic([30, 40, 30]);
        tone('ko');
        if (!reduce) shake.start({ x: [0, -8, 8, -5, 5, 0], transition: { duration: 0.4 } });
      }
      // Le jeu nourrit la répétition espacée et compte les parties pour renouveler les pièges.
      const c = await db.cards.get(q.card.id);
      if (c) {
        const updated: Card = {
          ...c,
          srs: schedule(c.srs, correct ? 4 : 0),
          stats: {
            seen: c.stats.seen + 1,
            correct: c.stats.correct + (correct ? 1 : 0),
            wrong: c.stats.wrong + (correct ? 0 : 1),
          },
          kitPlays: (c.kitPlays ?? 0) + 1,
          updatedAt: Date.now(),
        };
        await db.cards.put(updated);
      }
      await bumpDaily('reviewed');
      if (pts) await bumpDaily('points', pts);
    },
    [q, answers, idx, streak, limitMs, reduce, shake, kind],
  );

  const left = useCountdown(!!q && !answered && !finished, limitMs, idx, () => resolve(null));

  /** Termine la partie et l'enregistre (questions sans réponse comptées comme ratées). */
  const finish = useCallback(async () => {
    if (!questions) return;
    setFinished(true);
    const correct = answers.filter((a) => a?.outcome === 'win').length;
    await db.gameSessions.add({
      id: uid(),
      date: Date.now(),
      mode: kind === 'examen' ? (examMode === 'melange' ? questions[0].mode : examMode) : mode,
      content: kind === 'examen' ? 'melange' : content,
      score,
      correct,
      total: questions.length,
      bestStreak: best,
      kind,
    });
  }, [questions, answers, kind, examMode, mode, content, score, best]);

  const quit = async () => {
    if (kind === 'examen' && !finished) {
      if (
        !(await confirmDialog({
          title: 'Arrêter l’examen ?',
          message:
            'Il comptera avec tes réponses actuelles : les questions restantes seront ratées.',
          confirmLabel: 'Arrêter',
          danger: true,
        }))
      )
        return;
      await finish();
      return;
    }
    setQuestions(null);
  };

  const next = useCallback(async () => {
    if (!questions || !answers[idx]) return;
    setFlipped(false);
    setHalo(false);
    if (idx + 1 >= questions.length) {
      await finish();
      return;
    }
    setIdx(idx + 1);
    startedAt.current = performance.now();
  }, [questions, answers, idx, finish]);

  useEffect(() => {
    if (!q || finished) return;
    const onKey = (e: KeyboardEvent) => {
      if (answered) {
        if (e.key === 'Enter' || e.key === 'ArrowRight') {
          e.preventDefault();
          next();
        } else if (e.key === ' ') {
          e.preventDefault();
          setFlipped((f) => !f);
        }
        return;
      }
      const i = ['1', '2', '3', '4'].indexOf(e.key);
      if (i >= 0 && q.options[i]) resolve(q.options[i]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [q, answered, finished, resolve, next]);

  if (cards && cards.filter((c) => c.definition).length < 4)
    return (
      <EmptyState
        icon={<Gamepad2 size={28} />}
        title="Encore un peu de patience"
        text="Il faut au moins 4 cartes complètes dans ta collection pour lancer une partie."
        action={
          <Link className="btn-primary" to="/generer">
            Générer des cartes
          </Link>
        }
      />
    );

  // Résultats
  if (finished && questions) {
    const good = answers.filter((a) => a?.outcome === 'win').length;
    const total = questions.length;
    const rate = total ? Math.round((good / total) * 100) : 0;
    const missed = questions
      .map((x, i) => ({ q: x, a: answers[i] }))
      .filter((m) => m.a?.outcome !== 'win');
    const exam = kind === 'examen';
    const headline =
      rate === 100
        ? 'Parfait ! Pas une seule erreur.'
        : rate >= 80
          ? 'Bravo, examen réussi !'
          : rate >= 50
            ? 'Pas mal, continue comme ça.'
            : 'On révise et on revient demain.';
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-lg py-6 text-center"
      >
        <Confetti fire={exam && rate >= 80} />
        <div
          className={`mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl ${rate === 100 && exam ? 'bg-[#f2c14e]/20 text-[#b8860b]' : 'bg-accent-soft text-accent'}`}
        >
          {rate === 100 ? <Sparkles size={28} /> : <Trophy size={28} />}
        </div>
        <div className="text-[13px] font-medium uppercase tracking-[0.1em] text-muted">
          {exam ? 'Examen du jour' : 'Entraînement'}
        </div>
        <div className="term-font mt-1 text-[56px] font-medium leading-none tabular-nums text-accent">
          {rate} %
        </div>
        <p className="mt-3 text-[16px] font-medium">
          {exam ? headline : `${good} bonnes réponses sur ${total}`}
        </p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          <div className="card-surface p-4">
            <div className="text-[22px] font-semibold tabular-nums">
              {good}/{total}
            </div>
            <div className="text-[13px] text-muted">bonnes réponses</div>
          </div>
          <div className="card-surface p-4">
            <div className="text-[22px] font-semibold tabular-nums">{best}</div>
            <div className="text-[13px] text-muted">meilleure série</div>
          </div>
          <div className="card-surface p-4">
            <div className="text-[22px] font-semibold tabular-nums">{exam ? `+${score}` : '—'}</div>
            <div className="text-[13px] text-muted">{exam ? 'points' : 'sans points'}</div>
          </div>
        </div>
        {exam && (
          <div className="mt-5 flex justify-center">
            <ShareButtons
              label="Partager mon résultat"
              make={(format) =>
                renderResultImage({ rate, good, total, points: score, streak: best }, format)
              }
              fileName={`Rhetor-I-examen-${todayKey()}`}
            />
          </div>
        )}
        {missed.length > 0 && (
          <div className="mt-6 text-left">
            <h2 className="mb-2 text-[15px] font-semibold">À retravailler</h2>
            <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-surface shadow-soft">
              {missed.map(({ q: mq, a }, i) => (
                <MissedRow
                  key={i}
                  card={mq.card}
                  answered={!!a}
                  timeout={a?.outcome === 'timeout'}
                />
              ))}
            </ul>
          </div>
        )}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {missed.length > 0 && (
            <button
              className="btn-soft"
              onClick={() =>
                nav(`/reviser?ids=${[...new Set(missed.map((m) => m.q.card.id))].join(',')}`)
              }
            >
              <BookOpen size={17} /> Réviser les ratées
            </button>
          )}
          <button
            className="btn-ghost"
            onClick={() => {
              setQuestions(null);
              window.scrollTo({ top: 0 });
            }}
          >
            {exam ? 'Terminer' : 'Changer de mode'}
          </button>
          {!exam && (
            <button className="btn-primary" onClick={() => start('entrainement')}>
              Rejouer
            </button>
          )}
        </div>
      </motion.div>
    );
  }

  // Partie en cours
  if (questions && q) {
    const remaining = questions.slice(idx).map((x, i) => ({ q: x, k: `${idx + i}` }));
    const outcome = current?.outcome;
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center">
        <div className="mb-2 flex w-full items-center gap-3">
          <button
            className="btn-icon -ml-2"
            onClick={quit}
            aria-label={kind === 'examen' ? 'Arrêter l’examen' : 'Quitter la partie'}
          >
            <X size={20} />
          </button>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] ${kind === 'examen' ? 'bg-accent text-accent-ink' : 'bg-ink/[0.06] text-muted'}`}
          >
            {kind === 'examen' ? 'Examen' : 'Entraînement'}
          </span>
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-ink/10">
            <motion.div
              className="h-full rounded-full bg-accent"
              animate={{ width: `${((idx + (answered ? 1 : 0)) / questions.length) * 100}%` }}
              transition={spring}
            />
          </div>
          <div className="flex items-center gap-1 text-[14px] font-semibold tabular-nums">
            {streak > 1 && (
              <span className="mr-2 inline-flex items-center gap-0.5 text-accent">
                <Flame size={15} /> {streak}
              </span>
            )}
            {kind === 'examen' && score}
          </div>
        </div>

        <motion.div animate={shake} className="relative w-full">
          <CardStack
            items={remaining}
            getKey={(x) => x.k}
            canSwipe={answered}
            onSwipe={() => next()}
            render={(x, isTop) => {
              const a = isTop ? current : undefined;
              const ring =
                isTop && halo && a
                  ? a.outcome === 'win'
                    ? 'ring-2 ring-success/45'
                    : 'ring-2 ring-danger/40'
                  : 'ring-0 ring-transparent';
              return (
                <div
                  className={`relative h-full w-full rounded-[28px] transition-[box-shadow] duration-700 ${ring}`}
                >
                  <Card3D
                    card={x.q.card}
                    flipped={isTop && flipped}
                    onFlip={setFlipped}
                    interactive={isTop && answered}
                    tilt={isTop && !answered}
                    front={<QuestionFront q={x.q} />}
                    back={<AnswerBack q={x.q} a={a} />}
                    label={
                      x.q.mode === 'terme-def'
                        ? `Mot : ${x.q.prompt}`
                        : x.q.mode === 'def-terme'
                          ? `Sens : ${x.q.prompt}`
                          : `Phrase : ${x.q.blank?.before} … ${x.q.blank?.after}`
                    }
                  />
                  {isTop && !answered && <TimerRing left={left} limit={limitMs} />}
                </div>
              );
            }}
          />
        </motion.div>

        <div className="sr-only" aria-live="assertive">
          {outcome === 'win' &&
            (current.points ? `Bonne réponse, plus ${current.points} points.` : 'Bonne réponse.')}
          {outcome === 'lose' && `Mauvaise réponse. La bonne réponse était : ${q.answer}.`}
          {outcome === 'timeout' && `Temps écoulé. La bonne réponse était : ${q.answer}.`}
        </div>

        <div
          className={`mt-7 grid w-full gap-2.5 ${q.mode === 'terme-def' ? 'grid-cols-1' : 'grid-cols-2'}`}
          role="group"
          aria-label="Choix de réponse"
        >
          {q.options.map((opt, i) => {
            const state = !answered
              ? 'idle'
              : opt === q.answer
                ? 'right'
                : opt === current.chosen
                  ? 'wrong'
                  : 'dim';
            return (
              <motion.button
                key={`${idx}-${i}`}
                whileTap={!answered ? { scale: 0.97 } : undefined}
                onClick={() => resolve(opt)}
                disabled={answered}
                className={`relative flex min-h-[56px] items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors duration-300 ${
                  state === 'right'
                    ? 'bg-success/[0.08] text-ink ring-1 ring-success/35'
                    : state === 'wrong'
                      ? 'bg-danger/[0.07] text-ink ring-1 ring-danger/30'
                      : state === 'dim'
                        ? 'bg-surface opacity-45'
                        : 'bg-surface shadow-soft hover:shadow-float'
                } ${q.mode === 'terme-def' ? 'text-[14.5px] leading-snug' : 'term-font text-[17px]'}`}
              >
                <span className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-ink/5 font-sans text-[12px] text-muted lg:flex">
                  {i + 1}
                </span>
                <span className="flex-1">{opt}</span>
                {state === 'right' && <Check size={17} className="shrink-0 text-success/80" />}
                {state === 'wrong' && <X size={17} className="shrink-0 text-danger/80" />}
              </motion.button>
            );
          })}
        </div>

        <div className="mt-4 flex h-12 w-full items-center justify-between">
          {answered ? (
            <>
              <span className="text-[13px] text-muted">
                Glisse la carte pour continuer · touche-la pour la retourner
              </span>
              <button className="btn-ghost min-h-[40px] px-3 text-[14px]" onClick={next} autoFocus>
                {idx + 1 >= questions.length ? 'Résultat' : 'Suivante'} <ChevronRight size={16} />
              </button>
            </>
          ) : (
            <span className="w-full text-center text-[13px] text-muted">
              {idx + 1} / {questions.length}
            </span>
          )}
        </div>
      </div>
    );
  }

  // Accueil du jeu : examen du jour + entraînement libre
  const examRate = todayExam?.total
    ? Math.round((todayExam.correct / todayExam.total) * 100)
    : null;
  return (
    <div>
      <header className="mb-6">
        <h1 className="section-title">Jouer</h1>
        <p className="mt-1 text-[15px] text-muted">
          Un examen par jour pour gagner des points, et l’entraînement autant que tu veux. Tout
          marche hors ligne.
        </p>
      </header>
      <div className="max-w-2xl space-y-8">
        <ContestCard />
        <section
          className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-float"
          style={{
            background:
              'linear-gradient(135deg, rgb(var(--accent)) 0%, rgb(var(--accent) / 0.78) 100%)',
          }}
          aria-label="Examen du jour"
        >
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
          <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/80">
            <GraduationCap size={16} /> Examen du jour
          </div>
          {examDone ? (
            <>
              <p className="mt-3 text-[22px] font-semibold leading-snug">
                {examRate !== null
                  ? `Fait : ${examRate} % de réussite`
                  : 'Examen commencé aujourd’hui'}
              </p>
              <p className="mt-1 text-[14px] text-white/85">
                {todayExam ? `+${todayExam.score} points · ` : ''}
                Prochain examen dans {untilMidnight}
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 text-[22px] font-semibold leading-snug">
                {plural(Math.min(settings.gameLength, examAvailable), 'question')} ·{' '}
                {EXAM_MODE_LABEL[examMode]}
              </p>
              <p className="mt-1 text-[14px] text-white/85">
                Un seul essai, chronométré. Rapidité et séries rapportent des bonus.
              </p>
              <button
                className="btn mt-5 bg-white px-6 text-accent shadow-soft"
                onClick={startExam}
                disabled={examAvailable < 1}
              >
                Commencer l’examen
              </button>
            </>
          )}
          <Link
            to="/parametres#jeu"
            className="mt-4 block text-[12.5px] text-white/75 underline-offset-2 hover:underline"
          >
            Régler le mode et la durée de l’examen
          </Link>
        </section>

        <Link
          to="/utilise-le"
          className="card-surface flex items-center gap-4 p-5 transition hover:shadow-float active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <PenTool size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[16px] font-semibold">Utilise-le</span>
            <span className="block text-[13.5px] text-muted">
              Glisse une de tes phrases dans un passage de discours : l’IA le corrige et te propose
              mieux.
            </span>
          </span>
          <ChevronRight size={18} className="text-muted" />
        </Link>

        <Link
          to="/oral"
          className="card-surface flex items-center gap-4 p-5 transition hover:shadow-float active:scale-[0.99]"
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Mic size={22} />
          </span>
          <span className="flex-1">
            <span className="block text-[16px] font-semibold">Exercices oraux</span>
            <span className="block text-[13.5px] text-muted">
              2 minutes pour parler : un mot dans 5 phrases, ou un discours avec des mots imposés.
              L’IA t’écoute et te note.
            </span>
          </span>
          <ChevronRight size={18} className="text-muted" />
        </Link>

        <section className="space-y-6" aria-label="Entraînement libre">
          <div>
            <h2 className="text-[18px] font-semibold">Entraînement libre</h2>
            <p className="text-[14px] text-muted">Sans points ni limite : juste pour progresser.</p>
          </div>
          <div>
            <span className="label">Contenu</span>
            <Segmented label="Contenu" value={content} onChange={setContent} options={CONTENTS} />
          </div>
          <div>
            <span className="label">Mode</span>
            <div className="grid gap-3 sm:grid-cols-3">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  aria-pressed={mode === m.id}
                  className={`rounded-3xl p-4 text-left transition active:scale-[0.98] ${mode === m.id ? 'bg-accent-soft ring-2 ring-accent/40' : 'bg-surface shadow-soft'}`}
                >
                  <div className="text-[15px] font-semibold">{m.title}</div>
                  <div className="mt-1 text-[13px] leading-snug text-muted">{m.text}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label flex justify-between" htmlFor="len">
              Nombre de questions <span className="font-semibold text-ink">{trainLength}</span>
            </label>
            <input
              id="len"
              type="range"
              min={5}
              max={30}
              step={5}
              value={trainLength}
              onChange={(e) => setTrainLength(Number(e.target.value))}
              className="w-full accent-[rgb(var(--accent))]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Timer size={14} /> {settings.gameTimer} s par carte ·{' '}
              <Link to="/parametres#jeu" className="text-accent">
                régler
              </Link>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Zap size={14} /> {plural(available, 'question disponible', 'questions disponibles')}
            </span>
          </div>
          <button
            className="btn-soft w-full sm:w-auto sm:px-10"
            onClick={() => start('entrainement')}
            disabled={available === 0}
          >
            S’entraîner
          </button>
          {available === 0 && (
            <p className="text-[14px] text-muted">
              Aucune carte jouable pour ce contenu et ce mode.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

/** Mot raté dans les résultats (appui long : Favori, Partager, Utilise-le, Modifier). */
function MissedRow({
  card,
  answered,
  timeout,
}: {
  card: Card;
  answered: boolean;
  timeout: boolean;
}) {
  const openMenu = useCardMenu((m) => m.open);
  const { swallowClick: _s, ...press } = useLongPress((x, y) =>
    openMenu({ card, savedId: card.id }, x, y),
  );
  void _s;
  return (
    <li {...press} className="select-none px-5 py-3">
      <div className="flex items-center gap-2">
        <span className="term-font text-[17px] text-term">{card.term}</span>
        {!answered && <span className="text-[11px] text-muted">sans réponse</span>}
        {timeout && <span className="text-[11px] text-muted">temps écoulé</span>}
      </div>
      <div className="text-[14px] text-muted">{card.definition}</div>
    </li>
  );
}

const EXAM_MODE_LABEL: Record<ExamMode, string> = {
  melange: 'modes mélangés',
  'def-terme': 'Sens → phrase',
  'terme-def': 'Phrase → sens',
  trou: 'Phrase à trou',
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** « 7 h 12 min » jusqu'à minuit, mis à jour chaque minute. */
function useUntilMidnight() {
  const calc = () => {
    const ms = startOfToday() + 86_400_000 - Date.now();
    const h = Math.floor(ms / 3_600_000);
    const m = Math.ceil((ms % 3_600_000) / 60_000);
    return h ? `${h} h ${String(m === 60 ? 59 : m).padStart(2, '0')} min` : `${m} min`;
  };
  const [v, setV] = useState(calc);
  useEffect(() => {
    const t = setInterval(() => setV(calc()), 30_000);
    return () => clearInterval(t);
  }, []);
  return v;
}
