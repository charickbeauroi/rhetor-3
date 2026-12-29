import { idToken } from '@/sync/cloud';
import { db } from '@/db/db';
import { bumpDaily, getSettings, updateSettings } from '@/db/repo';
import { todayKey } from '@/lib/dates';
import { uid } from '@/lib/id';
import { APP_ID, STORAGE_PREFIX } from '@/sync/app';

/**
 * Concours général : un examen par jour et par app, le même pour tout le monde,
 * corrigé par le serveur Rhetor (les réponses n'arrivent qu'après chaque question).
 */
const BASE = (
  (import.meta.env.VITE_CONTEST_API as string | undefined) ?? 'https://rhetor-admin.pages.dev'
).replace(/\/$/, '');

export type AppId = 'r1' | 'r2' | 'r3';
export type Scope = AppId | 'all';
export type Period = 'day' | 'week' | 'month' | 'all';

export const THIS_APP = APP_ID as AppId;
export const SCOPE_LABEL: Record<Scope, string> = {
  r1: 'Rhetor I',
  r2: 'Rhetor II',
  r3: 'Rhetor III',
  all: 'Rhetor',
};
export const PERIOD_LABEL: Record<Period, string> = {
  day: 'Aujourd’hui',
  week: 'Semaine',
  month: 'Mois',
  all: 'Depuis toujours',
};

export interface Rules {
  count: number;
  timeMs: number;
  basePoints: number;
  speedPoints: number;
}

export interface Me {
  day: string;
  nextDayInMs: number;
  player: { name: string } | null;
  suggestedName: string;
  /** Compte activé (payant) : un examen par jour ; sinon un par semaine et par app. */
  premium: boolean;
  /** Membre de l'équipe qui peut gérer les examens. */
  editor?: boolean;
  /** Version gratuite : jour où l'examen gratuit de la semaine a été utilisé, par app. */
  freeUsed: Partial<Record<AppId, string | null>> | null;
  nextWeekInMs: number;
  today: Partial<
    Record<AppId, { done: boolean; started?: boolean; score?: number; correct?: number }>
  >;
  rules: Rules;
}

export interface Question {
  index: number;
  q: string;
  choices: string[];
}

export interface ReviewItem {
  q: string;
  choices: string[];
  answer: number;
  why: string;
  chosen: number | null;
  canceled?: boolean;
}

export interface Summary {
  done: boolean;
  correct: number;
  total: number;
  score: number;
  duration: number;
  review?: ReviewItem[];
}

export interface Reveal {
  correct: boolean;
  answer: number;
  why: string;
  points: number;
}

export interface Step {
  question?: Question;
  next?: Question;
  count?: number;
  startsInMs?: number;
  leftMs?: number;
  score?: number;
  reveal?: Reveal;
  finished?: Summary;
  rank?: number | null;
  participants?: number;
  late?: boolean;
  resync?: boolean;
}

export interface BoardRow {
  rank: number;
  name: string;
  total: number;
  correct: number;
  n: number;
  me?: boolean;
}

export interface Board {
  scope: Scope;
  period: Period;
  from: string;
  to: string;
  live: boolean;
  participants: number;
  top: BoardRow[];
  me: BoardRow | null;
}

export interface ScopeStats {
  firsts: number;
  top3: number;
  top10: number;
  best: number | null;
}

export interface Title {
  id: string;
  label: string;
  tone: 'gold' | 'silver' | 'bronze' | 'accent';
}

export interface Profile {
  player: { name: string } | null;
  scopes: Record<Scope, ScopeStats>;
  totals: {
    played: number;
    days: number;
    points: number;
    avgCorrect: number;
    streak: number;
  };
  titles: Title[];
  history: { day: string; app: AppId; score: number; correct: number; rank: number | null }[];
}

export class ContestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** Code promo (espace admin) et ses utilisations. */
export interface PromoCode {
  code: string;
  /** Durée d'accès offerte, en jours. */
  days: number;
  /** Nombre maximum d'utilisations. */
  max: number;
  used: number;
  /** Date de fin du code (null : sans fin). */
  endsAt: number | null;
  active: boolean;
  note: string;
  createdAt: number;
  createdBy: string;
  uses: { email: string; name: string; at: number; until?: number }[];
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  let token: string;
  try {
    token = await idToken();
  } catch {
    throw new ContestError('Connecte-toi à ton compte Rhetor pour participer.', 401);
  }
  let r: Response;
  try {
    r = await fetch(`${BASE}/api/contest/${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
    });
  } catch {
    throw new ContestError('Pas de connexion : le concours se joue en ligne.', 0);
  }
  const data = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  if (!r.ok)
    throw new ContestError(
      typeof data.error === 'string' ? data.error : 'Le concours est indisponible pour le moment.',
      r.status,
      data,
    );
  return data as T;
}

export const contestApi = {
  me: () => call<Me>('me'),
  setName: (name: string) => call<{ name: string }>('name', { name }),
  exam: (app: AppId = THIS_APP) =>
    call<{ day: string; status: 'ready' | 'preparing'; attempt: Summary | null }>(
      `exam?app=${app}`,
    ),
  start: (app: AppId = THIS_APP) => call<Step>('start', { app }),
  answer: (index: number, choice: number | null, app: AppId = THIS_APP) =>
    call<Step>('answer', { app, index, choice }),
  board: (scope: Scope, period: Period) => call<Board>(`board?scope=${scope}&period=${period}`),
  profile: () => call<Profile>('profile'),
  report: (index: number, note: string, app: AppId = THIS_APP) =>
    call<{ ok: true }>('report', { app, index, note }),
  // Compte : essai, paiement, parrainage
  trialStart: () => call<{ ok: boolean; used?: boolean; until?: number }>('trial/start', {}),
  pay: () =>
    call<{
      ok: true;
      mode: string;
      until: number;
      receipt: { id: string; amount: number; price: number; date: number };
      referralBonus: boolean;
    }>('pay/start', {}),
  referralMe: () => call<{ code: string; invited: number; rewarded: number }>('referral/me'),
  referralClaim: (code: string) => call<{ ok: boolean }>('referral/claim', { code }),
  // Cartes du jour
  daily: (app: AppId = THIS_APP) =>
    call<{ day: string; cards: Record<string, unknown>[] }>(`daily?app=${app}`),
  adminDaily: (app: AppId) => call<AdminDaily>(`admin/daily?app=${app}`),
  dailyAdd: (app: AppId, cards: Record<string, unknown>[]) =>
    call<{ added: number; skipped: string[] }>('admin/daily/add', { app, cards }),
  dailyRemove: (app: AppId, ids: number[]) =>
    call<{ removed: number }>('admin/daily/remove', { app, ids }),
  dailyGenerate: (app: AppId) => call<{ added: number }>('admin/daily/generate', { app }),
  // Codes promo
  promoRedeem: (code: string) =>
    call<{ ok: true; until: number; days: number }>('promo/redeem', { code }),
  adminPromo: () => call<{ codes: PromoCode[] }>('admin/promo'),
  promoCreate: (p: {
    code?: string;
    days: number;
    max: number;
    endsAt: number | null;
    note?: string;
  }) => call<{ ok: true; code: string }>('admin/promo', p),
  promoToggle: (code: string, active: boolean) =>
    call<{ ok: true }>('admin/promo/toggle', { code, active }),
  promoDelete: (code: string) => call<{ ok: true }>('admin/promo/delete', { code }),
  // Équipe
  adminExams: (app: AppId, from?: string, to?: string) =>
    call<AdminExams>(
      `admin/exams?app=${app}${from ? `&from=${from}` : ''}${to ? `&to=${to}` : ''}`,
    ),
  saveExam: (app: AppId, day: string, questions: ExamQuestion[]) =>
    call<{ ok: true }>('admin/exam', { app, day, questions }),
  autoExam: (app: AppId, day: string) => call<{ ok: true }>('admin/auto', { app, day }),
  cancelQuestion: (app: AppId, day: string, index: number) =>
    call<{ ok: true; players: number }>('admin/cancel', { app, day, index }),
};

export interface ExamQuestion {
  q: string;
  choices: string[];
  answer: number;
  why: string;
  canceled?: boolean;
}

export interface AdminExam {
  day: string;
  status: 'ready' | 'generating' | 'failed';
  source: 'ia' | 'equipe';
  error?: string;
  questions: ExamQuestion[] | null;
  players: number;
}

export interface AdminExams {
  today: string;
  exams: AdminExam[];
  reports: { day: string; idx: number; note: string; created_at: number }[];
}

// ─── État du jour gardé sur l'appareil (rappels, cartes d'accès, hors ligne) ──

const LOCAL_KEY = `${STORAGE_PREFIX}-concours`;

export interface LocalContest {
  day: string;
  done: boolean;
  score?: number;
  rank?: number | null;
  name?: string;
}

/** Date du jour au Bénin (même découpage que le serveur). */
export function contestDay(t = Date.now()): string {
  const d = new Date(t + 3_600_000);
  return d.toISOString().slice(0, 10);
}

export function readLocal(): LocalContest | null {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? 'null') as LocalContest | null;
    if (!v) return null;
    // Un nouveau jour : le concours est à refaire, on garde seulement le nom.
    return v.day === contestDay() ? v : { day: contestDay(), done: false, name: v.name };
  } catch {
    return null;
  }
}

export function writeLocal(patch: Partial<LocalContest>) {
  try {
    const cur = readLocal() ?? { day: contestDay(), done: false };
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...cur, ...patch, day: contestDay() }));
    window.dispatchEvent(new Event('rhetor-concours'));
  } catch {
    /* stockage indisponible */
  }
}

/** Le concours du jour de cette app est-il fait ? (pour les rappels) */
export const contestDoneToday = () => readLocal()?.done === true;

/** Temps restant avant minuit au Bénin, en clair. */
export function untilNextDay(t = Date.now()): string {
  const next = Date.parse(`${contestDay(t)}T00:00:00Z`) - 3_600_000 + 86_400_000;
  const min = Math.max(1, Math.round((next - t) / 60_000));
  const h = Math.floor(min / 60);
  return h ? `${h} h ${String(min % 60).padStart(2, '0')}` : `${min} min`;
}

export const pts = (n: number) => n.toLocaleString('fr-FR');

/**
 * Le concours est l'examen du jour : une fois fini, il compte aussi dans l'app
 * (points, série, badges d'examen), une seule fois par jour.
 */
export async function recordContestLocally(s: Summary): Promise<void> {
  try {
    const settings = await getSettings();
    if (settings.examDay === todayKey()) return;
    await updateSettings({ examDay: todayKey() });
    const points = Math.round(s.score / 10);
    await db.gameSessions.add({
      id: uid(),
      date: Date.now(),
      mode: 'terme-def',
      content: 'melange',
      score: points,
      correct: s.correct,
      total: s.total,
      bestStreak: 0,
      kind: 'examen',
    });
    if (points) await bumpDaily('points', points);
  } catch {
    /* enregistrement local impossible : sans gravité */
  }
}

export interface DailyQueueItem {
  id: number;
  card: Record<string, unknown> & { term?: string; definition?: string };
  source: 'equipe' | 'ia';
  addedAt: number;
  addedBy: string;
}

export interface AdminDaily {
  today: string;
  sentToday: boolean;
  count: number;
  team: number;
  daysLeft: number;
  teamDaysLeft: number;
  relay: boolean;
  queue: DailyQueueItem[];
  history: {
    day: string;
    team: number;
    ia: number;
    cards: (Record<string, unknown> & { term?: string; origin?: string })[];
  }[];
}
