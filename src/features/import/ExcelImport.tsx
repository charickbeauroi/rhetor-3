import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  CheckCheck,
  ClipboardPaste,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSettings } from '@/app/hooks';
import { PromptCard } from './PromptCard';
import { db } from '@/db/db';
import { Sheet } from '@/components/Sheet';
import { toast } from '@/app/toastStore';
import { normalizeTerm } from '@/lib/normalize';
import { plural } from '@/lib/text';
import { haptic } from '@/lib/haptics';
import { nextImportNumber } from '@/features/collection/imports';
import {
  analyze,
  downloadTemplate,
  readFile,
  readPasted,
  saveRows,
  type Analysis,
  type Row,
} from './excel';

/**
 * Onglets « Code CSV » (code collé depuis une IA) et « Fichier Excel » : lecture locale,
 * récapitulatif puis enregistrement. Tout se passe sur l'appareil, même hors ligne.
 */
export function ExcelImport({ source = 'excel' }: { source?: 'excel' | 'csv' }) {
  const nav = useNavigate();
  const cards = useLiveQuery(() => db.cards.toArray(), []);
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState<null | 'ready' | 'dup' | 'bad'>(null);
  const [importName, setImportName] = useState('');
  const nextNumber = useLiveQuery(nextImportNumber, []);

  const known = useMemo(() => new Set((cards ?? []).map((c) => normalizeTerm(c.term))), [cards]);
  const { limits } = useSettings();
  const res: Analysis | null = useMemo(
    () => (rows ? analyze(rows, known, limits) : null),
    [rows, known, limits],
  );

  const pick = async (file?: File) => {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const r = await readFile(file);
      setRows(r);
      setFileName(file.name);
      setImportName(`Import ${(await nextImportNumber()) || 1}`);
    } catch (e) {
      setRows(null);
      setError(e instanceof Error ? e.message : 'Lecture impossible.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const [pasted, setPasted] = useState('');
  const onPaste = async (text: string) => {
    setPasted(text);
    setError(null);
    if (!text.trim()) {
      setRows(null);
      return;
    }
    try {
      const r = readPasted(text);
      setRows(r);
      setFileName('Code CSV collé');
      if (!importName) setImportName(`Import ${(await nextImportNumber()) || 1}`);
    } catch (e) {
      setRows(null);
      setError(e instanceof Error ? e.message : 'Lecture impossible.');
    }
  };
  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return toast('Le presse-papiers est vide : copie d’abord le code de l’IA.');
      onPaste(t);
    } catch {
      toast('Collage automatique refusé : appuie longuement dans la zone, puis « Coller ».');
    }
  };

  const save = async () => {
    if (!res?.ready.length) return;
    setBusy(true);
    try {
      const {
        saved,
        folders,
        importName: done,
      } = await saveRows(res.ready, importName.trim() || `Import ${nextNumber ?? 1}`, fileName);
      haptic(12);
      toast(
        `${plural(saved, 'carte enregistrée', 'cartes enregistrées')} dans « ${done} »${
          folders ? ` · ${plural(folders, 'dossier créé', 'dossiers créés')}` : ''
        }`,
      );
      setRows(null);
      setPasted('');
      nav('/collection');
    } catch {
      toast('Enregistrement impossible. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  const template = async () => {
    try {
      await downloadTemplate(limits);
    } catch {
      toast('Téléchargement impossible.');
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
      <div className="space-y-4">
        {source === 'csv' ? (
          <CsvPaste value={pasted} onChange={onPaste} onPasteButton={pasteFromClipboard} />
        ) : (
          <>
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pick(e.dataTransfer.files[0]);
              }}
              className="flex w-full flex-col items-center justify-center rounded-3xl border-2 border-dashed border-line bg-ink/[0.02] px-6 py-10 text-center transition hover:border-accent/50 hover:bg-accent-soft/40"
            >
              <FileSpreadsheet size={34} className="text-accent" />
              <span className="mt-3 text-[16px] font-semibold">
                {fileName && rows ? fileName : 'Choisis ton fichier Excel'}
              </span>
              <span className="mt-1 text-[13px] text-muted">
                .xlsx ou .csv · tout se passe sur ton appareil, même hors ligne
              </span>
            </button>
            <input
              ref={input}
              type="file"
              accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </>
        )}
        {error && (
          <p className="flex items-start gap-2 rounded-2xl bg-danger/10 p-4 text-[14px] text-danger">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        {res && (
          <div className="card-surface space-y-1 p-2" aria-live="polite">
            <Line
              tone="ok"
              label={`${plural(res.ready.length, 'carte prête', 'cartes prêtes')}`}
              onOpen={res.ready.length ? () => setDetail('ready') : undefined}
            />
            {res.duplicates.length > 0 && (
              <Line
                tone="dup"
                label={`${plural(res.duplicates.length, 'doublon ignoré', 'doublons ignorés')}`}
                onOpen={() => setDetail('dup')}
              />
            )}
            {res.invalid.length > 0 && (
              <Line
                tone="bad"
                label={`${plural(res.invalid.length, 'ligne à corriger', 'lignes à corriger')} (ignorée${res.invalid.length > 1 ? 's' : ''})`}
                onOpen={() => setDetail('bad')}
              />
            )}
            <div className="px-3 pt-3">
              <label className="label" htmlFor="import-name">
                Nom de l’import
              </label>
              <input
                id="import-name"
                className="input"
                maxLength={40}
                value={importName}
                onChange={(e) => setImportName(e.target.value)}
                placeholder={`Import ${nextNumber ?? 1}`}
              />
              <p className="mt-1 text-[12px] text-muted">
                Les cartes iront dans « Mes imports » et aussi dans le dossier indiqué dans le
                fichier.
              </p>
            </div>
            <div className="px-3 pb-2 pt-3">
              <button
                className="btn-primary w-full"
                disabled={!res.ready.length || busy}
                onClick={save}
              >
                <CheckCheck size={18} /> Tout enregistrer
                {res.ready.length ? ` (${res.ready.length})` : ''}
              </button>
            </div>
          </div>
        )}
      </div>
      <aside className="space-y-4 text-[14px]">
        {source === 'csv' && <PromptCard />}
        {source === 'excel' && (
          <div className="rounded-2xl bg-ink/[0.03] p-4">
            <p className="font-semibold">Le modèle Rhetor III</p>
            <p className="mt-1 leading-relaxed text-muted">
              Une ligne par carte. Phrase et Sens sont obligatoires ; le reste est facultatif. Les
              dossiers manquants sont créés automatiquement.
            </p>
            <button className="btn-soft mt-3 w-full" onClick={template}>
              <Download size={17} /> Télécharger le modèle
            </button>
          </div>
        )}
        {source === 'excel' && <PromptCard />}
        {busy && !res && (
          <p className="flex items-center gap-2 text-muted">
            <Upload size={15} className="animate-pulse" /> Lecture du fichier…
          </p>
        )}
      </aside>

      <Sheet
        open={detail !== null}
        onClose={() => setDetail(null)}
        title={
          detail === 'ready'
            ? 'Cartes prêtes'
            : detail === 'dup'
              ? 'Doublons ignorés'
              : 'À corriger'
        }
      >
        <ul className="divide-y divide-line/70 text-[14.5px]">
          {detail === 'ready' &&
            res?.ready.map((r) => (
              <li key={r.line} className="py-2.5">
                <span className="font-medium">{r.card.term}</span>
                <span className="text-muted"> · {r.folder ?? 'Non rangées'}</span>
                <p className="line-clamp-2 text-[13px] text-muted">{r.card.definition}</p>
              </li>
            ))}
          {detail === 'dup' &&
            res?.duplicates.map((r) => (
              <li key={r.line} className="flex justify-between py-2.5">
                <span>{r.term}</span>
                <span className="text-muted">ligne {r.line}</span>
              </li>
            ))}
          {detail === 'bad' &&
            res?.invalid.map((r) => (
              <li key={r.line} className="flex justify-between gap-3 py-2.5">
                <span>
                  {r.term} <span className="text-danger">· {r.reason}</span>
                </span>
                <span className="shrink-0 text-muted">ligne {r.line}</span>
              </li>
            ))}
        </ul>
      </Sheet>
    </div>
  );
}

function Line({
  tone,
  label,
  onOpen,
}: {
  tone: 'ok' | 'dup' | 'bad';
  label: string;
  onOpen?: () => void;
}) {
  const dot = tone === 'ok' ? 'bg-success' : tone === 'dup' ? 'bg-muted' : 'bg-danger';
  return (
    <button
      type="button"
      disabled={!onOpen}
      onClick={onOpen}
      className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-[15px] hover:bg-ink/[0.04] disabled:hover:bg-transparent"
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      <span className="flex-1">{label}</span>
      {onOpen && <span className="text-[13px] text-accent">Voir</span>}
    </button>
  );
}

/** Zone où coller le code CSV donné par l'IA, avec les trois étapes expliquées. */
function CsvPaste({
  value,
  onChange,
  onPasteButton,
}: {
  value: string;
  onChange: (v: string) => void;
  onPasteButton: () => void;
}) {
  const steps = [
    <>
      Touche <b>« Copier la consigne »</b> (à droite, ou plus bas sur téléphone) et colle-la dans
      ChatGPT, Gemini ou Claude. Réponds aux questions de « MA DEMANDE », puis envoie.
    </>,
    <>
      Dans la réponse de l’IA, trouve le <b>bloc de code</b> qui commence par{' '}
      <code className="rounded bg-ink/[0.06] px-1.5 py-0.5 text-[12.5px]">"Phrase*";"Type";…</code>.
      Touche l’icône <b>Copier</b> en haut à droite de ce bloc.
    </>,
    <>
      Reviens ici et <b>colle-le dans la zone</b> ci-dessous (ou touche « Coller »). Rhetor III
      vérifie tout de suite chaque carte.
    </>,
  ];
  return (
    <div className="space-y-4">
      <ol className="space-y-2.5 rounded-2xl bg-accent-soft/50 p-4">
        {steps.map((st, i) => (
          <li key={i} className="flex gap-3 text-[14px] leading-relaxed">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[12px] font-bold text-accent">
              {i + 1}
            </span>
            <span>{st}</span>
          </li>
        ))}
      </ol>
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <label className="label mb-0" htmlFor="csv-code">
            Colle ici le code CSV
          </label>
          <button
            type="button"
            className="btn-soft min-h-[36px] px-3 text-[13.5px]"
            onClick={onPasteButton}
          >
            <ClipboardPaste size={16} /> Coller
          </button>
        </div>
        <textarea
          id="csv-code"
          rows={9}
          className="input py-3 font-mono text-[12.5px] leading-relaxed"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            '"Phrase*";"Type";"Ton";"Sens*";…\n"en dépit de";"Formule";"Soutenu";"Malgré, sans tenir compte de.";…'
          }
          spellCheck={false}
          autoComplete="off"
        />
        <p className="mt-2 text-[13px] text-muted">
          Tu peux aussi coller le tableau de l’IA : ça marche pareil. Pas besoin d’IA ni de
          connexion pour cette étape.
        </p>
      </div>
    </div>
  );
}
