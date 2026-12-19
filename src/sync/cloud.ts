/**
 * Compte en ligne de Rhetor III : Firebase (Authentication + Firestore), par leurs API REST.
 * Pas de SDK : l'app reste légère et le code tient ici.
 *
 * - Connexion : le jeton Google (bouton officiel) est échangé contre une session Firebase
 *   (accounts:signInWithIdp). La session (jeton + jeton de renouvellement) reste sur l'appareil.
 * - Données : une copie par utilisateur, users/{uid}/records/{kind}__{id}, protégée par les
 *   règles Firestore (chacun ne lit et n'écrit que chez lui).
 */

const API_KEY = import.meta.env.VITE_FIREBASE_API_KEY as string | undefined;
const PROJECT = import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined;

/** Vrai si l'app est construite avec un compte en ligne. */
export const cloudEnabled = !!(API_KEY && PROJECT);

const DB = `projects/${PROJECT}/databases/(default)/documents`;
const FS = `https://firestore.googleapis.com/v1/${DB}`;
const SESSION_KEY = 'rhetor3-session';

export interface CloudUser {
  uid: string;
  email?: string;
  name?: string;
  givenName?: string;
  avatar?: string;
}

interface Session extends CloudUser {
  idToken: string;
  refreshToken: string;
  expiresAt: number;
}

/* ───────────── Session ───────────── */

function readSession(): Session | null {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    return s?.refreshToken && s.uid ? s : null;
  } catch {
    return null;
  }
}

const listeners = new Set<(u: CloudUser | null) => void>();

function userOf(s: Session | null): CloudUser | null {
  if (!s) return null;
  const { uid, email, name, givenName, avatar } = s;
  return { uid, email, name, givenName, avatar };
}

function saveSession(s: Session | null) {
  try {
    if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    /* stockage indisponible */
  }
  for (const l of listeners) l(userOf(s));
}

export const currentUser = () => userOf(readSession());

/** Prévient à chaque connexion / déconnexion. Renvoie la fonction pour se désabonner. */
export function onUserChange(fn: (u: CloudUser | null) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

interface GoogleError {
  error?: { message?: string; status?: string };
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  const body = (await res.json().catch(() => ({}))) as T & GoogleError;
  if (!res.ok) {
    const msg = body.error?.message ?? `Erreur ${res.status}`;
    const err = new Error(friendly(msg)) as Error & { status?: number; code?: string };
    err.status = res.status;
    err.code = body.error?.status ?? msg;
    throw err;
  }
  return body;
}

function friendly(msg: string): string {
  if (/TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_NOT_FOUND|USER_DISABLED/.test(msg))
    return 'Ta session a expiré : reconnecte-toi.';
  if (/PERMISSION_DENIED|Missing or insufficient permissions/i.test(msg))
    return 'Accès refusé par le serveur (règles Firestore).';
  if (/CREDENTIAL_TOO_OLD_LOGIN_AGAIN/.test(msg))
    return 'Par sécurité, déconnecte-toi, reconnecte-toi, puis recommence tout de suite.';
  if (/API key not valid/i.test(msg)) return 'Configuration du compte en ligne invalide.';
  return msg;
}

/** Ouvre la session Firebase avec le jeton d'identité renvoyé par Google. */
export async function signInWithGoogleIdToken(idToken: string): Promise<CloudUser> {
  if (!cloudEnabled) throw new Error('Compte en ligne non configuré.');
  const r = await call<{
    idToken: string;
    refreshToken: string;
    expiresIn: string;
    localId: string;
    email?: string;
    displayName?: string;
    fullName?: string;
    firstName?: string;
    photoUrl?: string;
  }>(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${API_KEY}`, {
    method: 'POST',
    body: JSON.stringify({
      postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`,
      requestUri: location.origin,
      returnSecureToken: true,
      returnIdpCredential: false,
    }),
  });
  const s: Session = {
    uid: r.localId,
    email: r.email,
    name: r.displayName ?? r.fullName,
    givenName: r.firstName,
    avatar: r.photoUrl,
    idToken: r.idToken,
    refreshToken: r.refreshToken,
    expiresAt: Date.now() + Number(r.expiresIn) * 1000,
  };
  saveSession(s);
  return userOf(s)!;
}

let refreshing: Promise<string> | null = null;

/** Jeton d'accès valide (renouvelé s'il expire dans moins de 2 minutes). */
export async function idToken(): Promise<string> {
  const s = readSession();
  if (!s) throw new Error('Connecte-toi d’abord à ton compte.');
  if (s.expiresAt - Date.now() > 120_000) return s.idToken;
  refreshing ??= (async () => {
    try {
      const r = await call<{ id_token: string; refresh_token: string; expires_in: string }>(
        `https://securetoken.googleapis.com/v1/token?key=${API_KEY}`,
        {
          method: 'POST',
          body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: s.refreshToken }),
        },
      );
      const next = {
        ...s,
        idToken: r.id_token,
        refreshToken: r.refresh_token,
        expiresAt: Date.now() + Number(r.expires_in) * 1000,
      };
      saveSession(next);
      return next.idToken;
    } catch (e) {
      // Session révoquée côté serveur : on se déconnecte proprement.
      if ((e as { status?: number }).status === 400) saveSession(null);
      throw e;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export function signOut() {
  saveSession(null);
}

/* ───────────── Firestore ───────────── */

export interface CloudRow {
  kind: string;
  id: string;
  data: Record<string, unknown> | null;
  deleted: boolean;
  client_updated_at: number;
  server_seen_at: string;
}

type FsValue =
  | { stringValue: string }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { timestampValue: string }
  | { nullValue: null };

interface FsDoc {
  name: string;
  fields?: Record<string, FsValue>;
}

const docId = (kind: string, id: string) => `${kind}__${id.replace(/\//g, '∕')}`;
const docName = (uid: string, kind: string, id: string) =>
  `${DB}/users/${uid}/records/${docId(kind, id)}`;

function rowOf(d: FsDoc): CloudRow | null {
  const f = d.fields ?? {};
  const str = (k: string) => (f[k] as { stringValue?: string } | undefined)?.stringValue;
  const kind = str('kind');
  const id = str('id');
  if (!kind || !id) return null;
  let data: Record<string, unknown> | null = null;
  try {
    data = str('data') ? (JSON.parse(str('data')!) as Record<string, unknown>) : null;
  } catch {
    data = null;
  }
  return {
    kind,
    id,
    data,
    deleted: (f.deleted as { booleanValue?: boolean } | undefined)?.booleanValue === true,
    client_updated_at: Number(
      (f.clientUpdatedAt as { integerValue?: string } | undefined)?.integerValue ?? 0,
    ),
    server_seen_at:
      (f.serverSeenAt as { timestampValue?: string } | undefined)?.timestampValue ??
      '1970-01-01T00:00:00Z',
  };
}

async function authed<T>(path: string, body: unknown): Promise<T> {
  const token = await idToken();
  return call<T>(`${FS}${path}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

/** Enregistrements modifiés sur le serveur après `since` (ISO), dans l'ordre, par pages. */
export async function pullRecords(since: string, offset: number, limit: number) {
  const uid = currentUser()?.uid;
  if (!uid) throw new Error('Connecte-toi d’abord à ton compte.');
  const res = await authed<{ document?: FsDoc }[]>(`/users/${uid}:runQuery`, {
    structuredQuery: {
      from: [{ collectionId: 'records' }],
      where: {
        fieldFilter: {
          field: { fieldPath: 'serverSeenAt' },
          op: 'GREATER_THAN',
          value: { timestampValue: since },
        },
      },
      orderBy: [{ field: { fieldPath: 'serverSeenAt' }, direction: 'ASCENDING' }],
      offset,
      limit,
    },
  });
  return res.flatMap((r) => (r.document ? [rowOf(r.document)].filter(Boolean) : [])) as CloudRow[];
}

/**
 * Envoie des enregistrements. Sur le serveur, la version la plus récente l'emporte : on lit
 * l'existant, on n'écrase que les versions plus anciennes, et chaque écriture exige que le
 * document n'ait pas changé entre-temps (sinon on relit et on recommence).
 */
export async function pushRecords(rows: Omit<CloudRow, 'server_seen_at'>[]): Promise<void> {
  const uid = currentUser()?.uid;
  if (!uid) throw new Error('Connecte-toi d’abord à ton compte.');
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200);
    for (let attempt = 0; ; attempt++) {
      try {
        await pushChunk(uid, chunk);
        break;
      } catch (e) {
        // Un autre appareil a écrit au même moment : on relit et on réessaie.
        const code = (e as { code?: string }).code;
        if ((code === 'FAILED_PRECONDITION' || code === 'ABORTED') && attempt < 3) continue;
        throw e;
      }
    }
  }
}

async function pushChunk(uid: string, rows: Omit<CloudRow, 'server_seen_at'>[]) {
  const names = rows.map((r) => docName(uid, r.kind, r.id));
  const got = await authed<{ found?: FsDoc & { updateTime?: string } }[]>(':batchGet', {
    documents: names,
  });
  const current = new Map<string, { ts: number; updateTime?: string }>();
  for (const g of got)
    if (g.found)
      current.set(g.found.name, {
        ts: rowOf(g.found)?.client_updated_at ?? 0,
        updateTime: g.found.updateTime,
      });
  const writes = rows.flatMap((r, i) => {
    const cur = current.get(names[i]);
    if (cur && cur.ts > r.client_updated_at) return [];
    return [
      {
        update: {
          name: names[i],
          fields: {
            kind: { stringValue: r.kind },
            id: { stringValue: r.id },
            data:
              r.deleted || !r.data ? { nullValue: null } : { stringValue: JSON.stringify(r.data) },
            deleted: { booleanValue: r.deleted },
            clientUpdatedAt: { integerValue: String(Math.round(r.client_updated_at)) },
          },
        },
        updateTransforms: [{ fieldPath: 'serverSeenAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: cur?.updateTime ? { updateTime: cur.updateTime } : { exists: false },
      },
    ];
  });
  if (writes.length) await authed(':commit', { writes });
}

/** Efface toutes les données du compte en ligne (le compte lui-même reste). */
export async function wipeMyData(): Promise<void> {
  const uid = currentUser()?.uid;
  if (!uid) return;
  for (;;) {
    const res = await authed<{ document?: FsDoc }[]>(`/users/${uid}:runQuery`, {
      structuredQuery: { from: [{ collectionId: 'records' }], limit: 400 },
    });
    const docs = res.flatMap((r) => (r.document ? [r.document.name] : []));
    if (!docs.length) return;
    await authed(':commit', { writes: docs.map((d) => ({ delete: d })) });
    if (docs.length < 400) return;
  }
}

/** Supprime les données puis le compte Firebase lui-même. */
export async function deleteMyAccount(): Promise<void> {
  await wipeMyData();
  const token = await idToken();
  await call(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${API_KEY}`, {
    method: 'POST',
    body: JSON.stringify({ idToken: token }),
  });
  signOut();
}
