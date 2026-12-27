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
  // Limite du jour d'un type (cartes, oral…) : on ne bloque pas les autres types.
  if (patch.pausedUntil && /Limite du jour/.test(patch.lastError ?? '')) {
    const { pausedUntil: _skip, ...rest } = patch;
    void _skip;
    patch = rest;
  }
  state.set(id, { ...state.get(id), ...patch });
  // Le compteur du quota se met à jour après chaque demande.
  if (typeof window !== 'undefined') window.dispatchEvent(new Event('rhetor-quota'));
}

/** Ce que coûte la demande en cours, pour le quota du jour de l'IA de l'équipe. */
export type AIKind = 'cards' | 'oral' | 'useit' | 'video' | 'bg';
let purpose: { kind: AIKind; cost: number } = { kind: 'bg', cost: 1 };

/** Exécute `fn` en comptant la demande comme `kind` (cartes, oral…) pour `cost` unités. */
export async function withAIPurpose<T>(
  kind: AIKind,
  cost: number,
  fn: () => Promise<T>,
): Promise<T> {
  const prev = purpose;
  purpose = { kind, cost: Math.max(1, Math.round(cost)) };
  try {
    return await fn();
  } finally {
    purpose = prev;
  }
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
    baseUrl: `${AI_BASE}/v1/k/${purpose.kind}/${purpose.cost}`,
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
      url: `${AI_BASE}/gemini/${encodeURIComponent(model)}?k=${purpose.kind === 'bg' ? 'video' : purpose.kind}&c=${purpose.cost}`,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    };
  return {
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
  };
}

export interface AIQuota {
  premium: boolean;
  quota: Record<'cards' | 'oral' | 'useit', { used: number; limit: number }>;
}

/** Quota du jour de l'IA de l'équipe. */
export async function fetchQuota(): Promise<AIQuota> {
  const r = await fetch(`${AI_BASE}/quota`, {
    headers: { authorization: `Bearer ${await idToken()}` },
    cache: 'no-store',
  });
  if (!r.ok) throw new Error('Quota indisponible.');
  return (await r.json()) as AIQuota;
}
