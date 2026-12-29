import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, Copy, Loader2, Plus, RefreshCw, TicketPercent, Trash2 } from 'lucide-react';
import { EmptyState } from '@/components/EmptyState';
import { Segmented } from '@/components/Segmented';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { contestApi, ContestError, type PromoCode } from '@/features/contest/contest';

/** Durées d'accès offertes par un code, en jours. */
const DURATIONS = [
  { value: '30', label: '1 mois' },
  { value: '90', label: '3 mois' },
  { value: '180', label: '6 mois' },
  { value: '365', label: '1 an' },
] as const;
type Duration = (typeof DURATIONS)[number]['value'];

const frDate = (t: number) =>
  new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const daysLabel = (d: number) =>
  DURATIONS.find((x) => Number(x.value) === d)?.label ?? `${d} jour${d > 1 ? 's' : ''}`;
const message = (e: unknown) =>
  e instanceof ContestError ? e.message : 'Une erreur est survenue. Réessaie.';

/** État du code : actif, désactivé, expiré ou épuisé. */
function stateOf(c: PromoCode): { label: string; on: boolean } {
  if (!c.active) return { label: 'Désactivé', on: false };
  if (c.endsAt && c.endsAt < Date.now()) return { label: 'Expiré', on: false };
  if (c.used >= c.max) return { label: 'Épuisé', on: false };
  return { label: 'Actif', on: true };
}

function CreateForm({ onCreated }: { onCreated: () => void }) {
  const [code, setCode] = useState('');
  const [days, setDays] = useState<Duration>('365');
  const [max, setMax] = useState('50');
  const [end, setEnd] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const today = new Date().toLocaleDateString('en-CA');

  const create = async () => {
    setBusy(true);
    try {
      const r = await contestApi.promoCreate({
        code: code.trim() || undefined,
        days: Number(days),
        max: Number(max),
        endsAt: end ? new Date(`${end}T23:59:59`).getTime() : null,
        note: note.trim() || undefined,
      });
      toast(`Code ${r.code} créé.`, { tone: 'succes' });
      setCode('');
      setNote('');
      onCreated();
    } catch (e) {
      toast(message(e), { tone: 'erreur' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void create();
      }}
    >
      <label className="block">
        <span className="label">Code</span>
        <input
          className="input font-mono uppercase tracking-[0.08em]"
          placeholder="Laisse vide pour un code au hasard"
          maxLength={24}
          autoCapitalize="characters"
          spellCheck={false}
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
        />
      </label>
      <div>
        <span className="label">Accès offert</span>
        <Segmented
          label="Durée d’accès offerte"
          value={days}
          onChange={setDays}
          options={DURATIONS.map((d) => ({ value: d.value, label: d.label }))}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Nombre maximum d’utilisations</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={100000}
            required
            value={max}
            onChange={(e) => setMax(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="label">Date de fin du code</span>
          <input
            className="input"
            type="date"
            min={today}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
          <span className="mt-1 block text-[12.5px] text-muted">
            {end
              ? `Utilisable jusqu’au ${frDate(new Date(`${end}T12:00`).getTime())} inclus.`
              : 'Vide : sans date de fin.'}
          </span>
        </label>
      </div>
      <label className="block">
        <span className="label">Note (pour l’équipe)</span>
        <input
          className="input"
          placeholder="Ex. : rentrée, école partenaire, influenceur…"
          maxLength={120}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button className="btn-primary w-full sm:w-auto" disabled={busy || !(Number(max) >= 1)}>
        {busy ? <Loader2 size={18} className="animate-spin" /> : <Plus size={18} />} Créer le code
      </button>
    </form>
  );
}

function CodeRow({ c, onChange }: { c: PromoCode; onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const st = stateOf(c);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await fn();
      toast(done, { tone: 'succes' });
      onChange();
    } catch (e) {
      toast(message(e), { tone: 'erreur' });
    } finally {
      setBusy(false);
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.code);
      toast('Code copié.', { tone: 'succes' });
    } catch {
      toast('Copie impossible : sélectionne le code à la main.');
    }
  };
  const remove = async () => {
    if (
      await confirmDialog({
        title: `Supprimer le code ${c.code} ?`,
        message:
          'Le code ne pourra plus être utilisé. Les comptes déjà activés avec ce code gardent leur accès.',
        confirmLabel: 'Supprimer',
        danger: true,
      })
    )
      await run(() => contestApi.promoDelete(c.code), 'Code supprimé.');
  };

  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <button
          className="font-mono text-[16px] font-semibold tracking-[0.08em]"
          onClick={() => void copy()}
          aria-label={`Copier le code ${c.code}`}
        >
          {c.code}
        </button>
        <span className={`chip text-[12.5px] ${st.on ? 'chip-on' : ''}`}>{st.label}</span>
        <span className="flex-1" />
        <button className="btn-icon" onClick={() => void copy()} aria-label="Copier le code">
          <Copy size={17} />
        </button>
        <button
          className="chip text-[13px]"
          disabled={busy}
          onClick={() =>
            void run(
              () => contestApi.promoToggle(c.code, !c.active),
              c.active ? 'Code désactivé.' : 'Code activé.',
            )
          }
        >
          {c.active ? 'Désactiver' : 'Activer'}
        </button>
        <button
          className="btn-icon text-danger"
          disabled={busy}
          onClick={() => void remove()}
          aria-label="Supprimer le code"
        >
          <Trash2 size={17} />
        </button>
      </div>
      <p className="mt-1 text-[13px] text-muted">
        {daysLabel(c.days)} d’accès · {c.used} / {c.max} utilisé{c.used > 1 ? 's' : ''} ·{' '}
        {c.endsAt ? `fin le ${frDate(c.endsAt)}` : 'sans date de fin'}
        {c.note ? ` · ${c.note}` : ''}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/5">
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${Math.min(100, (c.used / c.max) * 100)}%` }}
        />
      </div>
      {c.uses.length > 0 && (
        <>
          <button
            className="mt-2 flex items-center gap-1 text-[13px] font-medium text-accent"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
          >
            <ChevronDown size={15} className={`transition ${open ? 'rotate-180' : ''}`} />
            {open ? 'Masquer' : 'Voir'} qui l’a utilisé
          </button>
          {open && (
            <ul className="mt-2 space-y-1.5 rounded-2xl bg-ink/[0.03] p-3 text-[13.5px]">
              {c.uses.map((u) => (
                <li key={`${u.email}-${u.at}`} className="flex flex-wrap justify-between gap-x-3">
                  <span className="min-w-0 truncate">
                    {u.name || u.email}
                    {u.name && <span className="text-muted"> · {u.email}</span>}
                  </span>
                  <span className="text-muted">
                    le {frDate(u.at)}
                    {u.until ? ` · accès jusqu’au ${frDate(u.until)}` : ''}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </li>
  );
}

/** Espace admin › Codes promo : créer, suivre, désactiver. */
export function PromoTab() {
  const [codes, setCodes] = useState<PromoCode[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCodes((await contestApi.adminPromo()).codes);
      setError(null);
    } catch (e) {
      setError(message(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <section className="card-surface p-5 sm:p-6">
        <h2 className="mb-1 text-[16px] font-semibold">Nouveau code promo</h2>
        <p className="mb-4 text-[13.5px] text-muted">
          La personne écrit le code dans Paramètres › Code promo (ou dans la fenêtre d’activation) :
          son compte est activé, sans paiement, sur Rhetor I, II et III. Un compte ne peut utiliser
          un même code qu’une fois.
        </p>
        <CreateForm onCreated={() => void load()} />
      </section>

      <section className="card-surface p-5 sm:p-6">
        <div className="mb-1 flex items-center gap-3">
          <h2 className="flex-1 text-[16px] font-semibold">Codes créés</h2>
          <button
            className="btn-icon"
            onClick={() => void load()}
            aria-label="Actualiser"
            disabled={loading}
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
        {error && <p className="mt-3 rounded-2xl bg-ink/5 p-4 text-[14px]">{error}</p>}
        {!error && codes === null && (
          <div className="mt-3 space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-[72px] animate-pulse rounded-2xl bg-ink/5" />
            ))}
          </div>
        )}
        {codes && codes.length === 0 && (
          <EmptyState
            icon={<TicketPercent size={26} strokeWidth={1.6} />}
            title="Aucun code pour le moment"
            text="Crée ton premier code ci-dessus."
          />
        )}
        {codes && codes.length > 0 && (
          <ul className="cascade divide-y divide-line/70">
            {codes.map((c) => (
              <CodeRow key={c.code} c={c} onChange={() => void load()} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
