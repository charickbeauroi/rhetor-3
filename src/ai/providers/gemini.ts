import type { AIAdapter } from '../types';
import { AIError } from '../types';
import { postJSON, postStream } from '../http';

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
}

/** Modèle rapide de secours, utilisé quand le modèle choisi est surchargé ou trop lent. */
export const GEMINI_FALLBACK = 'gemini-3.5-flash-lite';

/** Modèles retirés par Google → remplaçant utilisé par Rhetor. */
const RETIRED: Record<string, string> = {
  // Redirigé par Google vers gemini-3.6-flash, trop lent pour Rhetor (délai dépassé).
  'gemini-3.5-flash': GEMINI_FALLBACK,
};

/** Gemini 3 et suivants : Google demande de ne plus envoyer temperature/topP/topK. */
function isModern(model: string): boolean {
  const major = /^gemini-(\d+)/.exec(model)?.[1];
  return major !== undefined && Number(major) >= 3;
}

/** Délai avant de passer au modèle de secours : premier mot reçu (flux) ou réponse complète. */
const SLOW_STREAM_MS = 20_000;
const SLOW_FULL_MS = 40_000;

export const adapter: AIAdapter = {
  type: 'gemini',
  label: 'Google Gemini',
  needsBaseUrl: false,
  presets: [
    { name: 'Gemini Flash-Lite', model: 'gemini-3.5-flash-lite' },
    { name: 'Gemini Flash', model: 'gemini-3.6-flash' },
  ],
  async complete(req, cfg) {
    const call = async (model: string, thinking: boolean, slowAfterMs?: number) => {
      const base = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`;
      const lite = /-lite\b/.test(model);
      const body = {
        systemInstruction: { parts: [{ text: req.system }] },
        contents: req.messages.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }],
        })),
        generationConfig: {
          ...(isModern(model) ? {} : { temperature: req.temperature ?? 0.8 }),
          // La réflexion du modèle compte dans cette limite : on laisse de la marge.
          maxOutputTokens: Math.max(8192, req.maxTokens ?? 0),
          ...(req.json ? { responseMimeType: 'application/json' } : {}),
          // Des définitions simples n'ont pas besoin d'une longue réflexion : beaucoup plus rapide.
          ...(thinking ? { thinkingConfig: { thinkingLevel: lite ? 'minimal' : 'low' } } : {}),
        },
      };

      // Signal propre à cet essai : suit le délai global et, si demandé, abandonne un modèle trop lent.
      const ctrl = new AbortController();
      const follow = () => ctrl.abort(cfg.signal?.reason);
      if (cfg.signal?.aborted) follow();
      cfg.signal?.addEventListener('abort', follow, { once: true });
      let slowTimer: ReturnType<typeof setTimeout> | undefined;
      if (slowAfterMs)
        slowTimer = setTimeout(
          () => ctrl.abort(new DOMException('Modèle trop lent', 'TimeoutError')),
          slowAfterMs,
        );
      // En flux, dès que le texte arrive, le modèle n'est plus « trop lent ».
      const onText = req.onText;
      const relay = onText
        ? (soFar: string) => {
            if (slowTimer) clearTimeout(slowTimer);
            slowTimer = undefined;
            onText(soFar);
          }
        : undefined;

      const textOf = (r: GeminiResponse) =>
        r.candidates?.[0]?.content?.parts
          ?.filter((p) => !p.thought)
          .map((p) => p.text ?? '')
          .join('') ?? '';
      try {
        const text = relay
          ? await postStream(
              `${base}:streamGenerateContent?alt=sse`,
              { 'x-goog-api-key': cfg.apiKey },
              body,
              ctrl.signal,
              (c) => textOf(c as GeminiResponse),
              relay,
            )
          : textOf(
              (await postJSON(
                `${base}:generateContent`,
                { 'x-goog-api-key': cfg.apiKey },
                body,
                ctrl.signal,
              )) as GeminiResponse,
            );
        if (!text) throw new AIError('bad-json', 'Réponse vide');
        return text;
      } finally {
        if (slowTimer) clearTimeout(slowTimer);
        cfg.signal?.removeEventListener('abort', follow);
      }
    };

    const model = RETIRED[cfg.model] ?? cfg.model;
    const canFallBack = model !== GEMINI_FALLBACK;
    const slowAfter = canFallBack ? (req.onText ? SLOW_STREAM_MS : SLOW_FULL_MS) : undefined;
    try {
      return await call(model, true, slowAfter);
    } catch (e) {
      if (!(e instanceof AIError)) throw e;
      // Ancien modèle qui ne connaît pas le réglage de réflexion : on réessaie sans.
      if (e.kind === 'other' && /thinking/i.test(e.message)) return call(model, false);
      // Modèle surchargé (5xx) ou trop lent : on passe sur le modèle rapide de secours.
      if ((e.kind === 'server' || e.kind === 'timeout') && canFallBack && !cfg.signal?.aborted)
        return call(GEMINI_FALLBACK, true);
      throw e;
    }
  },
};
