import { cloudEnabled, signInWithGoogleIdToken } from './cloud';

/**
 * Connexion Google avec le bouton officiel de Google (Google Identity Services).
 *
 * Tout passe par l'adresse du site : Google affiche le site, puis le nom de l'app une fois
 * la marque validée par Google.
 *
 * Déroulé (mode « redirection », fiable aussi dans l'app installée) :
 * 1. On prépare un nonce : la version brute reste sur l'appareil, Google reçoit son empreinte.
 * 2. Le bouton Google mène à la page de choix du compte.
 * 3. Google renvoie un jeton d'identité vers /auth/google (petite fonction Cloudflare,
 *    voir functions/auth/google.js), qui le replace dans l'adresse après « # ».
 * 4. Au démarrage, l'app lit ce jeton, vérifie le nonce et ouvre la session Firebase.
 */

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
const NONCE_KEY = 'google-signin-nonce';
const RETURN_RE = /[#&]google_(credential|error)=([^&]*)/;

/** Vrai si l'app peut proposer la connexion Google (compte en ligne + identifiant Google). */
export const googleSignInEnabled = !!(cloudEnabled && CLIENT_ID);

interface GsiId {
  initialize(options: Record<string, unknown>): void;
  renderButton(parent: HTMLElement, options: Record<string, unknown>): void;
}

declare global {
  interface Window {
    google?: { accounts?: { id?: GsiId } };
  }
}

let loading: Promise<GsiId> | null = null;

/** Charge le script de Google une seule fois (il n'est pas mis en cache hors ligne). */
function loadGsi(): Promise<GsiId> {
  const ready = window.google?.accounts?.id;
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<GsiId>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => {
      const id = window.google?.accounts?.id;
      if (id) resolve(id);
      else reject(new Error('Script Google incomplet'));
    };
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error('Script Google indisponible'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

async function freshNonce(): Promise<string> {
  const raw = toHex(crypto.getRandomValues(new Uint8Array(32)));
  localStorage.setItem(NONCE_KEY, raw);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
  return toHex(new Uint8Array(digest));
}

function jwtPayload(token: string): { nonce?: string } {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(part + '='.repeat((4 - (part.length % 4)) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  } catch {
    return {};
  }
}

/** Affiche le bouton officiel « Continuer avec Google » dans `parent`. */
export async function renderGoogleButton(
  parent: HTMLElement,
  opts: { width: number; dark: boolean },
): Promise<void> {
  if (!CLIENT_ID) throw new Error('Connexion Google non configurée');
  const [gsi, nonce] = await Promise.all([loadGsi(), freshNonce()]);
  gsi.initialize({
    client_id: CLIENT_ID,
    ux_mode: 'redirect',
    login_uri: `${location.origin}/auth/google`,
    nonce,
    auto_select: false,
    itp_support: true,
  });
  parent.replaceChildren();
  gsi.renderButton(parent, {
    type: 'standard',
    theme: opts.dark ? 'filled_black' : 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'pill',
    logo_alignment: 'center',
    locale: 'fr',
    width: Math.round(Math.min(400, Math.max(200, opts.width))),
  });
}

/**
 * Au retour de Google : ouvre la session avec le jeton reçu.
 * Renvoie false s'il n'y avait rien à faire, true si la connexion a réussi ; lève une erreur sinon.
 */
export async function completeGoogleReturn(): Promise<boolean> {
  const match = location.hash.match(RETURN_RE);
  if (!match) return false;
  // On efface le jeton de l'adresse tout de suite (historique, partage d'écran…).
  history.replaceState(history.state, '', location.pathname + location.search);
  const nonce = localStorage.getItem(NONCE_KEY);
  localStorage.removeItem(NONCE_KEY);
  if (match[1] === 'error' || !cloudEnabled || !nonce) throw new Error('Retour Google incomplet');
  const token = decodeURIComponent(match[2]);
  // Le jeton doit porter l'empreinte du nonce préparé sur CET appareil (anti-rejeu).
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  if (jwtPayload(token).nonce !== toHex(new Uint8Array(digest)))
    throw new Error('Retour Google invalide');
  await signInWithGoogleIdToken(token);
  return true;
}
