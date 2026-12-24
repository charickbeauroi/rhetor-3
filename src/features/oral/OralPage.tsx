import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Check,
  ChevronLeft,
  Clock,
  Mic,
  RefreshCw,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { db } from '@/db/db';
import type { OralMode, OralResult, Recording } from '@/db/types';
import { useOnline } from '@/app/hooks';
import { toast } from '@/app/toastStore';
import { haptic } from '@/lib/haptics';
import { WaitBar } from '@/components/WaitBar';
import { plural } from '@/lib/text';
import {
  analyze,
  CRITERIA,
  DAILY_SCORED,
  drawWords,
  MAX_SECONDS,
  MODE_INFO,
  processPending,
  saveRecording,
  SPEECH_WORDS,
  TARGET_SENTENCES,
} from './oral';
import { NoAudioProvider } from './transcribe';
import { useRecorder } from './useRecorder';

const mmss = (s: number) => {
  const v = Math.max(0, Math.ceil(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`;
};

/** Compte à rebours : anneau qui se vide ; orange sous 30 s, rouge et pulsé sous 10 s. */
function Countdown({ left, total }: { left: number; total: number }) {
  const r = 54;
  const c = 2 * Math.PI * r;
  const ratio = Math.max(0, left / total);
  const tone = left <= 10 ? 'text-danger' : left <= 30 ? 'text-amber-500' : 'text-accent';
  return (
    <div
      className={`relative h-44 w-44 ${left <= 10 ? 'animate-pulse' : ''}`}
      role="timer"
      aria-label={`${mmss(left)} restantes`}
    >
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="8" className="stroke-ink/10" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          stroke="currentColor"
          className={`${tone} transition-[stroke-dashoffset] duration-200`}
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`text-[38px] font-semibold tabular-nums leading-none ${tone}`}>
          {mmss(left)}
        </span>
        <span className="mt-1 text-[12px] text-muted">restantes</span>
      </div>
    </div>
  );
}

function Bar({ value }: { value: number }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-ink/5">
      <div
        className={`h-full rounded-full ${value >= 70 ? 'bg-accent' : value >= 40 ? 'bg-amber-500' : 'bg-danger'}`}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

function Criteria({ mode }: { mode: OralMode }) {
  return (
    <ul className="space-y-1.5">
      {CRITERIA[mode].map((c) => (
        <li key={c.key} className="flex gap-2 text-[13.5px]">
          <span className="w-10 shrink-0 font-semibold tabular-nums text-accent">{c.weight} %</span>
          <span>
            <span className="font-medium">{c.label}</span>
            <span className="text-muted"> : {c.hint}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Met en valeur les mots imposés dans la transcription. */
function Marked({ text, words }: { text: string; words: string[] }) {
  const parts = useMemo(() => {
    const esc = words
      .filter(Boolean)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .sort((a, b) => b.length - a.length);
    if (!esc.length) return [text];
    return text.split(new RegExp(`(${esc.join('|')})`, 'gi'));
  }, [text, words]);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <mark key={i} className="rounded bg-accent-soft px-0.5 font-medium text-accent">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

function ResultView({ rec, onAgain }: { rec: Recording; onAgain: () => void }) {
  const r = rec.result as OralResult;
  const url = useMemo(() => URL.createObjectURL(rec.audio), [rec.audio]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  return (
    <div className="space-y-5">
      <section className="card-surface p-6 text-center">
        <div className="text-[12px] font-semibold uppercase tracking-[0.14em] text-meta">
          {MODE_INFO[rec.mode].title}
        </div>
        <div className="mt-2 text-[56px] font-semibold leading-none tabular-nums text-accent">
          {r.score}
          <span className="text-[22px] text-muted">/100</span>
        </div>
        <p className="mt-2 text-[14px] text-muted">
          {r.points
            ? `+${r.points} points`
            : `Entraînement : les ${DAILY_SCORED} premiers exercices oraux du jour rapportent des points.`}
          {' · '}
          {mmss(rec.seconds)} parlées
        </p>
        <p className="mx-auto mt-4 max-w-prose text-[15px] leading-relaxed">{r.feedback}</p>
      </section>

      <section className="card-surface space-y-4 p-5 sm:p-6">
        <h2 className="text-[16px] font-semibold">Ta note, critère par critère</h2>
        {r.criteria.map((c) => (
          <div key={c.key}>
            <div className="mb-1 flex justify-between text-[14px]">
              <span className="font-medium">{c.label}</span>
              <span className="tabular-nums text-muted">{c.score}/100</span>
            </div>
            <Bar value={c.score} />
            {c.comment && <p className="mt-1 text-[13px] text-muted">{c.comment}</p>}
          </div>
        ))}
        <div className="flex flex-wrap gap-2 pt-1 text-[13px]">
          {rec.mode === 'oral-phrases' && (
            <span className="chip">
              {r.sentences} / {TARGET_SENTENCES} phrases
            </span>
          )}
          <span className="chip">{plural(r.fillers, 'tic de langage', 'tics de langage')}</span>
        </div>
      </section>

      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-3 text-[16px] font-semibold">Mots</h2>
        <ul className="flex flex-wrap gap-2">
          {r.words.map((w) => (
            <li
              key={w.word}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[14px] ${
                w.used && w.correct
                  ? 'bg-accent-soft text-accent'
                  : w.used
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'bg-danger/10 text-danger'
              }`}
            >
              {w.used && w.correct ? <Check size={14} /> : <X size={14} />}
              {w.word}
              {w.count > 1 && <span className="opacity-70">×{w.count}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card-surface space-y-4 p-5 sm:p-6">
        <div>
          <h2 className="mb-1 text-[16px] font-semibold">Ce que tu as dit</h2>
          <audio controls src={url} className="my-2 w-full" />
          <p className="text-[14.5px] leading-relaxed text-example">
            {r.transcript ? <Marked text={r.transcript} words={rec.words} /> : 'Rien d’audible.'}
          </p>
        </div>
        {r.better && (
          <div className="rounded-2xl bg-accent-soft/60 p-4">
            <div className="text-[12px] font-semibold uppercase tracking-[0.12em] text-meta">
              Une version plus aboutie
            </div>
            <p className="mt-1 text-[14.5px] leading-relaxed">{r.better}</p>
          </div>
        )}
      </section>

      <button className="btn-primary w-full sm:w-auto" onClick={onAgain}>
        <RefreshCw size={17} /> Nouvel exercice
      </button>
    </div>
  );
}

type Step = 'choose' | 'ready' | 'record' | 'review' | 'result';

export function OralPage() {
  const online = useOnline();
  const [step, setStep] = useState<Step>('choose');
  const [mode, setMode] = useState<OralMode>('oral-phrases');
  const [words, setWords] = useState<string[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; noKey: boolean } | null>(null);
  const [current, setCurrent] = useState<Recording | null>(null);
  const recorder = useRecorder(MAX_SECONDS);
  const history = useLiveQuery(
    () => db.recordings.orderBy('createdAt').reverse().limit(10).toArray(),
    [],
  );

  // Exercices en attente : corrigés dès que la connexion revient.
  useEffect(() => {
    if (!online) return;
    void processPending().then((n) => {
      if (n)
        toast(`${plural(n, 'exercice oral corrigé', 'exercices oraux corrigés')}`, {
          tone: 'succes',
        });
    });
  }, [online]);

  const choose = async (m: OralMode) => {
    setMode(m);
    setPicked(null);
    setError(null);
    setWords(await drawWords(m === 'oral-phrases' ? 5 : SPEECH_WORDS));
    setStep('ready');
  };

  const reroll = async () => {
    setPicked(null);
    setWords(await drawWords(words.length, words));
  };

  const exerciseWords = mode === 'oral-phrases' ? (picked ? [picked] : []) : words;

  const begin = async () => {
    if (!exerciseWords.length) return toast('Choisis d’abord un mot.');
    setError(null);
    setStep('record');
    haptic(8);
    await recorder.start();
  };

  // Fin de l'enregistrement (bouton Stop ou 120 s atteintes) : on passe à la relecture.
  useEffect(() => {
    if (recorder.state === 'done' && step === 'record') {
      haptic([6, 30, 6]);
      setStep('review');
    }
    if (recorder.state === 'denied' && step === 'record') setStep('ready');
  }, [recorder.state, step]);

  const submit = async () => {
    if (!recorder.audio) return;
    setBusy(true);
    setError(null);
    try {
      const rec = await saveRecording(mode, exerciseWords, recorder.audio, recorder.elapsed);
      if (!navigator.onLine) {
        toast('Hors ligne : ton exercice sera corrigé au retour de la connexion.');
        recorder.reset();
        setStep('choose');
        return;
      }
      const result = await analyze(rec);
      setCurrent({ ...rec, status: 'done', result });
      setStep('result');
      recorder.reset();
    } catch (e) {
      setError({
        message: e instanceof Error ? e.message : String(e),
        noKey: e instanceof NoAudioProvider,
      });
    } finally {
      setBusy(false);
    }
  };

  const again = () => {
    recorder.reset();
    setCurrent(null);
    setStep('choose');
  };

  const reviewUrl = useMemo(
    () => (recorder.audio ? URL.createObjectURL(recorder.audio) : ''),
    [recorder.audio],
  );
  useEffect(() => () => (reviewUrl ? URL.revokeObjectURL(reviewUrl) : undefined), [reviewUrl]);

  const left = MAX_SECONDS - recorder.elapsed;

  return (
    <div className="space-y-5 pb-8">
      <header className="flex items-start gap-2">
        {step !== 'choose' && step !== 'record' && (
          <button className="btn-icon -ml-2" onClick={again} aria-label="Retour">
            <ChevronLeft size={22} />
          </button>
        )}
        <div>
          <h1 className="section-title">Exercices oraux</h1>
          <p className="mt-1 text-[15px] text-muted">
            Parle, l’IA t’écoute et te note. 2 minutes au plus par exercice.
          </p>
        </div>
      </header>

      {!online && step !== 'result' && (
        <div className="card-surface flex items-center gap-3 p-4 text-[14px] text-muted">
          <WifiOff size={18} className="shrink-0 text-accent" />
          Hors ligne : tu peux t’enregistrer, la correction arrivera au retour de la connexion.
        </div>
      )}

      {step === 'choose' && (
        <div className="grid gap-3 sm:grid-cols-2">
          {(Object.keys(MODE_INFO) as OralMode[]).map((m) => (
            <button
              key={m}
              onClick={() => void choose(m)}
              className="card-surface p-5 text-left transition hover:shadow-float active:scale-[0.99]"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <Mic size={20} />
              </span>
              <span className="mt-3 block text-[17px] font-semibold">{MODE_INFO[m].title}</span>
              <span className="mt-1 block text-[14px] leading-snug text-muted">
                {MODE_INFO[m].short}
              </span>
            </button>
          ))}
        </div>
      )}

      {step === 'ready' && (
        <section className="card-surface space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="text-[17px] font-semibold">{MODE_INFO[mode].title}</h2>
            <p className="mt-1 text-[14px] text-muted">{MODE_INFO[mode].rule}</p>
          </div>
          <div>
            <div className="label">
              {mode === 'oral-phrases' ? 'Choisis ton mot' : 'Tes mots imposés'}
            </div>
            <div className="flex flex-wrap gap-2">
              {words.map((w) =>
                mode === 'oral-phrases' ? (
                  <button
                    key={w}
                    className="chip term-font text-[16px]"
                    aria-pressed={picked === w}
                    onClick={() => setPicked(w)}
                  >
                    {w}
                  </button>
                ) : (
                  <span key={w} className="chip chip-on term-font text-[16px]">
                    {w}
                  </span>
                ),
              )}
              <button className="chip text-muted" onClick={() => void reroll()}>
                <Shuffle size={14} /> Autres mots
              </button>
            </div>
          </div>
          <div>
            <div className="label">Ce qui est noté</div>
            <Criteria mode={mode} />
          </div>
          {recorder.state === 'denied' && (
            <p className="rounded-2xl bg-danger/10 p-3 text-[14px] text-danger">
              Le micro est refusé. Autorise-le pour ce site dans ton navigateur, puis réessaie.
            </p>
          )}
          {recorder.state === 'unsupported' && (
            <p className="rounded-2xl bg-danger/10 p-3 text-[14px] text-danger">
              Ce navigateur ne sait pas enregistrer le son. Essaie avec Chrome ou Safari à jour.
            </p>
          )}
          <button
            className="btn-primary w-full sm:w-auto sm:px-8"
            onClick={() => void begin()}
            disabled={recorder.state === 'unsupported' || !exerciseWords.length}
          >
            <Mic size={18} /> Commencer · 2 min
          </button>
          <p className="text-[12.5px] text-muted">
            Ton enregistrement reste sur ton appareil. Il est envoyé seulement à ton IA, pour la
            correction.
          </p>
        </section>
      )}

      {step === 'record' && (
        <section className="card-surface flex flex-col items-center gap-5 p-6 text-center">
          <div className="flex flex-wrap justify-center gap-2">
            {exerciseWords.map((w) => (
              <span
                key={w}
                className="term-font rounded-full bg-accent-soft px-4 py-1.5 text-[20px] text-accent"
              >
                {w}
              </span>
            ))}
          </div>
          <p className="text-[14px] text-muted">{MODE_INFO[mode].rule}</p>
          <Countdown left={left} total={MAX_SECONDS} />
          <div className="flex items-center gap-2 text-[13px] text-danger">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" />
            {recorder.state === 'asking' ? 'Autorise le micro…' : 'Enregistrement en cours'}
          </div>
          <button
            className="btn h-16 w-16 rounded-full bg-danger p-0 text-white shadow-soft"
            onClick={recorder.stop}
            aria-label="Arrêter l’enregistrement"
            disabled={recorder.state !== 'recording'}
          >
            <Square size={22} fill="currentColor" />
          </button>
          <p className="text-[12.5px] text-muted">
            L’enregistrement s’arrête tout seul à 2 minutes.
          </p>
        </section>
      )}

      {step === 'review' && (
        <section className="card-surface space-y-4 p-5 sm:p-6">
          <h2 className="text-[17px] font-semibold">Réécoute-toi</h2>
          <p className="flex items-center gap-1.5 text-[14px] text-muted">
            <Clock size={15} /> {mmss(recorder.elapsed)} enregistrées
          </p>
          {reviewUrl && <audio controls src={reviewUrl} className="w-full" />}
          {error && (
            <div className="rounded-2xl bg-danger/10 p-4 text-[14px]" role="alert">
              <p className="text-danger">{error.message}</p>
              {error.noKey && (
                <Link
                  to="/parametres#ia"
                  className="mt-2 inline-block font-medium text-accent underline"
                >
                  Ajouter une clé Gemini ou Groq
                </Link>
              )}
            </div>
          )}
          {busy && (
            <WaitBar
              expected={Math.round(20 + recorder.elapsed / 4)}
              label="L’IA écoute ton enregistrement, puis te note"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => void submit()} disabled={busy}>
              {busy ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  L’IA t’écoute…
                </>
              ) : (
                <>
                  <Sparkles size={17} /> {online ? 'Faire corriger' : 'Corriger plus tard'}
                </>
              )}
            </button>
            <button
              className="btn-ghost"
              onClick={() => {
                recorder.reset();
                setStep('ready');
              }}
              disabled={busy}
            >
              <RefreshCw size={16} /> Recommencer
            </button>
          </div>
        </section>
      )}

      {step === 'result' && current?.result && <ResultView rec={current} onAgain={again} />}

      {step === 'choose' && !!history?.length && (
        <section className="card-surface p-5 sm:p-6">
          <h2 className="mb-2 text-[16px] font-semibold">Tes derniers exercices</h2>
          <ul className="divide-y divide-line/70">
            {history.map((h) => (
              <li key={h.id} className="flex items-center gap-3 py-2.5">
                <button
                  className="min-w-0 flex-1 text-left"
                  disabled={h.status !== 'done'}
                  onClick={() => {
                    setCurrent(h);
                    setStep('result');
                  }}
                >
                  <span className="block truncate text-[14.5px] font-medium">
                    {MODE_INFO[h.mode].title} · {h.words.join(', ')}
                  </span>
                  <span className="block text-[12.5px] text-muted">
                    {new Date(h.createdAt).toLocaleString('fr-FR', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                    {' · '}
                    {h.status === 'done'
                      ? `${h.result?.score ?? 0}/100`
                      : h.status === 'pending'
                        ? 'en attente de correction'
                        : 'correction impossible'}
                  </span>
                  {h.status === 'error' && h.error && (
                    <span className="block truncate text-[12px] text-danger">{h.error}</span>
                  )}
                </button>
                {h.status !== 'done' && online && (
                  <button
                    className="btn-icon h-9 w-9"
                    aria-label="Réessayer la correction"
                    onClick={() => void processPending()}
                  >
                    <RefreshCw size={16} />
                  </button>
                )}
                <button
                  className="btn-icon h-9 w-9"
                  aria-label="Supprimer cet exercice"
                  onClick={() => void db.recordings.delete(h.id)}
                >
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
