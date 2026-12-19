import type { Provider } from '@/db/types';

/**
 * Catalogue des IA proposées dans Rhetor.
 * Règle : uniquement des IA avec une offre gratuite ET qui acceptent les appels depuis un navigateur
 * (testé le 16/12/2026). Écartées : Cerebras, SambaNova, NVIDIA (refusent le navigateur),
 * GitHub Models (fermé), Fireworks, Chutes, OpenAI, DeepSeek, Claude (plus d'offre gratuite).
 * Elles restent ajoutables via « Autre (avancé) ».
 */
export interface CatalogEntry {
  id: string;
  name: string;
  /** Type d'adaptateur (fichier de src/ai/providers). */
  type: 'gemini' | 'openai-compatible' | 'anthropic';
  baseUrl?: string;
  /** Modèle conseillé, puis alternatives. */
  models: { id: string; label: string }[];
  /** Ce qui est gratuit, en une ligne. */
  free: string;
  /** Page où créer la clé (liens vérifiés le 17/12/2026). */
  keyUrl: string;
  keySite: string;
  /** Trois étapes courtes pour obtenir la clé. */
  keySteps: string[];
  /** Pastille : initiales + teinte. */
  mono: string;
  tint: string;
}

export const CATALOG: CatalogEntry[] = [
  {
    id: 'gemini',
    name: 'Google Gemini',
    type: 'gemini',
    models: [
      { id: 'gemini-3.5-flash-lite', label: 'Flash-Lite (conseillé, rapide)' },
      { id: 'gemini-3.6-flash', label: 'Flash (plus précis, plus lent)' },
    ],
    free: 'Gratuit · rapide · quota quotidien généreux',
    keyUrl: 'https://aistudio.google.com/apikey',
    keySite: 'Google AI Studio',
    keySteps: [
      'Connecte-toi avec ton compte Google.',
      'Clique sur « Create API key » (« Créer une clé API »).',
      'Copie la clé, reviens ici et colle-la ci-dessous.',
    ],
    mono: 'G',
    tint: '#4C7BF4',
  },
  {
    id: 'groq',
    name: 'Groq',
    type: 'openai-compatible',
    baseUrl: 'https://api.groq.com/openai/v1',
    models: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (conseillé)' },
      { id: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B' },
    ],
    free: 'Gratuit · très rapide',
    keyUrl: 'https://console.groq.com/keys',
    keySite: 'console.groq.com',
    keySteps: [
      'Crée un compte gratuit (Google, GitHub ou e-mail), sans carte bancaire.',
      'Clique sur « Create API Key », donne-lui un nom, puis « Submit ».',
      'Copie la clé tout de suite (elle n’est montrée qu’une fois) et colle-la ci-dessous.',
    ],
    mono: 'Gq',
    tint: '#F55036',
  },
  {
    id: 'mistral',
    name: 'Mistral',
    type: 'openai-compatible',
    baseUrl: 'https://api.mistral.ai/v1',
    models: [
      { id: 'mistral-small-latest', label: 'Small (conseillé)' },
      { id: 'mistral-medium-latest', label: 'Medium' },
    ],
    free: 'Gratuit avec l’offre « Experiment » · IA française',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keySite: 'console.mistral.ai',
    keySteps: [
      'Connecte-toi, puis choisis l’offre gratuite « Experiment » si on te la propose.',
      'Clique sur « New key » (« Créer une clé »).',
      'Copie la clé et colle-la ci-dessous.',
    ],
    mono: 'M',
    tint: '#FA7A1F',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    type: 'openai-compatible',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: [
      { id: 'openai/gpt-oss-120b:free', label: 'GPT-OSS 120B gratuit (conseillé)' },
      { id: 'meta-llama/llama-3.3-70b-instruct:free', label: 'Llama 3.3 70B gratuit' },
    ],
    free: 'Gratuit avec les modèles « :free »',
    keyUrl: 'https://openrouter.ai/settings/keys',
    keySite: 'openrouter.ai',
    keySteps: [
      'Connecte-toi avec Google, GitHub ou ton e-mail.',
      'Clique sur « Create API Key » et donne-lui un nom.',
      'Copie la clé (montrée une seule fois) et colle-la ci-dessous.',
    ],
    mono: 'OR',
    tint: '#6467F2',
  },
  {
    id: 'cohere',
    name: 'Cohere',
    type: 'openai-compatible',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    models: [
      { id: 'command-a-plus-05-2026', label: 'Command A+ (conseillé)' },
      { id: 'command-a-03-2025', label: 'Command A' },
    ],
    free: 'Gratuit · 1 000 appels par mois (clé d’essai)',
    keyUrl: 'https://dashboard.cohere.com/api-keys',
    keySite: 'dashboard.cohere.com',
    keySteps: [
      'Crée un compte gratuit et confirme ton e-mail.',
      'Une clé d’essai (« Trial key ») est déjà prête dans « API Keys ».',
      'Clique sur l’icône de copie à côté de la clé et colle-la ci-dessous.',
    ],
    mono: 'Co',
    tint: '#39594D',
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    type: 'openai-compatible',
    baseUrl: 'https://router.huggingface.co/v1',
    models: [
      { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B (conseillé)' },
      { id: 'meta-llama/Llama-3.3-70B-Instruct', label: 'Llama 3.3 70B' },
    ],
    free: 'Petit crédit gratuit chaque mois · en secours',
    keyUrl: 'https://huggingface.co/settings/tokens/new?preset=inference',
    keySite: 'huggingface.co',
    keySteps: [
      'Connecte-toi (le lien ouvre un jeton déjà réglé pour l’IA).',
      'Vérifie que « Make calls to Inference Providers » est coché, nomme le jeton, puis « Create token ».',
      'Copie le jeton (il commence par « hf_ ») et colle-le ci-dessous.',
    ],
    mono: 'HF',
    tint: '#E9A100',
  },
];

export const CUSTOM: CatalogEntry = {
  id: 'custom',
  name: 'Autre (avancé)',
  type: 'openai-compatible',
  models: [],
  free: 'Adresse et modèle à saisir à la main',
  keyUrl: '',
  keySite: '',
  keySteps: [],
  mono: '…',
  tint: '#8A85A0',
};

const norm = (u?: string) => (u ?? '').replace(/\/+$/, '').toLowerCase();

/** Retrouve l'entrée du catalogue d'un fournisseur enregistré (y compris les anciens). */
export function catalogOf(p: Pick<Provider, 'type' | 'baseUrl' | 'catalogId'>): CatalogEntry {
  if (p.catalogId) return CATALOG.find((c) => c.id === p.catalogId) ?? CUSTOM;
  if (p.type === 'gemini') return CATALOG[0];
  const hit = CATALOG.find((c) => c.baseUrl && norm(c.baseUrl) === norm(p.baseUrl));
  return hit ?? CUSTOM;
}

/** Nom proposé pour une nouvelle clé : « Gemini », puis « Gemini 2 », « Gemini 3 »… */
export function nextLabel(entry: CatalogEntry, existing: Provider[]): string {
  const base = entry.id === 'gemini' ? 'Gemini' : entry.name;
  const same = existing.filter((p) => catalogOf(p).id === entry.id).length;
  if (same === 0) return base;
  const taken = new Set(existing.map((p) => p.label.trim().toLowerCase()));
  let n = same + 1;
  while (taken.has(`${base} ${n}`.toLowerCase())) n++;
  return `${base} ${n}`;
}
