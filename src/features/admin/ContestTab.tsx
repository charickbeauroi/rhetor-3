import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bot, Check, Flag, Loader2, PenLine, RefreshCw, Trophy, XCircle } from 'lucide-react';
import { Segmented } from '@/components/Segmented';
import { Sheet } from '@/components/Sheet';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import {
  contestApi,
  ContestError,
  SCOPE_LABEL,
  THIS_APP,
  type AdminExam,
  type AdminExams,
  type AppId,
  type ExamQuestion,
} from '@/features/contest/contest';

const COUNT = 10;
const errText = (e: unknown) => (e instanceof ContestError ? e.message : 'Action impossible.');

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const frDay = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('fr-FR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
const blank = (): ExamQuestion => ({ q: '', choices: ['', '', '', ''], answer: 0, why: '' });

/** Espace équipe : calendrier des examens du concours général, écriture, relecture, signalements. */
export function ContestTab() {
  const [app, setApp] = useState<AppId>(THIS_APP);
  const [data, setData] = useState<AdminExams | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await contestApi.adminExams(app));
    } catch (e) {
      setError(errText(e));
    }
  }, [app]);

  useEffect(() => {
    setData(null);
    void load();
  }, [load]);

  const days = useMemo(() => {
    if (!data) return [];
    const list: string[] = [];
    for (let i = -7; i <= 14; i++) list.push(addDays(data.today, i));
    return list.reverse();
  }, [data]);

  const byDay = useMemo(() => new Map((data?.exams ?? []).map((e) => [e.day, e])), [data]);
  const reportsOf = (day: string) => (data?.reports ?? []).filter((r) => r.day === day);

  return (
    <div className="space-y-5">
      <p className="text-[14px] text-muted">
        Chaque jour, un examen par app, le même pour tout le monde. Écris-le toi-même à l’avance, ou
        laisse l’IA : elle prépare l’examen du lendemain, que tu peux relire et corriger.
      </p>
      <Segmented<AppId>
        label="App"
        value={app}
        onChange={setApp}
        options={(['r1', 'r2', 'r3'] as AppId[]).map((a) => ({ value: a, label: SCOPE_LABEL[a] }))}
      />
      {error ? (
        <div className="card-surface p-5 text-center text-[14px] text-muted">
          {error}
          <button className="btn-soft mx-auto mt-3" onClick={() => void load()}>
            <RefreshCw size={15} /> Réessayer
          </button>
        </div>
      ) : !data ? (
        <p className="flex items-center gap-2 text-[14px] text-muted">
          <Loader2 size={16} className="animate-spin" /> Chargement…
        </p>
      ) : (
        <ul className="card-surface divide-y divide-line overflow-hidden">
          {days.map((day) => {
            const e = byDay.get(day);
            const reps = reportsOf(day).length;
            const isToday = day === data.today;
            const past = day < data.today;
            return (
              <li key={day}>
                <button
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-ink/[0.03] ${isToday ? 'bg-accent-soft/60' : ''}`}
                  onClick={() => setOpen(day)}
                >
                  <span className="w-28 shrink-0 text-[14px] font-medium capitalize">
                    {isToday ? 'Aujourd’hui' : frDay(day)}
                  </span>
                  <span className="flex flex-1 flex-wrap items-center gap-1.5 text-[12.5px]">
                    <StatusChip e={e} past={past} />
                    {!!e?.players && (
                      <span className="chip text-[12px]">
                        <Trophy size={12} /> {e.players}
                      </span>
                    )}
                    {reps > 0 && (
                      <span className="chip text-[12px] text-danger">
                        <Flag size={12} /> {reps}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {data && open && (
        <DaySheet
          app={app}
          day={open}
          today={data.today}
          exam={byDay.get(open)}
          reports={reportsOf(open)}
          onClose={() => setOpen(null)}
          onChanged={() => void load()}
        />
      )}
    </div>
  );
}

function StatusChip({ e, past }: { e?: AdminExam; past: boolean }) {
  if (!e)
    return (
      <span className="chip text-[12px]">
        {past ? (
          'Pas d’examen'
        ) : (
          <>
            <Bot size={12} /> IA automatique
          </>
        )}
      </span>
    );
  if (e.status === 'generating')
    return (
      <span className="chip text-[12px]">
        <Loader2 size={12} className="animate-spin" /> En préparation
      </span>
    );
  if (e.status === 'failed')
    return (
      <span className="chip text-[12px] text-danger">
        <XCircle size={12} /> Échec de l’IA
      </span>
    );
  return e.source === 'equipe' ? (
    <span className="chip chip-on text-[12px]">
      <PenLine size={12} /> Écrit par l’équipe
    </span>
  ) : (
    <span className="chip text-[12px]">
      <Bot size={12} /> Écrit par l’IA
    </span>
  );
}

function DaySheet({
  app,
  day,
  today,
  exam,
  reports,
  onClose,
  onChanged,
}: {
  app: AppId;
  day: string;
  today: string;
  exam?: AdminExam;
  reports: { idx: number; note: string }[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const started = (exam?.players ?? 0) > 0;
  const editable = day >= today && !started;
  const [qs, setQs] = useState<ExamQuestion[]>(() =>
    exam?.questions?.length === COUNT
      ? exam.questions.map((q) => ({ ...q, choices: [...q.choices] }))
      : Array.from({ length: COUNT }, blank),
  );
  const [busy, setBusy] = useState(false);

  const patch = (i: number, p: Partial<ExamQuestion>) =>
    setQs((list) => list.map((q, k) => (k === i ? { ...q, ...p } : q)));

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      toast(ok, { tone: 'succes' });
      onChanged();
      onClose();
    } catch (e) {
      toast(errText(e), { duration: 6000 });
    } finally {
      setBusy(false);
    }
  };

  const cancel = async (i: number) => {
    if (
      !(await confirmDialog({
        title: `Annuler la question ${i + 1} ?`,
        message:
          'Elle ne rapportera plus de points à personne et le classement du jour sera recalculé.',
        confirmLabel: 'Annuler la question',
        danger: true,
      }))
    )
      return;
    await run(() => contestApi.cancelQuestion(app, day, i), 'Question annulée, points recalculés.');
  };

  return (
    <Sheet
      open
      wide
      onClose={onClose}
      title={`${SCOPE_LABEL[app]} · ${day === today ? 'aujourd’hui' : frDay(day)}`}
      footer={
        editable ? (
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              className="btn-soft flex-1"
              disabled={busy}
              onClick={() =>
                void run(
                  () => contestApi.autoExam(app, day),
                  'L’IA prépare cet examen (environ 30 secondes).',
                )
              }
            >
              <Bot size={16} /> {exam ? 'Rendre à l’IA (refaire)' : 'Laisser l’IA'}
            </button>
            <button
              className="btn-primary flex-1"
              disabled={busy}
              onClick={() =>
                void run(() => contestApi.saveExam(app, day, qs), 'Examen enregistré.')
              }
            >
              <Check size={16} /> Enregistrer cet examen
            </button>
          </div>
        ) : undefined
      }
    >
      {exam?.status === 'failed' && (
        <p className="mb-3 rounded-2xl bg-danger/10 p-3 text-[13px] text-danger">
          L’IA n’a pas réussi ({exam.error}). Écris l’examen ou relance l’IA.
        </p>
      )}
      {exam?.status === 'generating' && (
        <p className="mb-3 text-[13.5px] text-muted">L’IA prépare cet examen…</p>
      )}
      {started && (
        <p className="mb-3 text-[13.5px] text-muted">
          {exam?.players} joueur(s) ont commencé : l’examen ne peut plus être modifié. En cas
          d’erreur, annule la question.
        </p>
      )}
      <ol className="space-y-4">
        {qs.map((q, i) => {
          const reps = reports.filter((r) => r.idx === i);
          return (
            <li
              key={i}
              className={`rounded-2xl border p-4 ${q.canceled ? 'border-line opacity-60' : 'border-line'}`}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold text-muted">
                  Question {i + 1}
                  {q.canceled ? ' · annulée' : ''}
                </span>
                {!editable && !q.canceled && exam?.questions && (
                  <button className="text-[12.5px] text-danger" onClick={() => void cancel(i)}>
                    Annuler la question
                  </button>
                )}
              </div>
              {editable ? (
                <>
                  <textarea
                    className="input min-h-[60px] w-full text-[14.5px]"
                    value={q.q}
                    maxLength={300}
                    placeholder="Énoncé de la question"
                    onChange={(e) => patch(i, { q: e.target.value })}
                  />
                  <div className="mt-2 space-y-1.5">
                    {q.choices.map((c, k) => (
                      <label key={k} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`ans-${i}`}
                          checked={q.answer === k}
                          onChange={() => patch(i, { answer: k })}
                          aria-label={`Bonne réponse : choix ${k + 1}`}
                        />
                        <input
                          className={`input flex-1 text-[14px] ${q.answer === k ? 'border-success' : ''}`}
                          value={c}
                          maxLength={160}
                          placeholder={`Choix ${k + 1}${q.answer === k ? ' (bonne réponse)' : ''}`}
                          onChange={(e) =>
                            patch(i, {
                              choices: q.choices.map((x, j) => (j === k ? e.target.value : x)),
                            })
                          }
                        />
                      </label>
                    ))}
                  </div>
                  <input
                    className="input mt-2 w-full text-[13.5px]"
                    value={q.why}
                    maxLength={300}
                    placeholder="Explication (une phrase, facultatif)"
                    onChange={(e) => patch(i, { why: e.target.value })}
                  />
                </>
              ) : (
                <>
                  <p className="text-[14.5px] font-medium">{q.q || '—'}</p>
                  <ul className="mt-1.5 space-y-0.5 text-[14px]">
                    {q.choices.map((c, k) => (
                      <li
                        key={k}
                        className={k === q.answer ? 'font-semibold text-success' : 'text-muted'}
                      >
                        {k === q.answer ? '✓ ' : '· '}
                        {c}
                      </li>
                    ))}
                  </ul>
                  {q.why && <p className="mt-1.5 text-[13px] text-muted">{q.why}</p>}
                </>
              )}
              {reps.length > 0 && (
                <div className="mt-3 rounded-xl bg-danger/10 p-3 text-[13px]">
                  <div className="flex items-center gap-1.5 font-semibold text-danger">
                    <Flag size={13} /> {reps.length} signalement(s)
                  </div>
                  {reps
                    .filter((r) => r.note)
                    .map((r, k) => (
                      <p key={k} className="mt-1 text-ink/80">
                        « {r.note} »
                      </p>
                    ))}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </Sheet>
  );
}
