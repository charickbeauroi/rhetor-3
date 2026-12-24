import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronLeft, LineChart, Sparkles, X } from 'lucide-react';
import { db } from '@/db/db';
import { Confetti } from '@/components/Confetti';
import { haptic, tone } from '@/lib/haptics';
import { buildGame, type Question } from '@/features/game/buildQuestions';
import {
  daysUntilNext,
  monthLabel,
  readTests,
  saveTest,
  TEST_QUESTIONS,
  type LevelTest,
} from './levelTest';

/** Courbe simple des mots maîtrisés, test après test. */
export function TestChart({ tests }: { tests: LevelTest[] }) {
  if (tests.length < 2) return null;
  const W = 320;
  const H = 120;
  const max = Math.max(...tests.map((t) => t.mastered), 1);
  const pts = tests.map((t, i) => [
    16 + (i * (W - 32)) / (tests.length - 1),
    H - 18 - (t.mastered / max) * (H - 36),
  ]);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full"
      role="img"
      aria-label="Évolution des mots maîtrisés"
    >
      <polyline
        points={pts.map((p) => p.join(',')).join(' ')}
        fill="none"
        stroke="rgb(var(--accent))"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {pts.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="5" fill="rgb(var(--accent))" />
          <text
            x={x}
            y={y - 10}
            textAnchor="middle"
            fontSize="11"
            fill="currentColor"
            opacity="0.7"
          >
            {tests[i].mastered}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Phrase de progrès entre le premier test et le dernier. */
export function progressSentence(tests: LevelTest[]): string | null {
  if (tests.length < 2) return null;
  const first = tests[0];
  const last = tests[tests.length - 1];
  const diff = last.mastered - first.mastered;
  if (diff > 0)
    return `Tu maîtrises ${diff} mot${diff > 1 ? 's' : ''} de plus qu’en ${monthLabel(first.date)}.`;
  if (diff === 0) return `Autant de mots maîtrisés qu’en ${monthLabel(first.date)} : on accélère ?`;
  return `Un peu moins qu’en ${monthLabel(first.date)} : une révision par jour et ça remonte.`;
}

/** Carte d'accès (statistiques, accueil) : test disponible ou prochain test. */
export function LevelTestCard({ onlyWhenDue = false }: { onlyWhenDue?: boolean }) {
  const tests = readTests();
  const wait = daysUntilNext(tests);
  if (onlyWhenDue && wait > 0) return null;
  const sentence = progressSentence(tests);
  return (
    <Link
      to="/test-niveau"
      className="card-surface flex items-center gap-4 p-5 transition hover:shadow-float active:scale-[0.99]"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <LineChart size={22} />
      </span>
      <span className="flex-1">
        <span className="block text-[16px] font-semibold">
          {tests.length === 0
            ? 'Test de niveau'
            : wait === 0
              ? 'Ton test du mois est prêt'
              : 'Mes progrès'}
        </span>
        <span className="block text-[13.5px] text-muted">
          {tests.length === 0
            ? `${TEST_QUESTIONS} questions pour mesurer ton point de départ.`
            : wait === 0
              ? 'Mesure tes progrès depuis le dernier test.'
              : (sentence ?? `Prochain test dans ${wait} jour${wait > 1 ? 's' : ''}.`)}
        </span>
      </span>
    </Link>
  );
}

export function LevelTestPage() {
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const [tests, setTests] = useState(() => readTests());
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [good, setGood] = useState(0);
  const [done, setDone] = useState<LevelTest | null>(null);
  const wait = daysUntilNext(tests);
  const usable = useMemo(
    () => (cards ? buildGame(cards, 'melange', 'terme-def', 999).length : 0),
    [cards],
  );

  const start = () => {
    if (!cards) return;
    setQuestions(buildGame(cards, 'melange', 'terme-def', TEST_QUESTIONS));
    setIdx(0);
    setGood(0);
    setChosen(null);
    setDone(null);
  };

  const pick = (opt: string) => {
    if (!questions || chosen) return;
    const ok = opt === questions[idx].answer;
    setChosen(opt);
    if (ok) setGood((g) => g + 1);
    haptic(ok ? 10 : [25, 40, 25]);
    tone(ok ? 'ok' : 'ko');
    setTimeout(() => {
      if (idx + 1 < questions.length) {
        setIdx(idx + 1);
        setChosen(null);
        return;
      }
      const correct = good + (ok ? 1 : 0);
      const collection = usable;
      const t: LevelTest = {
        date: Date.now(),
        correct,
        total: questions.length,
        collection,
        mastered: Math.round((correct / questions.length) * collection),
      };
      saveTest(t);
      setTests(readTests());
      setDone(t);
      setQuestions(null);
    }, 900);
  };

  const header = (
    <Link
      to="/statistiques"
      className="mb-3 inline-flex items-center gap-1 text-[14px] text-muted hover:text-ink"
    >
      <ChevronLeft size={16} /> Statistiques
    </Link>
  );

  if (done) {
    const prev = tests.length > 1 ? tests[tests.length - 2] : null;
    const diff = prev ? done.mastered - prev.mastered : null;
    return (
      <div className="mx-auto max-w-lg py-4 text-center">
        <Confetti fire={diff !== null && diff > 0} />
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-accent-soft text-accent">
          <Sparkles size={28} />
        </span>
        <p className="mt-4 text-[13px] font-medium uppercase tracking-[0.1em] text-muted">
          Test de niveau · {monthLabel(done.date)}
        </p>
        <p className="term-font mt-1 text-[56px] font-medium leading-none text-accent">
          {done.mastered}
        </p>
        <p className="mt-1 text-[15px] text-muted">mots maîtrisés (estimation)</p>
        <p className="mt-4 text-[17px] font-semibold">
          {diff === null
            ? 'Ton point de départ est enregistré. Rendez-vous dans un mois !'
            : diff > 0
              ? `+${diff} mot${diff > 1 ? 's' : ''} depuis le dernier test. Bravo !`
              : diff === 0
                ? 'Même niveau que le mois dernier : on accélère ?'
                : 'Un peu en retrait : une révision chaque jour et ça repart.'}
        </p>
        <p className="mt-1 text-[14px] text-muted">
          {done.correct} bonnes réponses sur {done.total}
        </p>
        <div className="card-surface mt-6 p-4">
          <TestChart tests={tests} />
          {progressSentence(tests) && (
            <p className="mt-2 text-[14px] font-medium">{progressSentence(tests)}</p>
          )}
        </div>
        <Link to="/statistiques" className="btn-primary mt-6 inline-flex">
          Voir mes statistiques
        </Link>
      </div>
    );
  }

  if (questions) {
    const q = questions[idx];
    return (
      <div className="mx-auto max-w-xl py-2">
        <div className="mb-4 flex items-center justify-between text-[14px]">
          <span className="font-semibold">
            Question {idx + 1}
            <span className="text-muted"> / {questions.length}</span>
          </span>
          <button
            className="text-muted"
            onClick={() => setQuestions(null)}
            aria-label="Arrêter le test"
          >
            <X size={18} />
          </button>
        </div>
        <div className="mb-5 h-1.5 overflow-hidden rounded-full bg-ink/10">
          <div
            className="h-full rounded-full bg-accent transition-all"
            style={{ width: `${(idx / questions.length) * 100}%` }}
          />
        </div>
        <motion.div key={idx} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-surface p-6 text-center">
            <p className="text-[13px] text-muted">Que signifie…</p>
            <p className="term-font mt-1 text-[28px] font-medium text-accent">{q.prompt}</p>
          </div>
          <div className="mt-4 grid gap-2.5">
            {q.options.map((o) => {
              const right = chosen && o === q.answer;
              const wrong = chosen === o && o !== q.answer;
              return (
                <button
                  key={o}
                  className={`flex min-h-[52px] items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[15px] transition ${right ? 'border-success bg-success/15 font-semibold' : wrong ? 'border-danger bg-danger/10' : 'border-line bg-surface hover:border-accent/50'}`}
                  onClick={() => pick(o)}
                  disabled={!!chosen}
                >
                  {right ? (
                    <Check size={16} className="text-success" />
                  ) : wrong ? (
                    <X size={16} className="text-danger" />
                  ) : null}
                  <span className="flex-1">{o}</span>
                </button>
              );
            })}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      {header}
      <h1 className="section-title">Test de niveau</h1>
      <p className="mt-1 text-[15px] text-muted">
        {TEST_QUESTIONS} questions, sans chrono. Un premier test pour ton point de départ, puis un
        chaque mois pour voir combien de mots tu maîtrises en plus.
      </p>
      <div className="card-surface mt-6 p-5">
        {tests.length > 0 ? (
          <>
            <TestChart tests={tests} />
            <p className="mt-2 text-[14.5px] font-medium">
              {progressSentence(tests) ??
                `Point de départ : ${tests[0].mastered} mots maîtrisés (${monthLabel(tests[0].date)}).`}
            </p>
          </>
        ) : (
          <p className="text-[14.5px] text-muted">Aucun test pour l’instant.</p>
        )}
      </div>
      {usable < 8 ? (
        <p className="mt-6 text-[14px] text-muted">
          Il faut au moins 8 cartes complètes dans ta collection pour faire le test.
        </p>
      ) : wait > 0 ? (
        <p className="mt-6 text-[14.5px] text-muted">
          Prochain test dans {wait} jour{wait > 1 ? 's' : ''} : laisse le temps à ta mémoire de
          travailler.
        </p>
      ) : (
        <button className="btn-primary mt-6 w-full" onClick={start}>
          {tests.length ? 'Commencer le test du mois' : 'Commencer le test'}
        </button>
      )}
    </div>
  );
}
