/**
 * IA de l'équipe Rhetor, via le serveur : les comptes activés n'ont aucune clé à fournir.
 * Elle passe après les clés personnelles éventuelles (Paramètres › Fournisseurs IA).
 */
import type { Provider } from '@/db/types';
import { idToken } from '@/sync/cloud';
import { isPremium } from '@/features/premium/premium';

const BASE = (
  (import.meta.env.VITE_CONTEST_API as string | undefined) ?? 'https://rhetor-admin.pages.dev'
).replace(/\/$/, '');

export const AI_BASE = `${BASE}/api/contest/ai`;
export const SERVER_AI_ID = 'rhetor-serveur';
export const SERVER_GEMINI_ID = 'rhetor-serveur-gemini';

export const isServerProvider = (p: Pick<Provider, 'id'>) => p.id.startsWith('rhetor-serveur');

/** État en mémoire (pause après quota, dernier usage) des fournisseurs du serveur. */
const state = new Map<string, Partial<Provider>>();

export function patchServerProvider(id: string, patch: Partial<Provider>) {
  state.set(id, { ...state.get(id), ...patch });
}

function make(base: Provider): Provider {
  return { ...base, ...state.get(base.id) };
}

/** Fournisseur « compatible OpenAI » du serveur (texte : cartes, corrections…). */
export function serverChatProvider(): Provider | null {
  if (!isPremium()) return null;
  return make({
    id: SERVER_AI_ID,
    label: 'IA Rhetor',
    type: 'openai-compatible',
    baseUrl: `${AI_BASE}/v1`,
    model: 'rhetor',
    apiKey: '',
    priority: 10_000,
    enabled: true,
  } as Provider);
}

/** Fournisseur Gemini du serveur (vidéo YouTube, audio). */
export function serverGeminiProvider(): Provider | null {
  if (!isPremium()) return null;
  return make({
    id: SERVER_GEMINI_ID,
    label: 'IA Rhetor',
    type: 'gemini',
    model: 'gemini-3.5-flash-lite',
    apiKey: '',
    priority: 10_000,
    enabled: true,
  } as Provider);
}

/** Clé à utiliser pour le serveur : le jeton du compte Rhetor. */
export const serverKey = () => idToken();

/** Adresse d'appel Gemini « generateContent » : directe avec une clé perso, ou via le serveur. */
export function geminiEndpoint(
  p: Provider,
  key: string,
  model: string,
): { url: string; headers: Record<string, string> } {
  if (isServerProvider(p))
    return {
      url: `${AI_BASE}/gemini/${encodeURIComponent(model)}`,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    };
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
  };
}
