import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, Check, Inbox, Loader2, Megaphone, RefreshCw, Send, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { Segmented } from '@/components/Segmented';
import { Toggle } from '@/components/Toggle';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import {
  contestApi,
  ContestError,
  SCOPE_LABEL,
  type AdminAnnouncement,
  type AppErrorRow,
  type AppId,
  type FeedbackMessage,
} from '@/features/contest/contest';
import { useAccess } from '@/sync/access';

type View = 'annonces' | 'recus' | 'erreurs';
const APPS: AppId[] = ['r1', 'r2', 'r3'];
const KIND_LABEL = { probleme: 'Problème', idee: 'Idée', question: 'Question' } as const;
const when = (t: number) =>
  new Date(t).toLocaleString('fr-FR', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
const message = (e: unknown) =>
  e instanceof ContestError ? e.message : 'Une erreur est survenue. Réessaie.';

function useList<T>(load: () => Promise<T[]>) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const reload = useCallback(async () => {
    setBusy(true);
    try {
      setItems(await load());
      setError(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }, [load]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { items, error, busy, reload };
}

function Header({ title, busy, onReload }: { title: string; busy: boolean; onReload: () => void }) {
  return (
    <div className="mb-3 flex items-center gap-3">
      <h2 className="flex-1 text-[16px] font-semibold">{title}</h2>
      <button className="btn-icon" onClick={onReload} aria-label="Actualiser" disabled={busy}>
        <RefreshCw size={18} className={busy ? 'animate-spin' : ''} />
      </button>
    </div>
  );
}

/* ───────────── Annonces : bandeau et notification à tous ───────────── */

const loadAnnounces = () => contestApi.adminAnnounce().then((r) => r.items);

function Announces() {
  const { items, error, busy, reload } = useList<AdminAnnouncement>(loadAnnounces);
  const [apps, setApps] = useState<AppId[]>(APPS);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [url, setUrl] = useState('');
  const [banner, setBanner] = useState(true);
  const [push, setPush] = useState(false);
  const [days, setDays] = useState('7');
  const [sending, setSending] = useState(false);

  const toggleApp = (a: AppId) =>
    setApps((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]));

  const send = async () => {
    if (
      push &&
      !(await confirmDialog({
        title: 'Envoyer la notification ?',
        message: `Elle part sur le téléphone de toutes les personnes abonnées aux rappels (${apps.map((a) => SCOPE_LABEL[a]).join(', ')}). On ne peut pas la reprendre une fois reçue.`,
        confirmLabel: 'Envoyer',
      }))
    )
      return;
    setSending(true);
    try {
      const r = await contestApi.announceCreate({
        apps,
        title: title.trim(),
        body: body.trim(),
        url: url.trim(),
        banner,
        push,
        days: Number(days),
      });
      toast(
        push
          ? `Annonce envoyée. Notifications : ${r.pushTotal} appareils, par lots de 40 toutes les 15 minutes environ.`
          : 'Annonce publiée dans les apps.',
        { tone: 'succes', duration: 7000 },
      );
      setTitle('');
      setBody('');
      setUrl('');
      void reload();
    } catch (e) {
      toast(message(e), { tone: 'erreur' });
    } finally {
      setSending(false);
    }
  };

  const stop = async (a: AdminAnnouncement) => {
    try {
      await contestApi.announceStop(a.id);
      toast('Annonce arrêtée.', { tone: 'succes' });
      void reload();
    } catch (e) {
      toast(message(e), { tone: 'erreur' });
    }
  };

  return (
    <div className="space-y-5">
      <section className="card-surface space-y-4 p-5 sm:p-6">
        <h2 className="text-[16px] font-semibold">Envoyer un message à tous</h2>
        <div>
          <span className="label">Apps</span>
          <div className="flex flex-wrap gap-2">
            {APPS.map((a) => (
              <button
                key={a}
                type="button"
                className={`chip ${apps.includes(a) ? 'chip-on' : ''}`}
                aria-pressed={apps.includes(a)}
                onClick={() => toggleApp(a)}
              >
                {SCOPE_LABEL[a]}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Titre</span>
          <input
            className="input"
            maxLength={80}
            placeholder="Ex. : Concours spécial ce week-end"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="label">Message</span>
          <textarea
            className="input min-h-[96px] resize-y"
            maxLength={500}
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Lien vers une page (facultatif)</span>
            <input
              className="input"
              placeholder="/concours"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="label">Visible pendant (jours)</span>
            <input
              className="input"
              type="number"
              min={1}
              max={60}
              value={days}
              onChange={(e) => setDays(e.target.value)}
            />
          </label>
        </div>
        <div className="space-y-3">
          <Toggle checked={banner} onChange={setBanner} label="Bandeau sur l’accueil des apps" />
          <Toggle
            checked={push}
            onChange={setPush}
            label="Notification sur le téléphone (abonnés aux rappels)"
          />
        </div>
        <button
          className="btn-primary"
          disabled={sending || !apps.length || !title.trim() || !body.trim() || (!banner && !push)}
          onClick={() => void send()}
        >
          {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />} Envoyer
        </button>
      </section>

      <section className="card-surface p-5 sm:p-6">
        <Header title="Annonces envoyées" busy={busy} onReload={() => void reload()} />
        {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
        {items && items.length === 0 && (
          <EmptyState icon={<Megaphone size={26} strokeWidth={1.6} />} title="Aucune annonce" />
        )}
        <ul className="divide-y divide-line/70">
          {items?.map((a) => {
            const live = a.banner && (!a.until || a.until > Date.now());
            return (
              <li key={a.id} className="py-3.5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-[15px] font-semibold">{a.title}</div>
                    <p className="mt-0.5 whitespace-pre-line text-[14px] text-muted">{a.body}</p>
                    <p className="mt-1 text-[12.5px] text-muted">
                      {when(a.createdAt)} · {a.apps.map((x) => SCOPE_LABEL[x]).join(', ')}
                      {a.banner ? ` · bandeau ${live ? 'en cours' : 'terminé'}` : ''}
                      {a.push
                        ? ` · notifications : ${a.pushSent} reçues sur ${a.pushTotal}${a.pushDone ? '' : ' (en cours)'}`
                        : ''}
                    </p>
                  </div>
                  {(live || (a.push && !a.pushDone)) && (
                    <button className="chip shrink-0 text-[13px]" onClick={() => void stop(a)}>
                      Arrêter
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

/* ───────────── Messages reçus (Aide et signalement) ───────────── */

const loadFeedback = () => contestApi.adminFeedback().then((r) => r.messages);

function Received() {
  const { items, error, busy, reload } = useList<FeedbackMessage>(loadFeedback);
  const mark = async (m: FeedbackMessage) => {
    try {
      await contestApi.feedbackDone(m.id, !m.done);
      void reload();
    } catch (e) {
      toast(message(e), { tone: 'erreur' });
    }
  };
  return (
    <section className="card-surface p-5 sm:p-6">
      <Header title="Messages reçus" busy={busy} onReload={() => void reload()} />
      {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
      {items && items.length === 0 && (
        <EmptyState
          icon={<Inbox size={26} strokeWidth={1.6} />}
          title="Aucun message"
          text="Les messages envoyés depuis Paramètres › Aide et signalement arrivent ici."
        />
      )}
      <ul className="divide-y divide-line/70">
        {items?.map((m) => (
          <li key={m.id} className={`py-3.5 ${m.done ? 'opacity-60' : ''}`}>
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="chip chip-on text-[12px]">{KIND_LABEL[m.kind]}</span>
                  <span className="font-medium">{m.name || m.email}</span>
                  <a className="text-accent underline" href={`mailto:${m.email}`}>
                    {m.email}
                  </a>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-[14.5px]">{m.message}</p>
                <p className="mt-1 text-[12px] text-muted">
                  {when(m.at)} · {SCOPE_LABEL[m.app]} · écran {m.page || '/'} ·{' '}
                  <span title={m.ua}>{m.ua.slice(0, 60)}</span>
                </p>
              </div>
              <button
                className={`chip shrink-0 text-[13px] ${m.done ? 'chip-on' : ''}`}
                onClick={() => void mark(m)}
                aria-pressed={m.done}
              >
                <Check size={14} /> {m.done ? 'Traité' : 'Marquer traité'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────────── Erreurs des apps ───────────── */

const loadErrors = () => contestApi.adminErrors().then((r) => r.errors);

function Errors() {
  const { items, error, busy, reload } = useList<AppErrorRow>(loadErrors);
  const [open, setOpen] = useState<string | null>(null);
  const clear = async (fp: string) => {
    if (
      fp === '*' &&
      !(await confirmDialog({
        title: 'Tout effacer ?',
        message:
          'Toutes les erreurs de la liste disparaissent. Celles qui reviennent réapparaîtront.',
        confirmLabel: 'Tout effacer',
        danger: true,
      }))
    )
      return;
    try {
      await contestApi.clearError(fp);
      void reload();
    } catch (e) {
      toast(message(e), { tone: 'erreur' });
    }
  };
  return (
    <section className="card-surface p-5 sm:p-6">
      <Header title="Erreurs des apps" busy={busy} onReload={() => void reload()} />
      <p className="mb-3 text-[13.5px] text-muted">
        Quand une app plante chez quelqu’un, l’erreur arrive ici (une ligne par erreur, avec le
        nombre de fois). Efface-la une fois corrigée.
      </p>
      {error && <p className="rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
      {items && items.length === 0 && (
        <EmptyState icon={<Bug size={26} strokeWidth={1.6} />} title="Aucune erreur signalée" />
      )}
      <ul className="divide-y divide-line/70">
        {items?.map((e) => (
          <li key={e.fp} className="py-3">
            <div className="flex items-start gap-3">
              <button
                className="min-w-0 flex-1 text-left"
                onClick={() => setOpen((o) => (o === e.fp ? null : e.fp))}
                aria-expanded={open === e.fp}
              >
                <div className="font-mono text-[13.5px] font-medium">{e.message}</div>
                <div className="mt-1 text-[12px] text-muted">
                  {SCOPE_LABEL[e.app]} · {e.count} fois · dernière le {when(e.lastAt)} · écran{' '}
                  {e.page || '/'}
                  {e.lastEmail ? ` · ${e.lastEmail}` : ''}
                </div>
              </button>
              <button
                className="btn-icon shrink-0"
                onClick={() => void clear(e.fp)}
                aria-label="Effacer cette erreur"
              >
                <Trash2 size={17} />
              </button>
            </div>
            {open === e.fp && (
              <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-2xl bg-ink/[0.04] p-3 text-[11.5px] leading-relaxed">
                {e.stack || '(pas de détail)'}
                {'\n\n'}
                {e.ua}
                {'\n'}
                {e.version}
              </pre>
            )}
          </li>
        ))}
      </ul>
      {items && items.length > 0 && (
        <button className="btn-ghost mt-2 text-[14px]" onClick={() => void clear('*')}>
          Tout effacer
        </button>
      )}
    </section>
  );
}

/** Espace admin › Messages : annonces à tous, messages reçus et erreurs des apps. */
export function MessagesTab() {
  const perms = useAccess((s) => s.perms);
  const views: { value: View; label: string }[] = [];
  if (perms.series) views.push({ value: 'annonces', label: 'Annonces' });
  if (perms.stats)
    views.push({ value: 'recus', label: 'Reçus' }, { value: 'erreurs', label: 'Erreurs' });
  const [view, setView] = useState<View>(views[0]?.value ?? 'annonces');
  if (!views.length)
    return (
      <p className="card-surface p-5 text-[14px]">
        Cet onglet demande le droit « séries » ou « statistiques ».{' '}
        <Link to="/admin" className="text-accent underline">
          Retour
        </Link>
      </p>
    );
  return (
    <div className="space-y-5">
      {views.length > 1 && (
        <Segmented label="Messages" value={view} onChange={setView} options={views} />
      )}
      {view === 'annonces' && <Announces />}
      {view === 'recus' && <Received />}
      {view === 'erreurs' && <Errors />}
    </div>
  );
}
