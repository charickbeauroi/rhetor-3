import type { AIAdapter } from '../types';
import { AIError } from '../types';
import { postJSON, postStream } from '../http';

interface ChatResponse {
  choices?: { message?: { content?: string } }[];
}
interface ChatChunk {
  choices?: { delta?: { content?: string } }[];
}

export const adapter: AIAdapter = {
  type: 'openai-compatible',
  label: 'Compatible OpenAI',
  needsBaseUrl: true,
  // L'interface utilise le catalogue (src/ai/catalog.ts) ; ces préréglages restent pour compatibilité.
  presets: [
    { name: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b' },
    { name: 'Mistral', baseUrl: 'https://api.mistral.ai/v1', model: 'mistral-small-latest' },
    {
      name: 'OpenRouter',
      baseUrl: 'https://openrouter.ai/api/v1',
      model: 'openai/gpt-oss-120b:free',
    },
  ],
  async complete(req, cfg) {
    const base = (cfg.baseUrl ?? '').replace(/\/+$/, '');
    if (!base) throw new AIError('auth', 'URL de base manquante');
    const body: Record<string, unknown> = {
      model: cfg.model,
      temperature: req.temperature ?? 0.8,
      max_tokens: Math.max(8192, req.maxTokens ?? 0),
      messages: [{ role: 'system', content: req.system }, ...req.messages],
    };
    if (req.json) body.response_format = { type: 'json_object' };
    // gpt-oss réfléchit longtemps par défaut : « low » suffit et répond bien plus vite.
    if (/gpt-oss/i.test(cfg.model) && /groq\.com|openrouter\.ai/i.test(cfg.baseUrl ?? ''))
      body.reasoning_effort = 'low';
    const headers = { authorization: `Bearer ${cfg.apiKey}` };
    const send = async (): Promise<string | undefined> => {
      if (req.onText) {
        return postStream(
          `${base}/chat/completions`,
          headers,
          { ...body, stream: true },
          cfg.signal,
          (c) => {
            const ch = (c as ChatChunk & ChatResponse).choices?.[0];
            return ch?.delta?.content ?? ch?.message?.content ?? '';
          },
          req.onText,
        );
      }
      const d = (await postJSON(
        `${base}/chat/completions`,
        headers,
        body,
        cfg.signal,
      )) as ChatResponse;
      return d.choices?.[0]?.message?.content;
    };
    let text: string | undefined;
    try {
      text = await send();
    } catch (e) {
      // Certains modèles refusent response_format : on réessaie une fois sans.
      if (
        e instanceof AIError &&
        e.status === 400 &&
        req.json &&
        /response_format|json/i.test(e.message)
      ) {
        delete body.response_format;
        text = await send();
      } else throw e;
    }
    if (!text) throw new AIError('bad-json', 'Réponse vide');
    return text;
  },
};
