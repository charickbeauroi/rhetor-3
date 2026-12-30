/**
 * Espace admin : appels Firestore réservés à l'équipe (inscrits, accès, équipe, séries,
 * données d'un compte). Les règles Firestore vérifient les droits de chacun côté serveur.
 */
import { APP_ID } from './app';
import {
  authed,
  bool,
  permsOf,
  rowOf,
  type CloudRow,
  type FsDoc,
  type Perms,
  type UsageSummary,
} from './cloud';

type F = Record<string, unknown> | undefined;
const str = (f: F, k: string) => (f?.[k] as { stringValue?: string } | undefined)?.stringValue;
const int = (f: F, k: string) =>
  Number((f?.[k] as { integerValue?: string } | undefined)?.integerValue ?? 0);
const time = (f: F, k: string) => {
  const t = (f?.[k] as { timestampValue?: string } | undefined)?.timestampValue;
  return t ? Date.parse(t) : undefined;
};
const map = (f: F, k: string) =>
  (f?.[k] as { mapValue?: { fields?: Record<string, unknown> } } | undefined)?.mapValue?.fields;
const idOf = (d: FsDoc) => decodeURIComponent(d.name.split('/').pop() ?? '');

/** Tous les documents d'une collection racine, page par page. */
async function listAll(collection: string): Promise<FsDoc[]> {
  const out: FsDoc[] = [];
  let token = '';
  for (let i = 0; i < 50; i++) {
    const res = await authed<{ documents?: FsDoc[]; nextPageToken?: string }>(
      `/${collection}?pageSize=300${token ? `&pageToken=${encodeURIComponent(token)}` : ''}`,
      undefined,
      'GET',
    );
    out.push(...(res.documents ?? []));
    if (!res.nextPageToken) break;
    token = res.nextPageToken;
  }
  return out;
}

/* ───────────── Inscrits et accès ───────────── */

export type AppId = 'r1' | 'r2' | 'r3';
export const APP_IDS: AppId[] = ['r1', 'r2', 'r3'];

export interface Member {
  uid: string;
  email: string;
  name: string;
  photo: string;
  /** Inscription (première connexion à une app Rhetor). */
  joined?: number;
  /** Dernière visite dans chaque app. */
  seen: Partial<Record<AppId, number>>;
  usage: Partial<Record<AppId, UsageSummary>>;
  active: boolean;
  activatedAt?: number;
  /** Fin de l'accès payé (1 an après l'activation). */
  until?: number;
  /** Essai de 7 jours en cours / activation bêta (paiement offert). */
  trial?: boolean;
  beta?: boolean;
  /** Accès offert par l'équipe, ou obtenu avec un code promo. */
  offered?: boolean;
  promo?: string;
}

/** D'où vient l'accès en cours : essai, offert, code promo, bêta ou payé. */
export const accessKind = (m: Member) =>
  m.trial ? 'Essai' : m.offered ? 'Offert' : m.promo ? `Code ${m.promo}` : m.beta ? 'Bêta' : 'Payé';

/** Durée d'un accès payé. */
export const ACCESS_DAYS = 365;

function usageOf(f: F): UsageSummary | undefined {
  if (!f) return undefined;
  return {
    cards: int(f, 'cards'),
    folders: int(f, 'folders'),
    points: int(f, 'points'),
    streak: int(f, 'streak'),
    saved: int(f, 'saved'),
    level: str(f, 'level') ?? '',
  };
}

export async function listMembers(): Promise<Member[]> {
  const [users, access] = await Promise.all([listAll('users'), listAll('access')]);
  const acc = new Map(access.map((d) => [idOf(d), d.fields]));
  const out = users.map((d) => {
    const f = d.fields;
    const uid = idOf(d);
    const apps = map(f, 'apps');
    const usage = map(f, 'usage');
    const a = acc.get(uid);
    const seen: Member['seen'] = {};
    const use: Member['usage'] = {};
    for (const id of APP_IDS) {
      const t = time(apps, id);
      if (t) seen[id] = t;
      const u = usageOf(map(usage, id));
      if (u) use[id] = u;
    }
    return {
      uid,
      email: str(f, 'email') ?? '',
      name: str(f, 'name') ?? '',
      photo: str(f, 'photo') ?? '',
      joined: d.createTime ? Date.parse(d.createTime) : undefined,
      seen,
      usage: use,
      active: bool(a?.active) && (time(a, 'until') ?? Infinity) > Date.now(),
      activatedAt: time(a, 'updatedAt'),
      until: time(a, 'until'),
      trial: bool(a?.trial),
      beta: bool(a?.beta),
      offered: bool(a?.offered),
      promo: str(a, 'promo'),
    };
  });
  return out.sort((x, y) => lastSeen(y) - lastSeen(x));
}

export const lastSeen = (m: Pick<Member, 'seen'>) => Math.max(0, ...Object.values(m.seen));

/**
 * Active pour `days` jours (offert, sans paiement ; ajouté à la fin si l'accès court encore)
 * ou coupe l'accès.
 * Renvoie la date de fin de l'accès.
 */
export async function setAccess(
  m: Pick<Member, 'uid' | 'email' | 'name' | 'until'>,
  active: boolean,
  days = ACCESS_DAYS,
): Promise<number | undefined> {
  const now = Date.now();
  const until = active
    ? Math.max(now, m.until ?? 0) + days * 86_400_000
    : m.until && m.until > now
      ? now
      : m.until;
  await authed(
    `/access/${m.uid}`,
    {
      fields: {
        active: { booleanValue: active },
        offered: { booleanValue: active },
        email: { stringValue: m.email },
        name: { stringValue: m.name },
        updatedAt: { timestampValue: new Date().toISOString() },
        ...(until ? { until: { timestampValue: new Date(until).toISOString() } } : {}),
      },
    },
    'PATCH',
  );
  return until;
}

/* ───────────── Équipe ───────────── */

export interface TeamMember {
  email: string;
  perms: Perms;
  addedBy?: string;
  addedAt?: number;
}

export async function listTeam(): Promise<TeamMember[]> {
  const docs = await listAll('team');
  return docs
    .map((d) => ({
      email: idOf(d),
      perms: permsOf(d),
      addedBy: str(d.fields, 'addedBy'),
      addedAt: time(d.fields, 'addedAt'),
    }))
    .sort((a, b) => a.email.localeCompare(b.email));
}

export async function saveTeamMember(email: string, perms: Perms, by: string, isNew: boolean) {
  const e = email.trim().toLowerCase();
  const fields: Record<string, unknown> = {
    perms: {
      mapValue: {
        fields: Object.fromEntries(Object.entries(perms).map(([k, v]) => [k, { booleanValue: v }])),
      },
    },
  };
  const paths = ['perms'];
  if (isNew) {
    fields.addedBy = { stringValue: by };
    fields.addedAt = { timestampValue: new Date().toISOString() };
    paths.push('addedBy', 'addedAt');
  }
  const mask = paths.map((p) => `updateMask.fieldPaths=${p}`).join('&');
  await authed(`/team/${encodeURIComponent(e)}?${mask}`, { fields }, 'PATCH');
}

export async function removeTeamMember(email: string) {
  await authed(`/team/${encodeURIComponent(email.toLowerCase())}`, undefined, 'DELETE');
}

/* ───────────── Séries ───────────── */

export interface SeriesInfo {
  id: string;
  title: string;
  publishAt: number;
  count: number;
  createdBy?: string;
  terms: string[];
}

/** Séries de cette app, les plus récentes d'abord. */
export async function listSeries(): Promise<SeriesInfo[]> {
  const res = await authed<{ document?: FsDoc }[]>(':runQuery', {
    structuredQuery: {
      from: [{ collectionId: 'series' }],
      where: {
        fieldFilter: { field: { fieldPath: 'app' }, op: 'EQUAL', value: { stringValue: APP_ID } },
      },
      limit: 500,
    },
  });
  return res
    .flatMap((r) => (r.document ? [r.document] : []))
    .map((d) => {
      const f = d.fields;
      let terms: string[] = [];
      try {
        terms = (JSON.parse(str(f, 'cards') ?? '[]') as { term?: string }[]).map(
          (c) => c.term ?? '',
        );
      } catch {
        terms = [];
      }
      return {
        id: idOf(d),
        title: str(f, 'title') ?? '',
        publishAt: time(f, 'publishAt') ?? 0,
        count: int(f, 'count') || terms.length,
        createdBy: str(f, 'createdBy'),
        terms,
      };
    })
    .sort((a, b) => b.publishAt - a.publishAt);
}

/** Champs propres à l'appareil ou à l'utilisateur, retirés des cartes envoyées. */
const PRIVATE = [
  'id',
  'srs',
  'stats',
  'folderId',
  'favorite',
  'importId',
  'createdAt',
  'updatedAt',
  'pendingCompletion',
  'kitRenewedAt',
];

export function cleanCard(c: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(c)) if (!PRIVATE.includes(k) && v !== undefined) out[k] = v;
  return out;
}

export async function publishSeries(
  title: string,
  publishAt: number,
  cards: Record<string, unknown>[],
  by: string,
) {
  const id = `${APP_ID}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const clean = cards.map(cleanCard);
  await authed(
    `/series/${id}`,
    {
      fields: {
        app: { stringValue: APP_ID },
        title: { stringValue: title },
        publishAt: { timestampValue: new Date(publishAt).toISOString() },
        cards: { stringValue: JSON.stringify(clean) },
        count: { integerValue: String(clean.length) },
        createdBy: { stringValue: by },
        createdAt: { timestampValue: new Date().toISOString() },
      },
    },
    'PATCH',
  );
}

export async function deleteSeries(id: string) {
  await authed(`/series/${encodeURIComponent(id)}`, undefined, 'DELETE');
}

/* ───────────── Données d'un compte ───────────── */

export const COLLECTION_OF: Record<AppId, string> = { r1: 'r1', r2: 'r2', r3: 'records' };

/** Tous les enregistrements (non supprimés) d'un compte dans une app. */
export async function fetchUserRows(uid: string, app: AppId): Promise<CloudRow[]> {
  const out: CloudRow[] = [];
  const coll = COLLECTION_OF[app];
  for (let offset = 0; offset < 20000; offset += 500) {
    const res = await authed<{ document?: FsDoc }[]>(`/users/${uid}:runQuery`, {
      structuredQuery: { from: [{ collectionId: coll }], offset, limit: 500 },
    });
    const rows = res.flatMap((r) => (r.document ? [rowOf(r.document)] : []));
    for (const r of rows) if (r && !r.deleted && r.data) out.push(r);
    if (res.filter((r) => r.document).length < 500) break;
  }
  return out;
}
