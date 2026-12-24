import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Award,
  Check,
  ChevronLeft,
  Clock,
  Flag,
  Flame,
  Globe2,
  Medal,
  Pencil,
  RefreshCw,
  Trophy,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnline, useReducedMotion } from '@/app/hooks';
import { Confetti } from '@/components/Confetti';
import { Segmented } from '@/components/Segmented';
import { WaitBar } from '@/components/WaitBar';
import { haptic, tone } from '@/lib/haptics';
import { toast } from '@/app/toastStore';
import { requirePremium } from '@/features/premium/premium';
import {
  contestApi,
  ContestError,
  PERIOD_LABEL,
  pts,
  readLocal,
  recordContestLocally,
  SCOPE_LABEL,
  THIS_APP,
  untilNextDay,
  writeLocal,
  type Board,
  type Me,
  type Period,
  type Profile,
  type Question,
  type Reveal,
  type ReviewItem,
  type Scope,
  type Summary,
  type Title,
} from './contest';
import { Badge, MEDAL, Podium } from './Podium';
import { ShareButtons } from '@/features/share/ShareButtons';
import { renderContestImage } from '@/features/share/images';
import { NameSheet } from './NameSheet';

type Tab = 'examen' | 'classement' | 'palmares';
const errText = (e: unknown) =>
  e instanceof ContestError ? e.message : 'Le concours est indisponible pour le moment.';

export function ContestPage() {
  const online = useOnline();
  const [tab, setTab] = useState<Tab>('examen');
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [afterName, setAfterName] = useState<(() => void) | null>(null);
  const [running, setRunning] = useState(false);

  const loadMe = useCallback(async () => {
    setError(null);
    try {
      const m = await contestApi.me();
      setMe(m);
      if (m.player) writeLocal({ name: m.player.name });
      const t = m.today[THIS_APP];
      if (t?.done) writeLocal({ done: true, score: t.score });
    } catch (e) {
      setError(errText(e));
    }
  }, []);

  useEffect(() => {
    if (online) void loadMe();
  }, [online, loadMe]);

  /** Avant le tout premier concours, on demande le nom à afficher. */
  const withName = (then: () => void) => {
    if (me?.player) then();
    else {
      setAfterName(() => then);
      setNameOpen(true);
    }
  };

  if (running && me)
    return (
      <ExamRun
        me={me}
        onExit={() => {
          setRunning(false);
          void loadMe();
        }}
      />
    );

  return (
    <div className="mx-auto max-w-2xl">
      <header className="mb-5">
        <Link
          to="/jouer"
          className="mb-3 inline-flex items-center gap-1 text-[14px] text-muted hover:text-ink"
        >
          <ChevronLeft size={16} /> Jouer
        </Link>
        <h1 className="section-title flex items-center gap-2">
          <Globe2 size={26} className="text-accent" /> Concours mondial
        </h1>
        <p className="mt-1 text-[15px] text-muted">
          Chaque jour, le même examen pour tout le monde. Classement à minuit, heure du Bénin.
        </p>
      </header>

      <Segmented<Tab>
        label="Section du concours"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'examen', label: 'Examen' },
          { value: 'classement', label: 'Classement' },
          { value: 'palmares', label: 'Palmarès' },
        ]}
      />

      <div className="mt-6">
        {!online ? (
          <Notice
            icon={<WifiOff size={22} />}
            text="Le concours se joue en ligne. Reviens dès que tu as du réseau."
          />
        ) : error ? (
          <Notice
            icon={<X size={22} />}
            text={error}
            action={
              <button className="btn-soft mt-4" onClick={() => void loadMe()}>
                <RefreshCw size={16} /> Réessayer
              </button>
            }
          />
        ) : !me ? (
          <WaitBar active expected={4} label="Connexion au concours…" />
        ) : tab === 'examen' ? (
          <ExamHome
            me={me}
            onStart={() =>
              withName(() => {
                const used = !me.premium && me.freeUsed?.[THIS_APP];
                if (used && !requirePremium('Participer au concours tous les jours')) return;
                setRunning(true);
              })
            }
            onBoard={() => setTab('classement')}
          />
        ) : tab === 'classement' ? (
          <Leaderboard />
        ) : (
          <Palmares me={me} onRename={() => setNameOpen(true)} />
        )}
      </div>

      <NameSheet
        open={nameOpen}
        current={me?.player?.name}
        suggested={me?.suggestedName ?? ''}
        onClose={() => {
          setNameOpen(false);
          setAfterName(null);
        }}
        onSaved={(name) => {
          setMe((m) => (m ? { ...m, player: { name } } : m));
          writeLocal({ name });
          setNameOpen(false);
          const go = afterName;
          setAfterName(null);
          go?.();
        }}
      />
    </div>
  );
}

function Notice({
  icon,
  text,
  action,
}: {
  icon: React.ReactNode;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card-surface flex flex-col items-center p-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        {icon}
      </span>
      <p className="mt-3 text-[15px] text-muted">{text}</p>
      {action}
    </div>
  );
}

// ─── Accueil de l'examen ────────────────────────────────────────────────────

function ExamHome({ me, onStart, onBoard }: { me: Me; onStart: () => void; onBoard: () => void }) {
  const [status, setStatus] = useState<'ready' | 'preparing' | null>(null);
  const [attempt, setAttempt] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showReview, setShowReview] = useState(false);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const r = await contestApi.exam();
        if (stop) return;
        setStatus(r.status);
        setAttempt(r.attempt);
        if (r.attempt?.done) writeLocal({ done: true, score: r.attempt.score });
        if (r.status === 'preparing') timer = setTimeout(() => void poll(), 4000);
      } catch (e) {
        if (!stop) setError(errText(e));
      }
    };
    void poll();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const r = me.rules;
  return (
    <div className="space-y-5">
      <section
        className="relative overflow-hidden rounded-[28px] p-6 text-white shadow-float"
        style={{
          background:
            'radial-gradient(120% 140% at 100% 0%, rgb(var(--accent) / 0.95) 0%, rgb(var(--accent) / 0.75) 45%, #1d1b2e 100%)',
        }}
        aria-label="Examen du jour"
      >
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-white/5" />
        <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.12em] text-white/80">
          <Trophy size={16} /> {SCOPE_LABEL[THIS_APP]} · examen du {frDay(me.day)}
        </div>

        {error ? (
          <p className="mt-3 text-[16px]">{error}</p>
        ) : status === null ? (
          <p className="mt-3 text-[16px] text-white/85">Un instant…</p>
        ) : attempt?.done ? (
          <>
            <p className="mt-3 text-[30px] font-semibold leading-tight tabular-nums">
              {pts(attempt.score)} points
            </p>
            <p className="mt-1 text-[14.5px] text-white/85">
              {attempt.correct} bonnes réponses sur {attempt.total} · prochain examen dans{' '}
              {untilNextDay()}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <button className="btn bg-white px-5 text-accent shadow-soft" onClick={onBoard}>
                Voir le classement
              </button>
              <ShareButtons
                className="btn bg-white/15 px-5 text-white"
                fileName="rhetor-concours"
                title="Partager mon résultat"
                make={(f) =>
                  renderContestImage(
                    {
                      score: attempt.score,
                      correct: attempt.correct,
                      total: attempt.total,
                      rank: readLocal()?.rank ?? null,
                      participants: 0,
                    },
                    f,
                  )
                }
              />
              {attempt.review && (
                <button
                  className="btn bg-white/15 px-5 text-white"
                  onClick={() => setShowReview((v) => !v)}
                >
                  {showReview ? 'Masquer la correction' : 'Voir la correction'}
                </button>
              )}
            </div>
          </>
        ) : !attempt && !me.premium && me.freeUsed?.[THIS_APP] ? (
          <>
            <p className="mt-3 text-[22px] font-semibold leading-snug">
              Ton examen gratuit de la semaine est fait
            </p>
            <p className="mt-1 text-[14.5px] text-white/85">
              Joué le {frDay(me.freeUsed[THIS_APP]!)}. Prochain examen gratuit lundi
              {me.nextWeekInMs > 86_400_000
                ? `, dans ${Math.ceil(me.nextWeekInMs / 86_400_000)} jours`
                : ''}
              . Avec un compte activé, tu joues tous les jours.
            </p>
            <button
              className="btn mt-5 bg-white px-6 text-[16px] text-accent shadow-soft"
              onClick={() => requirePremium('Participer au concours tous les jours')}
            >
              Jouer tous les jours
            </button>
          </>
        ) : status === 'preparing' ? (
          <>
            <p className="mt-3 text-[20px] font-semibold">L’examen du jour se prépare…</p>
            <div className="mt-4 rounded-2xl bg-white/15 p-3">
              <WaitBar active expected={25} label="Préparation des questions" />
            </div>
          </>
        ) : (
          <>
            <p className="mt-3 text-[24px] font-semibold leading-snug">
              {r.count} questions · {r.timeMs / 1000} secondes chacune
            </p>
            <ul className="mt-3 space-y-1.5 text-[14.5px] text-white/90">
              <li>• Le même examen pour tous les joueurs du monde.</li>
              <li>
                • {r.basePoints} points par bonne réponse, jusqu’à +{r.speedPoints} si tu es rapide.
              </li>
              <li>
                •{' '}
                {me.premium
                  ? 'Un seul essai par jour : installe-toi au calme.'
                  : 'Version gratuite : un examen par semaine. Installe-toi au calme.'}
              </li>
            </ul>
            <button
              className="btn mt-5 bg-white px-6 text-[16px] text-accent shadow-soft"
              onClick={onStart}
            >
              {attempt ? 'Reprendre l’examen' : 'Commencer l’examen'}
            </button>
          </>
        )}
      </section>

      {showReview && attempt?.review && <ReviewList items={attempt.review} />}

      <MiniBoard />
    </div>
  );
}

function frDay(day: string): string {
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
  });
}

function ReviewList({ items }: { items: ReviewItem[] }) {
  const [reporting, setReporting] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [sent, setSent] = useState<Set<number>>(new Set());
  const send = async (i: number) => {
    try {
      await contestApi.report(i, note);
      setSent((s) => new Set(s).add(i));
      setReporting(null);
      setNote('');
      toast('Merci : l’équipe va vérifier cette question.', { tone: 'succes' });
    } catch (e) {
      toast(errText(e));
    }
  };
  return (
    <section className="space-y-3" aria-label="Correction">
      {items.map((it, i) => {
        const ok = it.chosen === it.answer;
        return (
          <div key={i} className="card-surface p-4">
            <div className="flex items-start gap-3">
              <span
                className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white ${ok ? 'bg-success' : 'bg-danger'}`}
              >
                {ok ? <Check size={14} /> : <X size={14} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">
                  {i + 1}. {it.q}
                </p>
                <p className="mt-1.5 text-[14px]">
                  <span className="text-muted">Réponse : </span>
                  <span className="font-semibold text-success">{it.choices[it.answer]}</span>
                </p>
                {!ok && (
                  <p className="text-[14px] text-muted">
                    Ton choix : {it.chosen === null ? 'temps écoulé' : it.choices[it.chosen]}
                  </p>
                )}
                {it.why && <p className="mt-1.5 text-[13.5px] text-muted">{it.why}</p>}
                {it.canceled && (
                  <p className="mt-1.5 text-[13px] font-semibold text-muted">
                    Question annulée par l’équipe : elle ne compte pour personne.
                  </p>
                )}
                {!it.canceled &&
                  (sent.has(i) ? (
                    <p className="mt-2 text-[12.5px] text-muted">Signalement envoyé.</p>
                  ) : reporting === i ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        className="input min-h-[64px] w-full text-[14px]"
                        value={note}
                        maxLength={500}
                        placeholder="Qu’est-ce qui ne va pas ? (facultatif)"
                        onChange={(e) => setNote(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <button
                          className="btn-soft px-3 text-[13px]"
                          onClick={() => setReporting(null)}
                        >
                          Annuler
                        </button>
                        <button
                          className="btn-primary px-3 text-[13px]"
                          onClick={() => void send(i)}
                        >
                          Envoyer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className="mt-2 inline-flex items-center gap-1 text-[12.5px] text-muted underline-offset-2 hover:underline"
                      onClick={() => setReporting(i)}
                    >
                      <Flag size={12} /> Signaler cette question
                    </button>
                  ))}
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** Aperçu du podium du jour sous l'examen. */
function MiniBoard() {
  const [board, setBoard] = useState<Board | null>(null);
  useEffect(() => {
    contestApi
      .board(THIS_APP, 'day')
      .then(setBoard)
      .catch(() => setBoard(null));
  }, []);
  if (!board?.top.length) return null;
  return (
    <section className="card-surface p-5" aria-label="Podium du jour">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[17px] font-semibold">Podium du jour</h2>
        <span className="text-[13px] text-muted">{board.participants} participants</span>
      </div>
      <Podium rows={board.top.slice(0, 3)} />
    </section>
  );
}

// ─── Déroulé de l'examen ────────────────────────────────────────────────────

function ExamRun({ me, onExit }: { me: Me; onExit: () => void }) {
  const reduce = useReducedMotion();
  const [q, setQ] = useState<Question | null>(null);
  const [visibleAt, setVisibleAt] = useState(0);
  const [deadline, setDeadline] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [reveal, setReveal] = useState<(Reveal & { chosen: number | null }) | null>(null);
  const [score, setScore] = useState(0);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{
    summary: Summary;
    rank: number | null;
    participants: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pending = useRef<{ q: Question; startsInMs: number; leftMs: number } | null>(null);
  const total = me.rules.count;

  const show = useCallback((question: Question, startsInMs: number, leftMs: number) => {
    const at = Date.now() + startsInMs;
    setQ(question);
    setVisibleAt(at);
    setDeadline(at + leftMs);
  }, []);

  const begin = useCallback(async () => {
    setError(null);
    try {
      const s = await contestApi.start();
      if (s.finished) {
        setResult({ summary: s.finished, rank: null, participants: 0 });
        writeLocal({ done: true, score: s.finished.score });
        void recordContestLocally(s.finished);
        return;
      }
      if (s.question) {
        setReveal(null);
        setScore(s.score ?? 0);
        show(s.question, s.startsInMs ?? 0, s.leftMs ?? me.rules.timeMs);
      }
    } catch (e) {
      if (e instanceof ContestError && e.data.needPremium)
        requirePremium('Participer au concours tous les jours');
      setError(errText(e));
    }
  }, [show, me.rules.timeMs]);

  useEffect(() => {
    void begin();
  }, [begin]);

  // Horloge (10 images par seconde suffisent pour une barre de temps fluide).
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(t);
  }, []);

  const answer = useCallback(
    async (choice: number | null) => {
      if (!q || reveal || sending) return;
      setSending(true);
      haptic(choice === null ? [20, 40, 20] : 8);
      try {
        const s = await contestApi.answer(q.index, choice);
        if (s.late && !s.finished) {
          await begin();
          return;
        }
        if (s.reveal) {
          setReveal({ ...s.reveal, chosen: choice });
          setScore(s.score ?? score);
          tone(s.reveal.correct ? 'ok' : 'ko');
          haptic(s.reveal.correct ? 12 : [30, 50, 30]);
        }
        if (s.finished) {
          const fin = s.finished;
          writeLocal({ done: true, score: fin.score, rank: s.rank ?? null });
          void recordContestLocally(fin);
          setTimeout(
            () =>
              setResult({
                summary: fin,
                rank: s.rank ?? null,
                participants: s.participants ?? 0,
              }),
            s.reveal ? 1800 : 0,
          );
        } else if (s.next) {
          pending.current = {
            q: s.next,
            startsInMs: s.startsInMs ?? 1600,
            leftMs: s.leftMs ?? me.rules.timeMs,
          };
        }
      } catch (e) {
        setError(errText(e));
      } finally {
        setSending(false);
      }
    },
    [q, reveal, sending, begin, score, me.rules.timeMs],
  );

  // Passage à la question suivante après la correction.
  useEffect(() => {
    if (!reveal || !pending.current) return;
    const p = pending.current;
    const t = setTimeout(() => {
      pending.current = null;
      setReveal(null);
      show(p.q, 0, p.leftMs);
    }, p.startsInMs);
    return () => clearTimeout(t);
  }, [reveal, show]);

  // Temps écoulé : la question est envoyée sans réponse.
  const left = Math.max(0, deadline - Math.max(now, visibleAt));
  const waiting = now < visibleAt;
  useEffect(() => {
    if (q && !reveal && !sending && !waiting && deadline && now >= deadline) void answer(null);
  }, [q, reveal, sending, waiting, deadline, now, answer]);

  // Raccourcis clavier 1 à 4.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = ['1', '2', '3', '4'].indexOf(e.key);
      if (i >= 0 && !waiting) void answer(i);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [answer, waiting]);

  if (result) return <ExamResult {...result} onExit={onExit} />;

  if (error)
    return (
      <div className="mx-auto max-w-lg py-10">
        <Notice
          icon={<X size={22} />}
          text={error}
          action={
            <div className="mt-4 flex gap-2">
              <button className="btn-soft" onClick={onExit}>
                Retour
              </button>
              <button className="btn-primary" onClick={() => void begin()}>
                Réessayer
              </button>
            </div>
          }
        />
      </div>
    );

  if (!q)
    return (
      <div className="mx-auto max-w-lg py-10">
        <WaitBar active expected={3} label="Ouverture de l’examen…" />
      </div>
    );

  const ratio = left / me.rules.timeMs;
  const urgent = left <= 5000 && !reveal;
  return (
    <div className="mx-auto max-w-xl py-2">
      <div className="mb-4 flex items-center justify-between text-[14px]">
        <span className="font-semibold">
          Question {q.index + 1}
          <span className="text-muted"> / {total}</span>
        </span>
        <span className="flex items-center gap-1.5 font-semibold tabular-nums text-accent">
          <Trophy size={15} /> {pts(score)} pts
        </span>
      </div>

      <div className="mb-1 flex gap-1" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full ${i < q.index || (i === q.index && reveal) ? 'bg-accent' : i === q.index ? 'bg-accent/40' : 'bg-ink/10'}`}
          />
        ))}
      </div>

      <div className="relative mt-4 h-2 overflow-hidden rounded-full bg-ink/10" role="timer">
        <motion.div
          className={`h-full rounded-full ${urgent ? 'bg-danger' : 'bg-accent'}`}
          style={{ width: `${(reveal ? 0 : waiting ? 1 : ratio) * 100}%` }}
          transition={{ duration: 0.1 }}
        />
      </div>
      <div
        className={`mt-1.5 flex items-center gap-1 text-[13px] tabular-nums ${urgent ? 'animate-pulse text-danger' : 'text-muted'}`}
      >
        <Clock size={13} /> {Math.ceil(left / 1000)} s
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={q.index}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, rotateX: -12 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -16 }}
          transition={{ type: 'spring', stiffness: 300, damping: 30 }}
          style={{ perspective: 1200 }}
        >
          <div className="card-surface mt-5 p-6">
            <p className="term-font text-[22px] font-medium leading-snug">{q.q}</p>
          </div>

          <div className="mt-4 grid gap-2.5" role="group" aria-label="Choix de réponse">
            {q.choices.map((c, i) => {
              const isAnswer = reveal && reveal.answer === i;
              const isWrongPick = reveal && reveal.chosen === i && !reveal.correct;
              return (
                <motion.button
                  key={i}
                  className={`flex min-h-[54px] items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[15.5px] transition ${
                    isAnswer
                      ? 'border-success bg-success/15 font-semibold'
                      : isWrongPick
                        ? 'border-danger bg-danger/10'
                        : 'border-line bg-surface hover:border-accent/50 active:scale-[0.99]'
                  } ${reveal && !isAnswer && !isWrongPick ? 'opacity-50' : ''}`}
                  onClick={() => void answer(i)}
                  disabled={!!reveal || sending || waiting}
                  animate={isWrongPick && !reduce ? { x: [0, -8, 8, -5, 5, 0] } : undefined}
                  transition={{ duration: 0.4 }}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-semibold ${isAnswer ? 'bg-success text-white' : isWrongPick ? 'bg-danger text-white' : 'bg-accent-soft text-accent'}`}
                  >
                    {isAnswer ? <Check size={15} /> : isWrongPick ? <X size={15} /> : i + 1}
                  </span>
                  <span className="flex-1">{c}</span>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 min-h-[64px]" aria-live="polite">
        <AnimatePresence>
          {reveal && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="text-center"
            >
              <p
                className={`text-[17px] font-semibold ${reveal.correct ? 'text-success' : 'text-danger'}`}
              >
                {reveal.correct
                  ? `Juste ! +${reveal.points} pts`
                  : reveal.chosen === null
                    ? 'Temps écoulé'
                    : 'Raté'}
              </p>
              {reveal.why && <p className="mt-1 text-[14px] text-muted">{reveal.why}</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function CountUp({ to }: { to: number }) {
  const reduce = useReducedMotion();
  const [v, setV] = useState(reduce ? to : 0);
  useEffect(() => {
    if (reduce) {
      setV(to);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - start) / 1200);
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, reduce]);
  return <>{pts(v)}</>;
}

function ExamResult({
  summary,
  rank,
  participants,
  onExit,
}: {
  summary: Summary;
  rank: number | null;
  participants: number;
  onExit: () => void;
}) {
  const great = summary.correct >= Math.ceil(summary.total * 0.8);
  const [review, setReview] = useState(false);
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="mx-auto max-w-lg py-6 text-center"
    >
      <Confetti fire={great || (rank !== null && rank <= 3)} />
      <div
        className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl"
        style={{
          background: rank && rank <= 3 ? `${MEDAL[rank - 1]}33` : 'rgb(var(--accent) / 0.12)',
          color: rank && rank <= 3 ? MEDAL[rank - 1] : 'rgb(var(--accent))',
        }}
      >
        <Trophy size={30} />
      </div>
      <div className="text-[13px] font-medium uppercase tracking-[0.1em] text-muted">
        Concours mondial · {SCOPE_LABEL[THIS_APP]}
      </div>
      <div className="term-font mt-1 text-[56px] font-medium leading-none tabular-nums text-accent">
        <CountUp to={summary.score} />
      </div>
      <p className="mt-1 text-[14px] text-muted">points</p>
      {rank !== null && (
        <motion.p
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 1.2, type: 'spring', stiffness: 300, damping: 18 }}
          className="mt-4 text-[20px] font-semibold"
        >
          {rank === 1 ? '1re place' : `${rank}e place`} pour l’instant
          <span className="block text-[14px] font-normal text-muted">
            sur {participants} participant{participants > 1 ? 's' : ''} · définitif à minuit
          </span>
        </motion.p>
      )}
      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="card-surface p-4">
          <div className="text-[22px] font-semibold tabular-nums">
            {summary.correct}/{summary.total}
          </div>
          <div className="text-[13px] text-muted">bonnes réponses</div>
        </div>
        <div className="card-surface p-4">
          <div className="text-[22px] font-semibold tabular-nums">
            {Math.round(summary.duration / 1000)} s
          </div>
          <div className="text-[13px] text-muted">temps de réflexion</div>
        </div>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {summary.review && (
          <button className="btn-soft" onClick={() => setReview((v) => !v)}>
            {review ? 'Masquer la correction' : 'Voir la correction'}
          </button>
        )}
        <ShareButtons
          className="btn-soft"
          fileName="rhetor-concours"
          title="Partager mon résultat"
          make={(f) =>
            renderContestImage(
              {
                score: summary.score,
                correct: summary.correct,
                total: summary.total,
                rank,
                participants,
              },
              f,
            )
          }
        />
        <button className="btn-primary" onClick={onExit}>
          Voir le classement
        </button>
      </div>
      {review && summary.review && (
        <div className="mt-6 text-left">
          <ReviewList items={summary.review} />
        </div>
      )}
    </motion.div>
  );
}

// ─── Classement ─────────────────────────────────────────────────────────────

function Leaderboard() {
  const [scope, setScope] = useState<Scope>(THIS_APP);
  const [period, setPeriod] = useState<Period>('day');
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const meRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    let stop = false;
    setLoading(true);
    setError(null);
    contestApi
      .board(scope, period)
      .then((b) => {
        if (!stop) setBoard(b);
      })
      .catch((e: unknown) => {
        if (!stop) setError(errText(e));
      })
      .finally(() => {
        if (!stop) setLoading(false);
      });
    return () => {
      stop = true;
    };
  }, [scope, period]);

  const rest = board?.top.slice(3) ?? [];
  const meVisible = !!board?.top.some((r) => r.me);
  return (
    <div className="space-y-5 pb-20">
      <div className="flex flex-col gap-3">
        <Segmented<Scope>
          label="Classement de"
          value={scope}
          onChange={setScope}
          options={[
            { value: THIS_APP, label: SCOPE_LABEL[THIS_APP] },
            { value: 'all', label: 'Rhetor (les 3 apps)' },
          ]}
        />
        <Segmented<Period>
          label="Période"
          value={period}
          onChange={setPeriod}
          options={(['day', 'week', 'month', 'all'] as Period[]).map((p) => ({
            value: p,
            label: PERIOD_LABEL[p],
          }))}
        />
      </div>

      {error ? (
        <Notice icon={<X size={22} />} text={error} />
      ) : !board || loading ? (
        <WaitBar active expected={3} label="Chargement du classement…" />
      ) : !board.top.length ? (
        <Notice
          icon={<Trophy size={22} />}
          text={
            period === 'day'
              ? 'Personne n’a encore passé l’examen aujourd’hui. Sois le premier !'
              : 'Pas encore de résultats sur cette période.'
          }
        />
      ) : (
        <>
          <section
            className="card-surface overflow-hidden px-4 pb-0 pt-2"
            key={`${scope}-${period}`}
          >
            <div className="flex items-baseline justify-between pt-2">
              <span className="text-[13px] text-muted">
                {board.participants} participant{board.participants > 1 ? 's' : ''}
              </span>
              {board.live && (
                <span className="text-[12.5px] text-muted">Provisoire · en cours</span>
              )}
            </div>
            <Podium rows={board.top.slice(0, 3)} />
          </section>

          {rest.length > 0 && (
            <ol className="card-surface divide-y divide-line overflow-hidden">
              {rest.map((r, i) => (
                <motion.li
                  key={`${r.rank}-${r.name}`}
                  ref={r.me ? meRef : undefined}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(i, 15) * 0.03 + 0.5 }}
                  className={`flex items-center gap-3 px-4 py-3 ${r.me ? 'bg-accent-soft' : ''}`}
                >
                  <span className="w-8 text-center text-[15px] font-semibold tabular-nums text-muted">
                    {r.rank}
                  </span>
                  <Badge name={r.name} size={36} />
                  <span
                    className={`flex-1 truncate text-[15px] ${r.me ? 'font-semibold text-accent' : ''}`}
                  >
                    {r.name}
                    {r.me ? ' (toi)' : ''}
                  </span>
                  <span className="text-[14px] font-semibold tabular-nums">{pts(r.total)}</span>
                </motion.li>
              ))}
            </ol>
          )}

          {board.me && (
            <button
              type="button"
              onClick={() => meRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className="glass fixed inset-x-4 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xl items-center gap-3 rounded-2xl px-4 py-3 text-left shadow-float lg:bottom-6"
              aria-label="Ma place"
            >
              <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
                Ma place
              </span>
              <span className="term-font text-[22px] font-semibold text-accent">
                {board.me.rank}
              </span>
              <span className="flex-1 text-[13.5px] text-muted">
                sur {board.participants}
                {!meVisible ? ' · hors du top 100' : ''}
              </span>
              <span className="text-[15px] font-semibold tabular-nums">
                {pts(board.me.total)} pts
              </span>
            </button>
          )}
        </>
      )}
    </div>
  );
}

// ─── Palmarès ───────────────────────────────────────────────────────────────

const TONE: Record<Title['tone'], string> = {
  gold: MEDAL[0],
  silver: MEDAL[1],
  bronze: MEDAL[2],
  accent: 'rgb(var(--accent))',
};

function Palmares({ me, onRename }: { me: Me; onRename: () => void }) {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    contestApi
      .profile()
      .then(setP)
      .catch((e: unknown) => setError(errText(e)));
  }, []);

  if (error) return <Notice icon={<X size={22} />} text={error} />;
  if (!p) return <WaitBar active expected={3} label="Chargement de ton palmarès…" />;

  const sum = (k: 'firsts' | 'top3' | 'top10') =>
    (['r1', 'r2', 'r3', 'all'] as Scope[]).reduce((t, s) => t + (p.scopes[s]?.[k] ?? 0), 0);
  const name = p.player?.name ?? me.player?.name;
  const bests = (['r1', 'r2', 'r3', 'all'] as Scope[])
    .map((s) => p.scopes[s]?.best)
    .filter((b): b is number => typeof b === 'number');
  const best = bests.length ? Math.min(...bests) : null;
  return (
    <div className="space-y-5">
      <section className="card-surface flex items-center gap-4 p-5">
        <Badge name={name ?? '?'} size={56} rank={best ?? undefined} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[19px] font-semibold">{name ?? 'Pas encore de nom'}</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {p.titles.length ? (
              p.titles.map((t) => (
                <span
                  key={t.id}
                  className="rounded-full px-2.5 py-0.5 text-[12px] font-semibold"
                  style={{ background: `${TONE[t.tone]}26`, color: TONE[t.tone] }}
                >
                  {t.label}
                </span>
              ))
            ) : (
              <span className="text-[13px] text-muted">
                Passe ton premier examen pour un titre.
              </span>
            )}
          </div>
        </div>
        <button className="btn-soft shrink-0 px-3" onClick={onRename} aria-label="Changer mon nom">
          <Pencil size={16} />
        </button>
      </section>

      <section className="grid grid-cols-3 gap-3" aria-label="Distinctions">
        <Stat
          icon={<Trophy size={20} />}
          color={MEDAL[0]}
          value={sum('firsts')}
          label="1res places"
        />
        <Stat icon={<Medal size={20} />} color={MEDAL[1]} value={sum('top3')} label="podiums" />
        <Stat icon={<Award size={20} />} color={MEDAL[2]} value={sum('top10')} label="top 10" />
      </section>

      <section className="grid grid-cols-3 gap-3" aria-label="Statistiques">
        <Stat value={p.totals.played} label="examens passés" />
        <Stat icon={<Flame size={18} />} value={p.totals.streak} label="jours de suite" />
        <Stat value={best ? `${best}e` : '—'} label="meilleure place" />
      </section>

      <section className="card-surface overflow-hidden" aria-label="Par classement">
        <div className="grid grid-cols-[1fr_repeat(4,52px)] gap-1 border-b border-line px-4 py-2.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
          <span>Classement</span>
          <span className="text-center">1er</span>
          <span className="text-center">Top 3</span>
          <span className="text-center">Top 10</span>
          <span className="text-center">Record</span>
        </div>
        {(['r1', 'r2', 'r3', 'all'] as Scope[]).map((s) => {
          const v = p.scopes[s];
          return (
            <div
              key={s}
              className={`grid grid-cols-[1fr_repeat(4,52px)] items-center gap-1 px-4 py-2.5 text-[14.5px] tabular-nums ${s === THIS_APP ? 'font-semibold' : ''}`}
            >
              <span>{s === 'all' ? 'Rhetor (global)' : SCOPE_LABEL[s]}</span>
              <span className="text-center">{v?.firsts ?? 0}</span>
              <span className="text-center">{v?.top3 ?? 0}</span>
              <span className="text-center">{v?.top10 ?? 0}</span>
              <span className="text-center">{v?.best ? `${v.best}e` : '—'}</span>
            </div>
          );
        })}
      </section>

      {p.history.length > 0 && (
        <section aria-label="Historique">
          <h2 className="mb-2 text-[17px] font-semibold">Mes derniers examens</h2>
          <ul className="card-surface divide-y divide-line overflow-hidden">
            {p.history.slice(0, 20).map((h) => (
              <li
                key={`${h.day}-${h.app}`}
                className="flex items-center gap-3 px-4 py-3 text-[14.5px]"
              >
                <span className="w-24 text-muted">{frDay(h.day)}</span>
                <span className="flex-1">{SCOPE_LABEL[h.app]}</span>
                <span className="tabular-nums text-muted">{h.correct}/10</span>
                <span className="w-16 text-right font-semibold tabular-nums">{pts(h.score)}</span>
                <span
                  className="w-10 text-right text-[13px] font-semibold"
                  style={{ color: h.rank && h.rank <= 3 ? MEDAL[h.rank - 1] : undefined }}
                >
                  {h.rank ? `${h.rank}e` : ''}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-muted">
            Les places sont gravées après minuit (top 10 seulement).
          </p>
        </section>
      )}
    </div>
  );
}

function Stat({
  icon,
  color,
  value,
  label,
}: {
  icon?: React.ReactNode;
  color?: string;
  value: number | string;
  label: string;
}) {
  return (
    <div className="card-surface flex flex-col items-center p-4 text-center">
      {icon && (
        <span className="mb-1" style={{ color: color ?? 'rgb(var(--accent))' }}>
          {icon}
        </span>
      )}
      <span className="text-[22px] font-semibold tabular-nums">{value}</span>
      <span className="text-[12.5px] leading-tight text-muted">{label}</span>
    </div>
  );
}
