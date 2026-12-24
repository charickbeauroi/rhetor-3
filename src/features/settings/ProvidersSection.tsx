import { useLiveQuery } from 'dexie-react-hooks';
import { Reorder, useDragControls } from 'framer-motion';
import {
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  PauseCircle,
  XCircle,
  CircleSlash,
  KeyRound,
  ExternalLink,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatRelative, todayKey } from '@/lib/dates';
import { plural } from '@/lib/text';
import { db } from '@/db/db';
import type { Provider } from '@/db/types';
import { adapters, getAdapter } from '@/ai/registry';
import { CATALOG, CUSTOM, catalogOf, nextLabel, type CatalogEntry } from '@/ai/catalog';
import { TEST_TIMEOUT_MS, testProvider } from '@/ai/client';
import { create } from 'zustand';
import { extractJson } from '@/ai/json';
import { AIError } from '@/ai/types';
import { Sheet } from '@/components/Sheet';
import { Toggle } from '@/components/Toggle';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { useSession } from '@/app/sessionStore';
import { useOnline, useSettings } from '@/app/hooks';
import { encryptString } from '@/lib/crypto';
import { uid } from '@/lib/id';
import { updateSettings } from '@/db/repo';

function pauseReason(err?: string) {
  if (!err) return '';
  if (/délai/i.test(err)) return ' (trop lente)';
  if (/HTTP 429|quota|RESOURCE_EXHAUSTED/i.test(err)) return ' (quota du jour atteint)';
  if (/HTTP 5\d\d/.test(err)) return ' (IA surchargée)';
  if (/réseau/i.test(err)) return ' (pas de réseau)';
  return '';
}

function status(p: Provider) {
  const now = Date.now();
  if (!p.enabled) return { icon: CircleSlash, label: 'Désactivé', cls: 'text-muted' };
  if (p.invalid) return { icon: XCircle, label: 'Clé invalide', cls: 'text-danger' };
  if (p.pausedUntil && p.pausedUntil > now)
    return {
      icon: PauseCircle,
      label: `En pause${pauseReason(p.lastError)}, reprise ${formatRelative(p.pausedUntil)}`,
      cls: 'text-amber-500',
    };
  return { icon: CheckCircle2, label: 'Actif', cls: 'text-success' };
}

export function IaBadge({ entry, size = 36 }: { entry: CatalogEntry; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-[11px] font-semibold text-white shadow-soft"
      style={{
        width: size,
        height: size,
        background: `linear-gradient(145deg, ${entry.tint}, ${entry.tint}cc)`,
        fontSize: size * (entry.mono.length > 1 ? 0.36 : 0.44),
      }}
      aria-hidden
    >
      {entry.mono}
    </span>
  );
}

/** Résultat du dernier test de chaque clé, affiché sous la clé (propre à cet appareil). */
interface TestResult {
  state: 'pending' | 'ok' | 'warn' | 'error';
  title: string;
  detail?: string;
}
const useTests = create<{
  results: Record<string, TestResult>;
  set: (id: string, r: TestResult | undefined) => void;
}>((set) => ({
  results: {},
  set: (id, r) =>
    set((st) => {
      const results = { ...st.results };
      if (r) results[id] = r;
      else delete results[id];
      return { results };
    }),
}));

const secs = (ms: number) => `${(ms / 1000).toFixed(1).replace('.', ',')} s`;

/** Traduit l'échec d'un test en titre + conseil concret. */
function explainFailure(p: Provider, e: unknown): TestResult {
  const entry = catalogOf(p);
  const isGemini = p.type === 'gemini';
  if (!(e instanceof AIError))
    return {
      state: 'error',
      title: 'Clé verrouillée ou réponse illisible',
      detail:
        'Si tes clés sont protégées par un code, déverrouille-les (au lancement de l’app), puis réessaie.',
    };
  switch (e.kind) {
    case 'timeout':
      return {
        state: 'error',
        title: `Pas de réponse en ${TEST_TIMEOUT_MS / 1000} s`,
        detail: isGemini
          ? 'Ta clé n’est pas refusée, mais Gemini est trop lent ou surchargé. Touche le crayon et choisis le modèle « Flash-Lite », puis reteste. Ajouter une deuxième IA (Groq, Mistral…) évite d’être bloqué.'
          : 'Ta clé n’est pas refusée, mais l’IA est trop lente ou surchargée. Réessaie plus tard, choisis un autre modèle (crayon), ou ajoute une autre IA.',
      };
    case 'auth':
      return {
        state: 'error',
        title: 'Clé refusée',
        detail: `Vérifie que tu as copié la clé en entier, sans espace avant ou après. Sinon, crée une nouvelle clé${entry.keySite ? ` sur ${entry.keySite}` : ''} et colle-la avec le crayon.`,
      };
    case 'quota':
      return {
        state: 'warn',
        title: 'Quota atteint pour le moment',
        detail:
          'La clé est bonne, mais sa limite gratuite est atteinte. Elle refonctionnera après la remise à zéro (souvent le lendemain). Ajoute une autre clé ou une autre IA pour continuer.',
      };
    case 'network':
      return {
        state: 'error',
        title: 'Pas de connexion',
        detail: 'Vérifie ta connexion Internet, puis reteste.',
      };
    case 'server':
      return {
        state: 'warn',
        title: 'IA surchargée',
        detail: 'Le service de l’IA a un problème passager. Réessaie dans quelques minutes.',
      };
    default:
      return {
        state: 'error',
        title: 'L’IA a renvoyé une erreur',
        detail: `${e.message.slice(0, 220)}${/not found|NOT_FOUND|404/i.test(e.message) ? ' — Le modèle n’existe sans doute plus : touche le crayon et choisis-en un autre.' : ''}`,
      };
  }
}

/**
 * Teste une clé (petite requête JSON) et met à jour son état. Le résultat reste affiché
 * sous la clé (vert, ambre ou rouge, avec un conseil) ; un toast le résume aussi.
 */
async function verifyProvider(p: Provider): Promise<boolean> {
  const setResult = useTests.getState().set;
  setResult(p.id, { state: 'pending', title: 'Test en cours…' });
  const t0 = performance.now();
  try {
    const text = await testProvider(p);
    extractJson(text);
    const ms = performance.now() - t0;
    await db.providers.update(p.id, {
      invalid: false,
      pausedUntil: undefined,
      lastError: undefined,
    });
    const slow = ms > 10_000;
    setResult(p.id, {
      state: slow ? 'warn' : 'ok',
      title: `Clé valide · réponse en ${secs(ms)}`,
      detail: slow
        ? p.type === 'gemini'
          ? 'Ça fonctionne, mais lentement. Pour des cartes plus rapides, choisis le modèle « Flash-Lite » (crayon).'
          : 'Ça fonctionne, mais lentement. Un autre modèle (crayon) ou une autre IA serait plus rapide.'
        : undefined,
    });
    toast(`✓ Clé valide · ${p.label}`, { tone: 'succes' });
    return true;
  } catch (e) {
    const r = explainFailure(p, e);
    if (e instanceof AIError && e.kind === 'auth')
      await db.providers.update(p.id, { invalid: true, lastError: e.message });
    setResult(p.id, r);
    toast(`${p.label} : ${r.title}`, { tone: 'erreur', duration: 6000 });
    return false;
  }
}

const RESULT_STYLE: Record<TestResult['state'], { box: string; icon: typeof CheckCircle2 }> = {
  pending: { box: 'border-line bg-accent-soft/40 text-muted', icon: Loader2 },
  ok: { box: 'border-success/30 bg-success/10 text-success', icon: CheckCircle2 },
  warn: { box: 'border-amber-500/30 bg-amber-500/10 text-amber-600', icon: PauseCircle },
  error: { box: 'border-danger/30 bg-danger/10 text-danger', icon: XCircle },
};

/** Encadré du résultat du test, sous la clé. */
function TestPanel({ id }: { id: string }) {
  const r = useTests((s) => s.results[id]);
  const clear = useTests((s) => s.set);
  if (!r) return null;
  const st = RESULT_STYLE[r.state];
  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-3 ml-9 mr-2 flex gap-2.5 rounded-xl border px-3 py-2.5 ${st.box}`}
    >
      <st.icon
        size={18}
        className={`mt-px shrink-0 ${r.state === 'pending' ? 'animate-spin' : ''}`}
      />
      <div className="min-w-0 flex-1">
        <div className="text-[14px] font-semibold">{r.title}</div>
        {r.detail && <p className="mt-0.5 text-[13px] leading-snug text-ink/80">{r.detail}</p>}
      </div>
      {r.state !== 'pending' && (
        <button
          className="-mr-1 -mt-1 h-7 w-7 shrink-0 rounded-full text-[16px] leading-none opacity-60 hover:opacity-100"
          onClick={() => clear(id, undefined)}
          aria-label="Masquer le résultat du test"
        >
          ×
        </button>
      )}
    </div>
  );
}

function Row({ p, onEdit }: { p: Provider; onEdit: () => void }) {
  const controls = useDragControls();
  const st = status(p);
  const online = useOnline();
  const entry = catalogOf(p);
  const testing = useTests((s) => s.results[p.id]?.state === 'pending');
  const test = () => void verifyProvider(p);
  return (
    <Reorder.Item
      value={p}
      dragListener={false}
      dragControls={controls}
      className="bg-surface"
      whileDrag={{ scale: 1.02, boxShadow: '0 12px 30px rgb(0 0 0 / 0.15)', zIndex: 5 }}
    >
      <div className="flex items-center gap-2 py-3 pl-1 pr-2">
        <button
          className="flex h-11 w-7 shrink-0 cursor-grab touch-none items-center justify-center text-muted/70 active:cursor-grabbing"
          onPointerDown={(e) => controls.start(e)}
          aria-label={`Déplacer ${p.label}`}
        >
          <GripVertical size={18} />
        </button>
        <IaBadge entry={entry} size={34} />
        <div className="ml-1 min-w-0 flex-1">
          <div className="truncate text-[15px] font-medium">{p.label}</div>
          <div className={`flex items-center gap-1 text-[12px] ${st.cls}`} title={p.lastError}>
            <st.icon size={13} className="shrink-0" /> <span className="truncate">{st.label}</span>
          </div>
          <div className="truncate text-[12px] tabular-nums text-muted/80">
            {plural(p.usage?.date === todayKey() ? p.usage.calls : 0, 'appel')} aujourd’hui ·{' '}
            {p.model}
          </div>
        </div>
        <button
          className="btn-ghost min-h-[40px] shrink-0 px-2.5 text-[13px] text-accent"
          onClick={test}
          disabled={testing || !online}
        >
          {testing ? 'Test…' : 'Tester'}
        </button>
        <button className="btn-icon shrink-0" onClick={onEdit} aria-label={`Modifier ${p.label}`}>
          <Pencil size={17} />
        </button>
      </div>
      <TestPanel id={p.id} />
    </Reorder.Item>
  );
}

/** Où et comment obtenir la clé de l'IA choisie : un vrai bouton et trois étapes. */
export function KeyHelp({ entry }: { entry: CatalogEntry }) {
  const short = entry.name.replace(/^Google /, '');
  return (
    <div className="rounded-2xl bg-accent-soft/60 p-4">
      <a href={entry.keyUrl} target="_blank" rel="noreferrer" className="btn-primary w-full">
        <KeyRound size={17} /> Obtenir ma clé {short} <ExternalLink size={15} />
      </a>
      <p className="mt-2 text-center text-[12px] text-muted">
        S’ouvre dans un nouvel onglet · {entry.keySite} · gratuit
      </p>
      {entry.keySteps.length > 0 && (
        <ol className="mt-3 space-y-2">
          {entry.keySteps.map((st, i) => (
            <li key={i} className="flex gap-2.5 text-[13.5px] leading-snug">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-bold text-accent">
                {i + 1}
              </span>
              <span>{st}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Étape 1 : choisir l'IA. */
function Picker({ existing, onPick }: { existing: Provider[]; onPick: (e: CatalogEntry) => void }) {
  const count = (e: CatalogEntry) => existing.filter((p) => catalogOf(p).id === e.id).length;
  return (
    <div className="space-y-2">
      <p className="mb-3 text-[14px] leading-relaxed text-muted">
        Toutes ces IA ont une offre gratuite. Tu peux ajouter plusieurs clés de la même IA (par
        exemple plusieurs comptes Gemini) : l’app passe toute seule à la suivante quand l’une
        atteint sa limite gratuite.
      </p>
      {CATALOG.map((e) => {
        const n = count(e);
        return (
          <button
            key={e.id}
            type="button"
            onClick={() => onPick(e)}
            className="flex w-full items-center gap-3 rounded-2xl border border-line bg-surface p-3 text-left transition hover:border-accent/40 hover:shadow-soft active:scale-[0.99]"
          >
            <IaBadge entry={e} size={42} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{e.name}</span>
              <span className="block text-[12.5px] leading-snug text-muted">{e.free}</span>
            </span>
            {n > 0 && (
              <span className="shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-[12px] font-medium text-accent">
                {n === 1 ? '1 clé' : `${n} clés`} · + autre
              </span>
            )}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => onPick(CUSTOM)}
        className="flex w-full items-center gap-3 rounded-2xl border border-dashed border-line p-3 text-left text-muted transition hover:border-accent/40"
      >
        <IaBadge entry={CUSTOM} size={42} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">{CUSTOM.name}</span>
          <span className="block text-[12.5px] leading-snug">
            OpenAI, DeepSeek, Claude… (payants) ou toute IA compatible
          </span>
        </span>
      </button>
    </div>
  );
}

function Editor({
  initial,
  existing,
  onClose,
}: {
  initial: Provider | null;
  existing: Provider[];
  onClose: () => void;
}) {
  const settings = useSettings();
  const cryptoKey = useSession((s) => s.cryptoKey);
  const isNew = !initial?.id;
  const [entry, setEntry] = useState<CatalogEntry | null>(initial ? catalogOf(initial) : null);
  const [p, setP] = useState<Provider>(
    initial ?? {
      id: '',
      label: '',
      type: 'gemini',
      model: '',
      apiKey: '',
      priority: 0,
      enabled: true,
    },
  );
  const [keyText, setKeyText] = useState(
    initial && !initial.apiKey.startsWith('enc:') ? initial.apiKey : '',
  );
  const [show, setShow] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const encrypted = !!settings.encryption;
  const custom = entry?.id === 'custom';

  const pick = (e: CatalogEntry) => {
    setEntry(e);
    setP((cur) => ({
      ...cur,
      catalogId: e.id === 'custom' ? undefined : e.id,
      type: e.type,
      baseUrl: e.baseUrl,
      model: e.models[0]?.id ?? '',
      label: e.id === 'custom' ? '' : nextLabel(e, existing),
    }));
    setAdvanced(e.id === 'custom');
  };

  const save = async () => {
    if (!entry) return;
    if (!p.label.trim()) return toast('Donne un nom à cette clé.', { tone: 'erreur' });
    if (!p.model.trim()) return toast('Indique le modèle.', { tone: 'erreur' });
    if (getAdapter(p.type).needsBaseUrl && !p.baseUrl?.trim())
      return toast('Indique l’adresse de l’API.', { tone: 'erreur' });
    let apiKey = p.apiKey;
    if (keyText.trim()) {
      if (encrypted) {
        if (!cryptoKey) return toast('Déverrouille d’abord tes clés (code).', { tone: 'erreur' });
        apiKey = await encryptString(cryptoKey, keyText.trim());
      } else apiKey = keyText.trim();
    }
    if (!apiKey) return toast('Colle ta clé API.', { tone: 'erreur' });
    if (isNew) {
      const plain = keyText.trim();
      if (existing.some((x) => x.apiKey === plain || x.apiKey === apiKey))
        return toast('Cette clé est déjà enregistrée.', { tone: 'erreur' });
    }
    const count = await db.providers.count();
    const saved: Provider = {
      ...p,
      label: p.label.trim(),
      id: p.id || uid(),
      apiKey,
      priority: isNew ? count : p.priority,
      invalid: keyText.trim() ? false : p.invalid,
      pausedUntil: keyText.trim() ? undefined : p.pausedUntil,
    };
    await db.providers.put(saved);
    const changed =
      isNew ||
      (!!keyText.trim() && keyText.trim() !== initial?.apiKey) ||
      p.model !== initial?.model ||
      p.baseUrl !== initial?.baseUrl;
    onClose();
    // Clé ajoutée sans chiffrement : on invite à la protéger par un code.
    if (isNew && !encrypted)
      setTimeout(
        () =>
          toast('Protège tes clés par un code : elles seront chiffrées sur cet appareil.', {
            duration: 9000,
            action: {
              label: 'Protéger',
              run: () =>
                void import('@/app/router').then((m) =>
                  m.router.navigate('/parametres?proteger=1#securite'),
                ),
            },
          }),
        2600,
      );
    // Test automatique de la clé (nouvelle ou modifiée), en arrière-plan.
    if (changed && navigator.onLine) {
      toast(`Clé « ${saved.label} » enregistrée · test en cours…`);
      void verifyProvider(saved);
    } else
      toast(isNew ? `Clé « ${saved.label} » ajoutée` : 'Modifications enregistrées', {
        tone: 'succes',
      });
  };

  const remove = async () => {
    if (
      !(await confirmDialog({
        title: `Supprimer « ${p.label} » ?`,
        message: 'La clé sera effacée de cet appareil.',
        confirmLabel: 'Supprimer',
        danger: true,
      }))
    )
      return;
    await db.providers.delete(p.id);
    onClose();
  };

  const title = !entry
    ? 'Ajouter une IA'
    : isNew
      ? `Nouvelle clé ${entry.name}`
      : 'Modifier la clé';

  return (
    <Sheet
      open
      onClose={onClose}
      title={title}
      footer={
        entry ? (
          <div className="flex gap-3">
            {!isNew && (
              <button
                className="btn shrink-0 bg-danger/10 px-4 text-danger"
                onClick={remove}
                aria-label="Supprimer cette clé"
              >
                <Trash2 size={18} />
              </button>
            )}
            <button className="btn-primary flex-1" onClick={save}>
              Enregistrer
            </button>
          </div>
        ) : undefined
      }
    >
      {!entry ? (
        <Picker existing={existing} onPick={pick} />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-2xl bg-ink/[0.035] p-3">
            <IaBadge entry={entry} size={42} />
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold">{entry.name}</div>
              <div className="text-[12.5px] leading-snug text-muted">{entry.free}</div>
            </div>
            {isNew && (
              <button
                className="btn-ghost shrink-0 px-3 text-[13px] text-accent"
                onClick={() => setEntry(null)}
              >
                Changer
              </button>
            )}
          </div>

          {custom && (
            <div>
              <span className="label">Type d’API</span>
              <div className="flex flex-wrap gap-2">
                {Object.values(adapters).map((a) => (
                  <button
                    key={a.type}
                    className="chip"
                    aria-pressed={p.type === a.type}
                    onClick={() =>
                      setP({
                        ...p,
                        type: a.type as Provider['type'],
                        baseUrl: a.needsBaseUrl ? p.baseUrl : undefined,
                      })
                    }
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {entry.keyUrl && <KeyHelp entry={entry} />}

          <div>
            <div className="mb-2">
              <label className="label mb-0" htmlFor="pk">
                Clé API{' '}
                {!isNew && <span className="font-normal">(laisser vide pour conserver)</span>}
              </label>
            </div>
            <div className="relative">
              <input
                id="pk"
                className="input pr-12 font-mono text-[13px]"
                type={show ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={keyText}
                onChange={(e) => setKeyText(e.target.value)}
                placeholder={!isNew ? '••••••••' : 'Colle ta clé ici'}
              />
              <button
                type="button"
                className="btn-icon absolute right-0 top-0"
                onClick={() => setShow(!show)}
                aria-label={show ? 'Masquer la clé' : 'Afficher la clé'}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
              Elle reste sur tes appareils{encrypted ? ', chiffrée par ton code' : ''} et n’est
              envoyée qu’à {custom ? 'cette IA' : entry.name}.
            </p>
          </div>

          <div>
            <label className="label" htmlFor="pl">
              Nom de la clé
            </label>
            <input
              id="pl"
              className="input"
              value={p.label}
              onChange={(e) => setP({ ...p, label: e.target.value })}
              placeholder="ex. Gemini perso"
            />
          </div>

          {!custom && (
            <button
              type="button"
              className="flex w-full items-center justify-between text-[14px] font-medium text-muted"
              onClick={() => setAdvanced(!advanced)}
              aria-expanded={advanced}
            >
              Options avancées
              <ChevronDown
                size={17}
                className={`transition-transform ${advanced ? 'rotate-180' : ''}`}
              />
            </button>
          )}

          {advanced && (
            <div className="space-y-4">
              {entry.models.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {entry.models.map((m) => (
                    <button
                      key={m.id}
                      className="chip"
                      aria-pressed={p.model === m.id}
                      onClick={() => setP({ ...p, model: m.id })}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}
              {custom && getAdapter(p.type).needsBaseUrl && (
                <div>
                  <label className="label" htmlFor="pb">
                    Adresse de l’API
                  </label>
                  <input
                    id="pb"
                    className="input font-mono text-[13px]"
                    value={p.baseUrl ?? ''}
                    onChange={(e) => setP({ ...p, baseUrl: e.target.value })}
                    placeholder="https://api.exemple.com/v1"
                  />
                </div>
              )}
              <div>
                <label className="label" htmlFor="pm">
                  Modèle
                </label>
                <input
                  id="pm"
                  className="input font-mono text-[13px]"
                  value={p.model}
                  onChange={(e) => setP({ ...p, model: e.target.value })}
                  placeholder="nom-du-modèle"
                />
              </div>
            </div>
          )}

          <Toggle
            label="Activée"
            checked={p.enabled}
            onChange={(v) => setP({ ...p, enabled: v })}
          />
        </div>
      )}
    </Sheet>
  );
}

export function ProvidersSection() {
  const providers = useLiveQuery(() => db.providers.orderBy('priority').toArray(), []);
  const settings = useSettings();
  const [editing, setEditing] = useState<Provider | null | 'new'>(null);

  const [list, setList] = useState<Provider[]>([]);
  useEffect(() => {
    if (providers) setList(providers);
  }, [providers]);
  const reorder = (next: Provider[]) => {
    setList(next);
    void db.transaction('rw', db.providers, async () => {
      for (let i = 0; i < next.length; i++) await db.providers.update(next[i].id, { priority: i });
    });
  };

  return (
    <div>
      <div className="mb-4 flex gap-3 rounded-2xl bg-accent-soft/60 p-4 text-[14px] leading-relaxed">
        <KeyRound size={18} className="mt-0.5 shrink-0 text-accent" />
        <div>
          <b>Rhetor III utilise tes propres clés IA.</b> Elles restent sur tes appareils (chiffrées
          par ton code si tu l’actives) et ne servent qu’à toi : c’est ton quota, souvent gratuit,
          qui est utilisé. Mets-en 2 ou 3 : si l’une atteint sa limite, Rhetor III passe tout seul à
          la suivante, dans l’ordre ci-dessous.{' '}
          <Link to="/guide" className="text-accent underline">
            Où obtenir une clé ?
          </Link>
        </div>
      </div>
      {list.length > 0 && (
        <Reorder.Group
          axis="y"
          values={list}
          onReorder={reorder}
          className="divide-y divide-line overflow-hidden rounded-2xl border border-line"
        >
          {list.map((p) => (
            <Row key={p.id} p={p} onEdit={() => setEditing(p)} />
          ))}
        </Reorder.Group>
      )}
      <button className="btn-soft mt-3 w-full" onClick={() => setEditing('new')}>
        <Plus size={18} /> {list.length ? 'Ajouter une IA ou une autre clé' : 'Ajouter une IA'}
      </button>
      <div className="mt-5">
        <label className="label flex justify-between" htmlFor="qp">
          Pause après quota atteint{' '}
          <span className="font-semibold text-ink">{settings.quotaPauseHours} h</span>
        </label>
        <input
          id="qp"
          type="range"
          min={1}
          max={24}
          value={settings.quotaPauseHours}
          onChange={(e) => updateSettings({ quotaPauseHours: Number(e.target.value) })}
          className="w-full accent-[rgb(var(--accent))]"
        />
      </div>
      {editing && (
        <Editor
          initial={editing === 'new' ? null : editing}
          existing={list}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
