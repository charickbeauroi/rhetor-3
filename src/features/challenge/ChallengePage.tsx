import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Clock, ExternalLink, Loader2, Share2, Swords, Trophy, X } from 'lucide-react';
import { Confetti } from '@/components/Confetti';
import { RollingNumber } from '@/components/RollingNumber';
import { Seal } from '@/components/Seal';
import { toast } from '@/app/toastStore';
import {
  challengeUrl,
  contestApi,
  ContestError,
  SCOPE_LABEL,
  THIS_APP,
  type Challenge,
} from '@/features/contest/contest';
import { plural } from '@/lib/text';
import { ChallengeShare } from './ChallengeShare';

const LETTERS = ['A', 'B', 'C', 'D'];
const seconds = (ms: number) =>
  `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`;

function Board({ c }: { c: Challenge }) {
  if (!c.board.length)
    return <p className="text-[14px] text-muted">Personne n’a encore terminé ce défi.</p>;
  return (
    <ol className="cascade divide-y divide-line/70">
      {c.board.map((p, i) => (
        <li
          key={`${p.name}-${i}`}
          className={`flex items-center gap-3 py-2.5 ${p.me ? 'font-semibold text-accent' : ''}`}
        >
          <span className="w-6 text-[14px] tabular-nums text-muted">{i + 1}</span>
          <span className="min-w-0 flex-1 truncate text-[15px]">
            {p.name}
            {p.me ? ' (toi)' : ''}
          </span>
          <span className="text-[14px] tabular-nums">
            {p.correct}/{c.questions.length}
          </span>
          <span className="w-16 text-right text-[12.5px] tabular-nums text-muted">
            {seconds(p.ms)}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Un défi entre amis : 10 questions, 20 secondes chacune, corrigées par le serveur. */
export function ChallengePage() {
  const { code = '' } = useParams();
  const [c, setC] = useState<Challenge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean; answer: number } | null>(null);
  const [left, setLeft] = useState(0);
  const [share, setShare] = useState(false);
  const busy = useRef(false);

  const load = useCallback(async () => {
    try {
      const data = await contestApi.challenge(code);
      setC(data);
      setError(null);
      return data;
    } catch (e) {
      setError(e instanceof ContestError ? e.message : 'Ce défi est introuvable pour le moment.');
      return null;
    }
  }, [code]);

  useEffect(() => {
    void load();
  }, [load]);

  const start = async () => {
    if (!c) return;
    try {
      await contestApi.challengeStart(c.code);
      setIdx(c.me?.cur ?? 0);
      setPicked(null);
      setResult(null);
      setLeft(c.timeMs);
      setPlaying(true);
    } catch (e) {
      toast(e instanceof ContestError ? e.message : 'Impossible de commencer.', { tone: 'erreur' });
    }
  };

  const answer = useCallback(
    async (choice: number) => {
      if (!c || busy.current || result) return;
      busy.current = true;
      setPicked(choice);
      try {
        const r = await contestApi.challengeAnswer(c.code, idx, choice);
        setResult({ correct: r.correct, answer: r.answer });
        setTimeout(async () => {
          busy.current = false;
          if (r.done) {
            setPlaying(false);
            await load();
          } else {
            setIdx((i) => i + 1);
            setPicked(null);
            setResult(null);
            setLeft(c.timeMs);
          }
        }, 1100);
      } catch (e) {
        busy.current = false;
        toast(e instanceof ContestError ? e.message : 'Réponse non envoyée.', { tone: 'erreur' });
        setPlaying(false);
        await load();
      }
    },
    [c, idx, result, load],
  );

  // Compte à rebours de la question : à zéro, la réponse compte fausse.
  useEffect(() => {
    if (!playing || result) return;
    const end = Date.now() + left;
    const t = setInterval(() => {
      const rest = Math.max(0, end - Date.now());
      setLeft(rest);
      if (rest <= 0) {
        clearInterval(t);
        void answer(-1);
      }
    }, 200);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, idx, result]);

  if (error)
    return (
      <div className="mx-auto max-w-md pt-10 text-center">
        <Swords size={30} className="mx-auto text-muted" />
        <p className="mt-3 text-[16px]">{error}</p>
        <Link to="/jouer" className="btn-soft mt-5">
          Retour à Jouer
        </Link>
      </div>
    );
  if (!c)
    return (
      <div className="flex justify-center pt-16">
        <Loader2 className="animate-spin text-accent" />
      </div>
    );

  if (c.app !== THIS_APP)
    return (
      <div className="mx-auto max-w-md pt-10 text-center">
        <Swords size={30} className="mx-auto text-accent" />
        <h1 className="section-title mt-3">Défi {SCOPE_LABEL[c.app]}</h1>
        <p className="mt-2 text-[15px] text-muted">
          Ce défi se joue dans {SCOPE_LABEL[c.app]}, avec le même compte.
        </p>
        <a className="btn-primary mt-5" href={challengeUrl(c.code, c.app)}>
          Ouvrir {SCOPE_LABEL[c.app]} <ExternalLink size={16} />
        </a>
      </div>
    );

  const total = c.questions.length;

  if (playing) {
    const q = c.questions[idx];
    const pct = (left / c.timeMs) * 100;
    return (
      <div className="mx-auto max-w-xl">
        <div className="mb-4 flex items-center gap-3 text-[14px] text-muted">
          <span className="tabular-nums">
            Question {idx + 1} / {total}
          </span>
          <span className="flex-1" />
          <Clock size={15} />
          <span className="w-10 text-right tabular-nums">{Math.ceil(left / 1000)} s</span>
        </div>
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-ink/5" aria-hidden>
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-200 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>
        <motion.div
          key={idx}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="card-surface p-6"
        >
          <p className="text-[13px] font-medium uppercase tracking-wide text-accent">{q.ask}</p>
          {q.blank ? (
            <p className="term-font mt-3 text-[21px] leading-snug">
              {q.blank.before}
              <span className="mx-1 inline-block min-w-[3ch] border-b-2 border-accent" />
              {q.blank.after}
            </p>
          ) : (
            <p className="term-font mt-3 text-[22px] leading-snug">{q.prompt}</p>
          )}
        </motion.div>
        <div className="mt-4 grid gap-2.5" role="group" aria-label="Réponses">
          {q.options.map((o, i) => {
            const isAnswer = result?.answer === i;
            const wrong = result && picked === i && !result.correct;
            return (
              <button
                key={i}
                type="button"
                disabled={!!result || picked !== null}
                onClick={() => void answer(i)}
                className={`flex min-h-[52px] items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-[15px] transition active:scale-[0.99] ${
                  isAnswer
                    ? 'border-success bg-success/10'
                    : wrong
                      ? 'border-danger bg-danger/10'
                      : picked === i
                        ? 'border-accent bg-accent-soft'
                        : 'border-line bg-surface hover:border-accent/50'
                }`}
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink/[0.06] text-[13px] font-semibold">
                  {isAnswer ? <Check size={15} /> : wrong ? <X size={15} /> : LETTERS[i]}
                </span>
                <span className="flex-1">{o}</span>
              </button>
            );
          })}
        </div>
        <p className="sr-only" aria-live="polite">
          {result ? (result.correct ? 'Bonne réponse' : 'Mauvaise réponse') : ''}
        </p>
      </div>
    );
  }

  const me = c.me;
  const first = me?.done && c.board[0]?.me && c.board.length > 1;
  return (
    <div className="mx-auto max-w-xl space-y-5">
      <Confetti fire={!!first} />
      <header className="text-center">
        {me?.done ? (
          <Seal color={first ? '#c9a227' : undefined} />
        ) : (
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Swords size={28} />
          </span>
        )}
        <h1 className="section-title">{c.mineCreated ? 'Ton défi' : `Le défi de ${c.by}`}</h1>
        <p className="mt-1 text-[15px] text-muted">
          {plural(total, 'question')} · 20 secondes chacune · ouvert jusqu’au{' '}
          {new Date(c.expiresAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
        </p>
      </header>

      {me?.done ? (
        <section className="card-surface p-5 text-center">
          <div className="text-[44px] font-semibold leading-none tabular-nums text-accent">
            <RollingNumber value={me.correct} suffix={` / ${total}`} />
          </div>
          <p className="mt-2 text-[14px] text-muted">bonnes réponses en {seconds(me.ms)}</p>
        </section>
      ) : (
        <button className="btn-primary w-full" onClick={() => void start()}>
          {me ? 'Reprendre le défi' : 'Relever le défi'}
        </button>
      )}

      <section className="card-surface p-5">
        <h2 className="mb-3 flex items-center gap-2 text-[16px] font-semibold">
          <Trophy size={18} className="text-accent" /> Classement du défi
        </h2>
        <Board c={c} />
      </section>

      <div className="grid gap-2 sm:grid-cols-2">
        <button className="btn-soft" onClick={() => setShare(true)}>
          <Share2 size={17} /> Inviter d’autres amis
        </button>
        <Link className="btn-soft" to="/jouer">
          <Swords size={17} /> Créer mon défi
        </Link>
      </div>
      <ChallengeShare code={share ? c.code : null} onClose={() => setShare(false)} />
    </div>
  );
}
