/**
 * Import / export Excel (.xlsx) et CSV, 100 % hors ligne.
 * ExcelJS est chargé à la demande : il n'alourdit pas le démarrage de l'app.
 */
import { db } from '@/db/db';
import { newCard } from '@/db/defaults';
import { saveCard } from '@/db/repo';
import type { Card, CardKind, Folder, Level, Limits, SpeechFunction } from '@/db/types';
import { FUNCTION_LABEL, FUNCTIONS, KIND_LABEL, LEVEL_LABEL, LEVELS } from '@/lib/text';
import { DEFAULT_LIMITS } from '@/lib/limits';
import { columnLimits, externalPrompt } from './externalPrompt';
import { normalizeTerm } from '@/lib/normalize';
import { createFolder } from '@/features/collection/folders';
import { createImport } from '@/features/collection/imports';

export const SHEET_CARDS = 'Cartes';

/** Colonnes du modèle, dans l'ordre. `*` = obligatoire. */
export const COLUMNS = [
  { key: 'term', label: 'Phrase*', width: 40 },
  { key: 'kind', label: 'Type', width: 12 },
  { key: 'level', label: 'Ton', width: 12 },
  { key: 'definition', label: 'Sens*', width: 48 },
  { key: 'context', label: 'Contexte d’emploi', width: 44 },
  { key: 'ex1', label: 'Exemple 1', width: 44 },
  { key: 'ex2', label: 'Exemple 2', width: 44 },
  { key: 'functions', label: 'Moments du discours', width: 26 },
  { key: 'author', label: 'Auteur', width: 22 },
  { key: 'work', label: 'Œuvre ou source', width: 26 },
  { key: 'anecdote', label: 'Anecdote', width: 48 },
  { key: 'synonyms', label: 'Variantes', width: 26 },
  { key: 'folder', label: 'Dossier', width: 18 },
  { key: 'tags', label: 'Étiquettes', width: 20 },
  { key: 'd1', label: 'Faux sens 1', width: 40 },
  { key: 'd2', label: 'Faux sens 2', width: 40 },
  { key: 'd3', label: 'Faux sens 3', width: 40 },
  { key: 't1', label: 'Phrase piège 1', width: 30 },
  { key: 't2', label: 'Phrase piège 2', width: 30 },
  { key: 't3', label: 'Phrase piège 3', width: 30 },
] as const;

type ColKey = (typeof COLUMNS)[number]['key'];
export type Row = Partial<Record<ColKey, string>>;

const EXAMPLE_ROW: Row = {
  term: '« On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux. »',
  kind: 'Citation',
  level: 'Courant',
  definition:
    'Les choses les plus importantes, comme l’amour ou l’amitié, se sentent plus qu’elles ne se voient.',
  context:
    'Pour un hommage, un mariage ou un discours sur l’amitié, quand on veut dépasser les apparences.',
  ex1: 'Comme l’écrivait Saint-Exupéry : « On ne voit bien qu’avec le cœur. L’essentiel est invisible pour les yeux. »',
  ex2: '',
  functions: 'Émouvoir ; Conclure',
  author: 'Antoine de Saint-Exupéry',
  work: 'Le Petit Prince (1943)',
  anecdote: '',
  synonyms: '',
  folder: 'Hommages',
  tags: 'amitié ; amour',
  d1: 'Il faut toujours vérifier ce que l’on voit avant de le croire.',
  d2: 'Les yeux trompent souvent ceux qui sont trop pressés.',
  d3: 'Ce qui compte vraiment, c’est ce que l’on montre aux autres.',
  t1: '« Le cœur a ses raisons que la raison ne connaît point. »',
  t2: '« Rien ne sert de courir ; il faut partir à point. »',
  t3: '« Je pense, donc je suis. »',
};

const GUIDE = [
  ['Comment remplir le fichier'],
  [''],
  [
    '1. Une ligne = une carte. Commence à la ligne 3 (la ligne 2 est un exemple, tu peux la remplacer).',
  ],
  ['2. Les colonnes marquées * sont obligatoires : Phrase et Sens.'],
  ['   Une ligne sans sens est ignorée (Rhetor III te la signale).'],
  ['3. Type : « Citation » ou « Formule » (connecteur, tournure). Vide = Formule.'],
  ['4. Ton : Courant, Soutenu, Solennel ou Littéraire. Vide = Courant.'],
  [
    '5. Moments du discours : Ouvrir, Parler de quelqu’un, Enchaîner, Illustrer, Renforcer, Nuancer, Contredire, Émouvoir, Conclure.',
  ],
  ['   Variantes, Moments et Étiquettes : sépare-les par un point-virgule (;).'],
  ['6. Auteur : seulement pour une citation. Si l’auteur est incertain, écris « Auteur inédit ».'],
  ['7. Dossier : écris son nom. S’il n’existe pas, il est créé. Vide = « Non rangées ».'],
  ['8. Faux sens et Phrases pièges servent aux examens. Facultatifs :'],
  [
    '   s’ils sont vides, Rhetor III prépare un kit provisoire puis l’IA le complète dès que tu es en ligne.',
  ],
  ['9. Les phrases déjà présentes dans ta collection sont ignorées.'],
  [''],
  [
    'Dans Rhetor III : Ajouter › Importer › Fichier Excel (formats .xlsx et .csv), ou Code CSV pour coller directement le code d’une IA.',
  ],
  ['L’import fonctionne aussi sans connexion.'],
];

/* ───────────── Utilitaires ───────────── */

const loadExcel = async () => (await import('exceljs')).default;

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** Feuille « Cartes » mise en forme, avec la liste déroulante du Type. */
async function workbookWith(rows: Row[], withHelp: boolean, limits: Limits = DEFAULT_LIMITS) {
  const max = columnLimits(limits);
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Rhetor III';
  const ws = wb.addWorksheet(SHEET_CARDS, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = COLUMNS.map((c) => ({ header: c.label, key: c.key, width: c.width }));
  const head = ws.getRow(1);
  head.height = 22;
  head.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFAD4569' } };
    cell.alignment = { vertical: 'middle' };
  });
  for (const r of rows) ws.addRow(r);
  const last = Math.max(rows.length + 1, 1000);
  const letter = (i: number) => String.fromCharCode(65 + i);
  for (let i = 2; i <= last; i++) {
    ws.getCell(`B${i}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Citation,Formule"'],
      showErrorMessage: true,
      errorTitle: 'Type',
      error: 'Choisis « Citation » ou « Formule ».',
      showInputMessage: true,
      promptTitle: 'Type',
      prompt: 'Citation ou Formule',
    };
    ws.getCell(`C${i}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: ['"Courant,Soutenu,Solennel,Littéraire"'],
      showErrorMessage: true,
      errorTitle: 'Ton',
      error: 'Choisis Courant, Soutenu, Solennel ou Littéraire.',
      showInputMessage: true,
      promptTitle: 'Ton',
      prompt: 'Courant, Soutenu, Solennel ou Littéraire',
    };
    // Limite de caractères de chaque colonne : message d'aide + refus si dépassée.
    COLUMNS.forEach((col, ci) => {
      if (col.key === 'kind' || col.key === 'level') return;
      const n = max[col.key];
      ws.getCell(`${letter(ci)}${i}`).dataValidation = {
        type: 'textLength',
        operator: 'lessThanOrEqual',
        allowBlank: true,
        formulae: [n],
        showInputMessage: true,
        promptTitle: col.label.replace('*', ''),
        prompt: `${n} caractères maximum${col.label.endsWith('*') ? ' · obligatoire' : ''}`,
        showErrorMessage: true,
        errorStyle: 'stop',
        errorTitle: 'Texte trop long',
        error: `${col.label.replace('*', '')} : ${n} caractères maximum.`,
      };
    });
  }
  ws.eachRow((row, n) => {
    if (n > 1) row.alignment = { vertical: 'top', wrapText: true };
  });
  if (withHelp) {
    const g = wb.addWorksheet('Mode d’emploi');
    g.columns = [{ width: 110 }];
    GUIDE.forEach((l) => g.addRow(l));
    g.getRow(1).font = { bold: true, size: 14 };
    const p = wb.addWorksheet('Consigne pour une IA');
    p.columns = [{ width: 120 }];
    p.addRow([
      'Copie tout le texte ci-dessous dans ChatGPT, Gemini ou Claude, puis réponds aux questions de MA DEMANDE juste après chaque deux-points (laisse vide ce qui ne te concerne pas). Colle ensuite le tableau obtenu dans la feuille « Cartes » (cellule A2), ou enregistre le CSV et importe-le directement.',
    ]).font = { italic: true };
    p.addRow(['']);
    externalPrompt(limits)
      .split('\n')
      .forEach((l) => p.addRow([l]));
    p.getColumn(1).alignment = { wrapText: true, vertical: 'top' };
  }
  return wb;
}

/** Télécharge le modèle vide (avec une ligne d'exemple). */
export async function downloadTemplate(limits?: Limits) {
  const wb = await workbookWith([EXAMPLE_ROW], true, limits);
  const buf = await wb.xlsx.writeBuffer();
  download(new Blob([buf], { type: XLSX_MIME }), 'Rhetor-III-modele-import.xlsx');
}

export function cardToRow(c: Card, folders: Map<string, string>): Row {
  return {
    term: c.term,
    kind: KIND_LABEL[c.kind],
    level: LEVEL_LABEL[c.level],
    definition: c.definition,
    context: c.context ?? '',
    ex1: c.examples[0] ?? '',
    ex2: c.examples[1] ?? '',
    functions: (c.functions ?? []).map((f) => FUNCTION_LABEL[f]).join(' ; '),
    author: c.author ?? '',
    work: c.work ?? '',
    anecdote: c.anecdote ?? '',
    synonyms: (c.synonyms ?? []).join(' ; '),
    folder: c.folderId ? (folders.get(c.folderId) ?? '') : '',
    tags: c.tags.join(' ; '),
    d1: c.distractors[0] ?? '',
    d2: c.distractors[1] ?? '',
    d3: c.distractors[2] ?? '',
    t1: c.termDistractors?.[0] ?? '',
    t2: c.termDistractors?.[1] ?? '',
    t3: c.termDistractors?.[2] ?? '',
  };
}

/** Exporte toute la collection au format du modèle (réimportable). */
export async function exportExcel(): Promise<number> {
  const [cards, folders] = await Promise.all([db.cards.toArray(), db.folders.toArray()]);
  const names = new Map(folders.map((f) => [f.id, f.name]));
  cards.sort((a, b) => a.term.localeCompare(b.term, 'fr'));
  const limits = (await db.settings.get('main'))?.limits;
  const wb = await workbookWith(
    cards.map((c) => cardToRow(c, names)),
    true,
    limits,
  );
  const buf = await wb.xlsx.writeBuffer();
  download(
    new Blob([buf], { type: XLSX_MIME }),
    `Rhetor-III-collection-${new Date().toISOString().slice(0, 10)}.xlsx`,
  );
  return cards.length;
}

/* ───────────── Lecture ───────────── */

const headerKey = (h: string) =>
  h
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ*]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** En-têtes reconnus (variantes tolérées). */
const ALIASES: Record<string, ColKey> = Object.fromEntries([
  ...COLUMNS.map((c) => [headerKey(c.label), c.key]),
  ['terme', 'term'],
  ['definition', 'definition'],
  ['contexte', 'context'],
  ['exemple', 'ex1'],
  ['moments', 'functions'],
  ['fonctions', 'functions'],
  ['oeuvre', 'work'],
  ['source', 'work'],
  ['variante', 'synonyms'],
  ['synonymes', 'synonyms'],
  ['etiquette', 'tags'],
  ['tags', 'tags'],
  ['tag', 'tags'],
  ['fausse definition 1', 'd1'],
  ['fausse definition 2', 'd2'],
  ['fausse definition 3', 'd3'],
  ['phrases pieges 1', 't1'],
  ['phrases pieges 2', 't2'],
  ['phrases pieges 3', 't3'],
]);

function rowsFromMatrix(matrix: string[][], positional = false): Row[] {
  // Ligne de titres : la colonne Phrase (ou Terme), et au moins un autre titre reconnu.
  const isHeader = (r: string[]) =>
    r.some((c) => ALIASES[headerKey(c)] === 'term') &&
    r.filter((c) => ALIASES[headerKey(c)]).length >= 2;
  let hi = matrix.findIndex(isHeader);
  if (hi < 0 && !positional)
    hi = matrix.findIndex((r) => r.some((c) => ALIASES[headerKey(c)] === 'term'));
  let keys: (ColKey | undefined)[];
  if (hi >= 0) keys = matrix[hi].map((h) => ALIASES[headerKey(h)]);
  else if (positional) {
    // Sans ligne de titres : on suppose l'ordre exact des colonnes du modèle.
    hi = -1;
    keys = COLUMNS.map((c) => c.key);
  } else throw new Error('Colonne « Phrase » introuvable : utilise le modèle Rhetor III.');
  const out: Row[] = [];
  for (const r of matrix.slice(hi + 1)) {
    const row: Row = {};
    keys.forEach((k, i) => {
      const v = (r[i] ?? '').trim();
      if (k && v) row[k] = v;
    });
    if (Object.keys(row).length) out.push(row);
  }
  return out;
}

function cellText(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'object') {
    const o = v as { text?: string; richText?: { text: string }[]; result?: unknown };
    if (o.richText) return o.richText.map((t) => t.text).join('');
    if (typeof o.text === 'string') return o.text;
    if (o.result != null) return String(o.result);
  }
  return String(v);
}

/** CSV : séparateur « ; », « , » ou tabulation détecté sur la 1re ligne ; guillemets gérés. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const first = clean.split(/\r?\n/, 1)[0] ?? '';
  const sep = [';', '\t', ','].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (q) {
      if (ch === '"' && clean[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cur);
      rows.push(row);
      row = [];
      cur = '';
    } else cur += ch;
  }
  if (cur || row.length) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

/**
 * Code CSV collé (copié depuis la réponse d'une IA) ou tableau copié : on retire d'éventuels
 * blocs de code, puis on lit comme un fichier CSV. Sans ligne de titres, l'ordre du modèle
 * est supposé.
 */
/** Limites d'import : protègent l'app d'un fichier ou d'un collage démesuré. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 2000;
const tooBig = () =>
  new Error('Fichier trop volumineux : 5 Mo au maximum. Découpe-le en plusieurs imports.');
function capRows(rows: Row[]): Row[] {
  if (rows.length > MAX_IMPORT_ROWS)
    throw new Error(
      `Trop de lignes : ${MAX_IMPORT_ROWS.toLocaleString('fr-FR')} cartes au maximum par import. Découpe ta liste en plusieurs fois.`,
    );
  return rows;
}

export function readPasted(text: string): Row[] {
  if (text.length > MAX_IMPORT_BYTES) throw tooBig();
  const clean = text
    .replace(/^\s*```[a-z]*\s*$/gim, '')
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .join('\n');
  if (!clean.trim()) return [];
  const rows = rowsFromMatrix(parseCsv(clean), true);
  if (!rows.some((r) => r.term))
    throw new Error('Aucune carte trouvée : colle le bloc de code CSV donné par l’IA.');
  return capRows(rows);
}

export async function readFile(file: File): Promise<Row[]> {
  if (file.size > MAX_IMPORT_BYTES) throw tooBig();
  return capRows(await readFileRows(file));
}

async function readFileRows(file: File): Promise<Row[]> {
  const name = file.name.toLowerCase();
  if (name.endsWith('.csv') || name.endsWith('.txt'))
    return rowsFromMatrix(parseCsv(await file.text()));
  if (!name.endsWith('.xlsx'))
    throw new Error('Format non pris en charge : choisis un fichier .xlsx ou .csv.');
  const ExcelJS = await loadExcel();
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(await file.arrayBuffer());
  } catch {
    throw new Error('Fichier illisible : enregistre-le au format Excel (.xlsx).');
  }
  const ws = wb.getWorksheet(SHEET_CARDS) ?? wb.worksheets[0];
  if (!ws) throw new Error('Le fichier ne contient aucune feuille.');
  const matrix: string[][] = [];
  ws.eachRow({ includeEmpty: false }, (r) => {
    const vals: string[] = [];
    r.eachCell({ includeEmpty: true }, (c, col) => (vals[col - 1] = cellText(c.value)));
    matrix.push(Array.from(vals, (v) => v ?? ''));
  });
  return rowsFromMatrix(matrix);
}

/* ───────────── Analyse et enregistrement ───────────── */

export interface ParsedRow {
  line: number;
  card: Card;
  folder?: string;
}
export interface Analysis {
  ready: ParsedRow[];
  duplicates: { line: number; term: string }[];
  invalid: { line: number; term: string; reason: string }[];
}

const list = (s?: string) =>
  (s ?? '')
    .split(/[;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);

function kindOf(s?: string): CardKind | undefined {
  const k = headerKey(s ?? '');
  if (!k) return undefined;
  if (k.startsWith('citation')) return 'citation';
  if (k.startsWith('technique') || k.startsWith('capsule')) return 'technique';
  if (k.startsWith('formule') || k.startsWith('connecteur') || k.startsWith('tournure'))
    return 'formule';
  return undefined;
}

function levelOf(s?: string): Level | undefined {
  const k = headerKey(s ?? '');
  return LEVELS.find((l) => headerKey(LEVEL_LABEL[l]) === k);
}

function functionsOf(s?: string): SpeechFunction[] | undefined {
  const out = list(s)
    .map((x) => headerKey(x))
    .map((k) => FUNCTIONS.find((f) => headerKey(FUNCTION_LABEL[f]) === k || f === k))
    .filter((f): f is SpeechFunction => !!f);
  return out.length ? [...new Set(out)] : undefined;
}

/** Ligne d'exemple du modèle laissée telle quelle : on l'ignore sans la signaler. */
const isExample = (r: Row) =>
  normalizeTerm(r.term ?? '') === normalizeTerm(EXAMPLE_ROW.term!) &&
  r.definition === EXAMPLE_ROW.definition;

const LABEL_OF = Object.fromEntries(COLUMNS.map((c) => [c.key, c.label.replace('*', '')]));

export function analyze(
  rows: Row[],
  known: Set<string>,
  limits: Limits = DEFAULT_LIMITS,
): Analysis {
  const max = columnLimits(limits);
  const res: Analysis = { ready: [], duplicates: [], invalid: [] };
  const seen = new Set(known);
  rows.forEach((r, i) => {
    const line = i + 2;
    const term = (r.term ?? '').trim();
    if (isExample(r) && !known.has(normalizeTerm(term))) return;
    if (!term) {
      if (r.definition) res.invalid.push({ line, term: '—', reason: 'Phrase manquante' });
      return;
    }
    if (!r.definition?.trim()) {
      res.invalid.push({ line, term, reason: 'Sens manquant' });
      return;
    }
    const tooLong = (Object.keys(max) as (keyof typeof max)[]).find(
      (k) => k !== 'kind' && k !== 'level' && (r[k]?.trim().length ?? 0) > max[k],
    );
    if (tooLong) {
      res.invalid.push({
        line,
        term,
        reason: `${LABEL_OF[tooLong]} trop longue (${r[tooLong]!.trim().length}/${max[tooLong]})`,
      });
      return;
    }
    const n = normalizeTerm(term);
    if (seen.has(n)) {
      res.duplicates.push({ line, term });
      return;
    }
    seen.add(n);
    const kind = kindOf(r.kind) ?? (r.author?.trim() ? 'citation' : 'formule');
    const d = [r.d1, r.d2, r.d3].map((x) => x?.trim()).filter(Boolean) as string[];
    const t = [r.t1, r.t2, r.t3].map((x) => x?.trim()).filter(Boolean) as string[];
    res.ready.push({
      line,
      folder: r.folder?.trim() || undefined,
      card: newCard({
        term,
        kind,
        level: levelOf(r.level) ?? 'courant',
        definition: r.definition.trim(),
        context: r.context?.trim() || undefined,
        examples: [r.ex1, r.ex2].map((x) => x?.trim()).filter(Boolean) as string[],
        functions: functionsOf(r.functions),
        author: kind === 'citation' ? r.author?.trim() || undefined : undefined,
        work: kind === 'citation' ? r.work?.trim() || undefined : undefined,
        anecdote: r.anecdote?.trim() || undefined,
        synonyms: list(r.synonyms).length ? list(r.synonyms) : undefined,
        tags: list(r.tags).map((x) => x.replace(/^#/, '').toLowerCase()),
        // Kit incomplet : laissé vide, le jeu fabrique un kit provisoire et l'IA le complète en ligne.
        distractors: d.length === 3 ? d : [],
        termDistractors: t.length === 3 ? t : undefined,
        source: 'manuel',
      }),
    });
  });
  return res;
}

/** Crée les dossiers manquants (nom comparé sans accents ni casse) et enregistre les cartes. */
export async function saveRows(
  rows: ParsedRow[],
  importName?: string,
  fileName?: string,
): Promise<{ saved: number; folders: number; importName?: string }> {
  const batch = importName !== undefined ? await createImport(importName, fileName) : undefined;
  const existing = await db.folders.toArray();
  const byName = new Map<string, Folder>(existing.map((f) => [normalizeTerm(f.name), f]));
  let created = 0;
  for (const r of rows) {
    if (!r.folder) continue;
    const k = normalizeTerm(r.folder);
    if (!k || byName.has(k)) continue;
    byName.set(k, await createFolder(r.folder));
    created++;
  }
  for (const r of rows) {
    const folderId = r.folder ? byName.get(normalizeTerm(r.folder))?.id : undefined;
    await saveCard({ ...r.card, folderId, importId: batch?.id }, true);
  }
  return { saved: rows.length, folders: created, importName: batch?.name };
}
