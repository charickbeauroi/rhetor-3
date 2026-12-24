import { Logo, PURPOSE } from '@/components/Logo';
import { RhetorSuite } from '@/features/suite/RhetorSuite';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Download,
  Eraser,
  FileSpreadsheet,
  Lock,
  RotateCcw,
  Sparkles,
  Upload,
  Trash2,
} from 'lucide-react';
import { useSettings } from '@/app/hooks';
import { useSession } from '@/app/sessionStore';
import { useAuth } from '@/sync/authStore';
import { updateSettings } from '@/db/repo';
import { db } from '@/db/db';
import { Segmented } from '@/components/Segmented';
import { Toggle } from '@/components/Toggle';
import { Sheet } from '@/components/Sheet';
import { confirmDialog } from '@/components/Confirm';
import { toast } from '@/app/toastStore';
import { PALETTES } from '@/styles/palettes';
import { ProvidersSection } from './ProvidersSection';
import { ReminderSection } from './ReminderSection';
import { AccountSection } from './AccountSection';
import { InstallCard } from './InstallCard';
import { ResetDialog, type ResetKind } from './ResetDialog';
import { CardDisplaySection, LimitsSection, TextColorsSection } from './CardSettings';
import {
  deleteAccount,
  exportData,
  importData,
  MAX_BACKUP_BYTES,
  parseBackup,
  wipeAll,
  wipeEverywhere,
  type Backup,
} from '@/db/backup';
import { decryptString } from '@/lib/crypto';
import { enableEncryption } from '@/lib/keyVault';
import { KIND_CHOICE_LABEL, LEVEL_LABEL, LEVELS, plural } from '@/lib/text';
import type { CardKind, ExamMode, ThemeMode } from '@/db/types';

const EXAM_MODES: { value: ExamMode; label: string }[] = [
  { value: 'melange', label: 'Mélange' },
  { value: 'def-terme', label: 'Sens → phrase' },
  { value: 'terme-def', label: 'Phrase → sens' },
  { value: 'trou', label: 'Phrase à trou' },
];

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="mb-3 px-1 text-[13px] font-semibold uppercase tracking-[0.1em] text-muted">
        {title}
      </h2>
      <div className="card-surface p-5">{children}</div>
    </section>
  );
}

function PaletteSection() {
  const s = useSettings();
  const dark =
    s.themeMode === 'sombre' ||
    (s.themeMode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  return (
    <div>
      <span className="label">Palette</span>
      <div
        className="grid grid-cols-4 gap-3 sm:grid-cols-8"
        role="radiogroup"
        aria-label="Palette de couleurs"
      >
        {PALETTES.map((p) => {
          const c = dark ? p.dark : p.light;
          const on = s.palette === p.id;
          return (
            <button
              key={p.id}
              role="radio"
              aria-checked={on}
              onClick={() => updateSettings({ palette: p.id })}
              className="group flex flex-col items-center gap-1.5"
            >
              <span
                className={`relative flex h-12 w-12 items-center justify-center rounded-full transition ${on ? 'ring-2 ring-offset-2 ring-offset-surface' : 'group-hover:scale-105'}`}
                style={{
                  background: `linear-gradient(135deg, ${c.soft} 50%, ${c.accent} 50%)`,
                  ['--tw-ring-color' as string]: c.accent,
                }}
              >
                {on && <Check size={18} className="text-white drop-shadow" />}
              </span>
              <span className="text-[11px] text-muted">{p.name}</span>
            </button>
          );
        })}
      </div>
      {/* Aperçu en direct */}
      <div className="mt-5 flex items-center gap-4 rounded-2xl bg-bg p-4">
        <div className="flex aspect-[3/4] w-20 flex-col items-center justify-center rounded-2xl bg-surface shadow-soft">
          <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[7px] font-semibold uppercase text-accent">
            Mot
          </span>
          <span className="term-font mt-1.5 text-[15px] text-accent">Aménité</span>
        </div>
        <div className="flex-1 space-y-2">
          <div className="h-2.5 w-3/4 rounded-full bg-accent" />
          <div className="h-2.5 w-1/2 rounded-full bg-accent-soft" />
          <div className="h-2.5 w-2/3 rounded-full bg-accent2" />
        </div>
      </div>
    </div>
  );
}

function SecuritySection() {
  const s = useSettings();
  const cryptoKey = useSession((st) => st.cryptoKey);
  const [open, setOpen] = useState(false);
  // Arrivée depuis l'invitation « Protège tes clés » : on ouvre directement le choix du code.
  const [sp, setSp] = useSearchParams();
  useEffect(() => {
    if (!sp.has('proteger')) return;
    setOpen(true);
    sp.delete('proteger');
    setSp(sp, { replace: true });
  }, [sp, setSp]);
  const [a, setA] = useState('');
  const [b, setB] = useState('');

  const enable = async () => {
    if (a.length < 4)
      return toast('Le code doit contenir au moins 4 caractères.', { tone: 'erreur' });
    if (a !== b) return toast('Les codes ne correspondent pas.', { tone: 'erreur' });
    await enableEncryption(a);
    setOpen(false);
    setA('');
    setB('');
    toast('Clés chiffrées. Le code sera demandé au lancement.', { tone: 'succes' });
  };

  const disable = async () => {
    if (!cryptoKey)
      return toast('Déverrouille d’abord avec ton code (relance l’app).', { tone: 'erreur' });
    if (
      !(await confirmDialog({
        title: 'Désactiver le chiffrement ?',
        message: 'Les clés seront stockées en clair sur cet appareil.',
        confirmLabel: 'Désactiver',
      }))
    )
      return;
    for (const p of await db.providers.toArray()) {
      await db.providers.update(p.id, { apiKey: await decryptString(cryptoKey, p.apiKey) });
    }
    const cur = await db.settings.get('main');
    if (cur) {
      delete cur.encryption;
      await db.settings.put(cur);
    }
    toast('Chiffrement désactivé');
  };

  return (
    <>
      <div className="flex items-center gap-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Lock size={18} />
        </span>
        <div className="flex-1">
          <div className="text-[15px]">Chiffrer les clés par un code</div>
          <div className="text-[13px] text-muted">
            {s.encryption
              ? cryptoKey
                ? 'Activé · déverrouillé'
                : 'Activé · verrouillé'
              : 'AES-GCM, clé dérivée par PBKDF2'}
          </div>
        </div>
        {s.encryption ? (
          <button className="btn-ghost min-h-[38px] px-3 text-[14px]" onClick={disable}>
            Désactiver
          </button>
        ) : (
          <button className="btn-soft min-h-[38px] px-3 text-[14px]" onClick={() => setOpen(true)}>
            Activer
          </button>
        )}
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Choisir un code">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            enable();
          }}
        >
          <p className="text-[14px] text-muted">
            Il sera demandé à chaque lancement pour utiliser l’IA. En cas d’oubli, il faudra
            ressaisir tes clés.
          </p>
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            placeholder="Code"
            value={a}
            onChange={(e) => setA(e.target.value)}
            aria-label="Code"
          />
          <input
            className="input"
            type="password"
            autoComplete="new-password"
            placeholder="Confirmer le code"
            value={b}
            onChange={(e) => setB(e.target.value)}
            aria-label="Confirmer le code"
          />
          <button className="btn-primary w-full">Activer le chiffrement</button>
        </form>
      </Sheet>
    </>
  );
}

function DataSection() {
  const cryptoKey = useSession((s) => s.cryptoKey);
  const s = useSettings();
  const [withKeys, setWithKeys] = useState(false);
  const [pending, setPending] = useState<Backup | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const doExport = async () => {
    if (
      withKeys &&
      !(await confirmDialog({
        title: 'Inclure les clés API ?',
        message:
          'Le fichier contiendra tes clés en clair. Garde-le en lieu sûr et ne le partage pas.',
        confirmLabel: 'Exporter avec les clés',
        danger: true,
      }))
    )
      return;
    const blob = await exportData(withKeys, cryptoKey);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rhetor3-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast('Sauvegarde exportée', { tone: 'succes' });
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    try {
      if (f.size > MAX_BACKUP_BYTES)
        throw new Error('Sauvegarde trop volumineuse (25 Mo au maximum).');
      setPending(parseBackup(await f.text()));
    } catch (e) {
      const big = e instanceof Error && e.message.startsWith('Sauvegarde trop');
      toast(big ? e.message : 'Fichier invalide : ce n’est pas une sauvegarde Rhetor III.', {
        tone: 'erreur',
      });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const doImport = async (mode: 'fusionner' | 'remplacer') => {
    if (!pending) return;
    if (
      mode === 'remplacer' &&
      !(await confirmDialog({
        title: 'Remplacer toute la collection ?',
        message: 'Tes cartes actuelles seront supprimées.',
        confirmLabel: 'Remplacer',
        danger: true,
      }))
    )
      return;
    const r = await importData(pending, mode);
    setPending(null);
    toast(
      `${plural(r.added, 'carte importée', 'cartes importées')}${r.skipped ? ` · ${plural(r.skipped, 'doublon ignoré', 'doublons ignorés')}` : ''}`,
      { tone: 'succes' },
    );
  };

  const account = useAuth((a) => a.account);
  const [reset, setReset] = useState<ResetKind | null>(null);
  const wipe = async (scope: 'device' | 'everywhere' | 'account') => {
    const texts = {
      device: {
        title: 'Effacer cet appareil ?',
        message:
          'Cartes, statistiques, clés et réglages seront supprimés de cet appareil. Ton compte en ligne garde tout : tu le retrouves en te reconnectant.',
        label: 'Effacer cet appareil',
      },
      everywhere: {
        title: 'Tout effacer, y compris en ligne ?',
        message:
          'Toutes tes données de Rhetor III seront supprimées de cet appareil, de ton compte en ligne et de tes autres appareils. Ton compte Rhetor reste ouvert.',
        label: 'Tout effacer',
      },
      account: {
        title: 'Supprimer ton compte ?',
        message:
          'Ton compte Rhetor III et toutes tes données en ligne seront supprimés définitivement, puis cet appareil sera effacé.',
        label: 'Supprimer mon compte',
      },
    }[scope];
    if (
      !(await confirmDialog({
        title: texts.title,
        message: `${texts.message} Pense à exporter une sauvegarde avant.`,
        confirmLabel: texts.label,
        danger: true,
        typeToConfirm: 'EFFACER',
      }))
    )
      return;
    try {
      if (scope === 'device') await wipeAll();
      else if (scope === 'everywhere') await wipeEverywhere();
      else await deleteAccount();
      location.href = '/';
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Suppression impossible.', { tone: 'erreur' });
    }
  };

  const doExcel = async () => {
    try {
      const { exportExcel } = await import('@/features/import/excel');
      const n = await exportExcel();
      toast(`${plural(n, 'carte exportée', 'cartes exportées')} en Excel`);
    } catch {
      toast('Export Excel impossible.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <button className="btn-soft flex-1" onClick={doExport}>
          <Download size={18} /> Exporter (JSON)
        </button>
        <button className="btn-soft flex-1" onClick={() => fileRef.current?.click()}>
          <Upload size={18} /> Importer
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button className="btn-soft flex-1" onClick={doExcel}>
          <FileSpreadsheet size={18} /> Exporter en Excel
        </button>
        <Link to="/importer?onglet=excel" className="btn-soft flex-1">
          <Upload size={18} /> Importer un fichier Excel
        </Link>
      </div>
      <label className="flex items-center gap-2 text-[14px] text-muted">
        <input
          type="checkbox"
          checked={withKeys}
          onChange={(e) => setWithKeys(e.target.checked)}
          className="h-4 w-4 accent-[rgb(var(--accent))]"
        />
        Inclure les clés API dans l’export
      </label>
      {s.lastExportAt && (
        <p className="text-[12px] text-muted">
          Dernier export : {new Date(s.lastExportAt).toLocaleDateString('fr-FR')}
        </p>
      )}
      <button
        className="btn-ghost w-full text-[14px] text-accent"
        onClick={async () => {
          const { installStarterPack } = await import('@/features/starter/starterPack');
          const n = await installStarterPack();
          toast(
            n
              ? `${plural(n, 'carte ajoutée', 'cartes ajoutées')} (Ouvrir et conclure, Enchaîner et nuancer, Hommages et émotion, Prendre la parole)`
              : 'Le pack de départ est déjà dans ta collection.',
            { tone: n ? 'succes' : 'neutre' },
          );
        }}
      >
        <Sparkles size={16} /> Ajouter le pack de départ (40 cartes)
      </button>
      <div className="space-y-2 border-t border-line/70 pt-4">
        <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
          Remettre à zéro
        </p>
        <button
          className="btn-soft w-full justify-start text-left"
          onClick={() => setReset('stats')}
        >
          <RotateCcw size={18} className="shrink-0 text-accent" />
          <span>
            <span className="block font-semibold">Remettre les statistiques à zéro</span>
            <span className="block text-[12.5px] font-normal text-muted">
              Points, niveau, séries, badges. Tes cartes restent.
            </span>
          </span>
        </button>
        <button
          className="btn w-full justify-start bg-danger/10 text-left text-danger"
          onClick={() => setReset('tout')}
        >
          <Eraser size={18} className="shrink-0" />
          <span>
            <span className="block font-semibold">Repartir de zéro</span>
            <span className="block text-[12.5px] font-normal opacity-80">
              Efface toutes tes cartes et tes statistiques. Ton compte et tes réglages restent.
            </span>
          </span>
        </button>
        <ResetDialog kind={reset} onClose={() => setReset(null)} />
      </div>
      <details className="group border-t border-line/70 pt-4">
        <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between text-[13px] font-semibold uppercase tracking-[0.08em] text-muted">
          Options avancées
          <ChevronDown size={16} className="transition group-open:rotate-180" />
        </summary>
        <div className="mt-2 space-y-2">
          <button className="btn w-full bg-danger/10 text-danger" onClick={() => wipe('device')}>
            <Trash2 size={18} /> Effacer cet appareil
          </button>
          {account && (
            <>
              <button
                className="btn w-full bg-danger/10 text-danger"
                onClick={() => wipe('everywhere')}
              >
                <Trash2 size={18} /> Tout effacer, y compris en ligne
              </button>
            </>
          )}
        </div>
      </details>
      <Sheet open={!!pending} onClose={() => setPending(null)} title="Importer une sauvegarde">
        {pending && (
          <div className="space-y-4">
            <p className="text-[15px]">
              {plural(pending.cards.length, 'carte')} trouvée{pending.cards.length > 1 ? 's' : ''}
              {pending.providers?.length ? ` · ${plural(pending.providers.length, 'clé API')}` : ''}
              .
            </p>
            <p className="text-[13px] text-muted">
              Exportée le {new Date(pending.exportedAt).toLocaleDateString('fr-FR')} · schéma v
              {pending.schemaVersion}
            </p>
            <div className="flex gap-3">
              <button className="btn-soft flex-1" onClick={() => doImport('remplacer')}>
                Remplacer
              </button>
              <button className="btn-primary flex-1" onClick={() => doImport('fusionner')}>
                Fusionner
              </button>
            </div>
            <p className="text-[12px] text-muted">
              « Fusionner » ajoute les nouvelles cartes et ignore les doublons.
            </p>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export function SettingsPage() {
  const s = useSettings();
  const loc = useLocation();
  useEffect(() => {
    if (loc.hash)
      setTimeout(
        () => document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' }),
        150,
      );
  }, [loc.hash]);

  return (
    <div>
      <header className="mb-8">
        <h1 className="section-title">Paramètres</h1>
      </header>
      <div className="max-w-2xl space-y-8">
        <InstallCard />
        <Section id="compte" title="Compte">
          <AccountSection />
        </Section>

        <Section title="Apparence">
          <div className="space-y-6">
            <div>
              <span className="label">Mode</span>
              <Segmented<ThemeMode>
                label="Mode d’affichage"
                value={s.themeMode}
                onChange={(v) => updateSettings({ themeMode: v })}
                options={[
                  { value: 'clair', label: 'Clair' },
                  { value: 'sombre', label: 'Sombre' },
                  { value: 'auto', label: 'Automatique' },
                ]}
              />
            </div>
            <PaletteSection />
            <div className="divide-y divide-line">
              <Toggle
                label="Réduire les animations"
                hint="Fondu simple à la place du flip 3D"
                checked={s.reduceMotion}
                onChange={(v) => updateSettings({ reduceMotion: v })}
              />
              <Toggle
                label="Retour haptique"
                hint="Vibrations discrètes (si pris en charge)"
                checked={s.haptics}
                onChange={(v) => updateSettings({ haptics: v })}
              />
              <Toggle
                label="Sons"
                hint="Très doux, pendant le jeu"
                checked={s.sounds}
                onChange={(v) => updateSettings({ sounds: v })}
              />
              <Toggle
                label="Rappels d’entraînement"
                hint="De temps en temps, si l’exercice du jour n’est pas fait"
                checked={s.practiceNudges !== false}
                onChange={(v) => updateSettings({ practiceNudges: v })}
              />
            </div>
          </div>
        </Section>

        <Section id="couleurs" title="Couleurs du texte">
          <TextColorsSection />
        </Section>

        <Section id="affichage" title="Affichage des cartes">
          <CardDisplaySection />
        </Section>

        <Section id="regles" title="Règles de contenu">
          <LimitsSection />
        </Section>

        <Section id="ia" title="Fournisseurs IA">
          <ProvidersSection />
        </Section>

        <Section id="jeu" title="Jeu">
          <div className="space-y-5">
            <div>
              <span className="label">Mode de l’examen du jour</span>
              <div className="flex flex-wrap gap-2">
                {EXAM_MODES.map((m) => (
                  <button
                    key={m.value}
                    className="chip"
                    aria-pressed={(s.examMode ?? 'melange') === m.value}
                    onClick={() => updateSettings({ examMode: m.value })}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-[12px] text-muted">
                Un examen par jour, qui rapporte des points. L’entraînement reste libre.
              </p>
            </div>
            <div>
              <label className="label flex justify-between" htmlFor="gt">
                Temps par carte <span className="font-semibold text-ink">{s.gameTimer} s</span>
              </label>
              <input
                id="gt"
                type="range"
                min={5}
                max={60}
                step={5}
                value={s.gameTimer}
                onChange={(e) => updateSettings({ gameTimer: Number(e.target.value) })}
                className="w-full accent-[rgb(var(--accent))]"
              />
              <p className="mt-1 text-[12px] text-muted">
                Sans réponse à temps, la carte compte comme ratée.
              </p>
            </div>
            <div>
              <label className="label flex justify-between" htmlFor="gl">
                Questions par examen <span className="font-semibold text-ink">{s.gameLength}</span>
              </label>
              <input
                id="gl"
                type="range"
                min={5}
                max={30}
                step={5}
                value={s.gameLength}
                onChange={(e) => updateSettings({ gameLength: Number(e.target.value) })}
                className="w-full accent-[rgb(var(--accent))]"
              />
            </div>
          </div>
        </Section>

        <Section id="rappel" title="Rappel quotidien">
          <ReminderSection />
        </Section>

        <Section title="Génération et objectifs">
          <div className="space-y-5">
            <div>
              <span className="label">Type par défaut</span>
              <div className="flex flex-wrap gap-2">
                {(['formule', 'citation', 'technique', 'melange'] as (CardKind | 'melange')[]).map(
                  (k) => (
                    <button
                      key={k}
                      className="chip"
                      aria-pressed={s.genDefaults.kind === k}
                      onClick={() => updateSettings({ genDefaults: { ...s.genDefaults, kind: k } })}
                    >
                      {KIND_CHOICE_LABEL[k]}
                    </button>
                  ),
                )}
              </div>
            </div>
            <div>
              <span className="label">Niveaux par défaut</span>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <button
                    key={l}
                    className="chip"
                    aria-pressed={s.genDefaults.levels.includes(l)}
                    onClick={() => {
                      const ls = s.genDefaults.levels.includes(l)
                        ? s.genDefaults.levels.filter((x) => x !== l)
                        : [...s.genDefaults.levels, l];
                      if (ls.length)
                        updateSettings({ genDefaults: { ...s.genDefaults, levels: ls } });
                    }}
                  >
                    {LEVEL_LABEL[l]}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label flex justify-between" htmlFor="gc">
                Cartes par génération{' '}
                <span className="font-semibold text-ink">{s.genDefaults.count}</span>
              </label>
              <input
                id="gc"
                type="range"
                min={1}
                max={10}
                value={s.genDefaults.count}
                onChange={(e) =>
                  updateSettings({
                    genDefaults: { ...s.genDefaults, count: Number(e.target.value) },
                  })
                }
                className="w-full accent-[rgb(var(--accent))]"
              />
            </div>
            <div>
              <label className="label flex justify-between" htmlFor="dg">
                Objectif quotidien{' '}
                <span className="font-semibold text-ink">{plural(s.dailyGoal, 'carte')}</span>
              </label>
              <input
                id="dg"
                type="range"
                min={5}
                max={100}
                step={5}
                value={s.dailyGoal}
                onChange={(e) => updateSettings({ dailyGoal: Number(e.target.value) })}
                className="w-full accent-[rgb(var(--accent))]"
              />
            </div>
          </div>
        </Section>

        <Section id="securite" title="Sécurité">
          <SecuritySection />
        </Section>

        <Section id="donnees" title="Données">
          <DataSection />
        </Section>

        <Section id="suite" title="La suite Rhetor">
          <RhetorSuite />
        </Section>

        <Section title="À propos">
          <Logo tagline className="mb-2 h-14" />
          <p className="mb-5 text-[15px] font-medium text-ink">{PURPOSE}</p>
          <p className="border-t border-line pt-4 text-[12px] leading-relaxed text-muted">
            Rhetor III · version 1.8 · Tes cartes vivent sur tes appareils et, si tu es connecté,
            dans ton espace personnel. Les appels IA partent directement de ton appareil vers l’IA
            choisie.{' '}
            <a href="/confidentialite.html" className="text-accent underline">
              Confidentialité
            </a>
          </p>
        </Section>
      </div>
    </div>
  );
}
