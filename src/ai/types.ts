export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface CompleteRequest {
  system: string;
  messages: ChatMessage[];
  json: boolean;
  temperature?: number;
  maxTokens?: number;
  /** Si présent, la réponse est reçue au fil de l'eau ; appelé avec le texte reçu jusqu'ici. */
  onText?: (soFar: string) => void;
}

export interface AdapterConfig {
  apiKey: string;
  model: string;
  baseUrl?: string;
  signal?: AbortSignal;
}

/** Interface commune à tous les fournisseurs. */
export interface AIAdapter {
  type: string;
  label: string;
  /** Préréglages proposés dans Paramètres (boutons). */
  presets: { name: string; baseUrl?: string; model: string }[];
  needsBaseUrl: boolean;
  complete(req: CompleteRequest, cfg: AdapterConfig): Promise<string>;
}

export type AIErrorKind =
  | 'quota'
  | 'auth'
  | 'server'
  | 'timeout'
  | 'network'
  | 'bad-json'
  | 'other';

export class AIError extends Error {
  constructor(
    public kind: AIErrorKind,
    message: string,
    public status?: number,
  ) {
    super(message);
    this.name = 'AIError';
  }
}
